import { readdirSync, statSync } from 'fs'
import { join, basename } from 'path'
import { PDFDocument } from 'pdf-lib'
import { readFileSync } from 'fs'
import { insertPdf } from '../database/pdfs.repo'
import { getDb } from '../database'

export interface ScanResult {
  added: number
  updated: number
  errors: number
  total: number
}

export async function scanFolder(folderPath: string, recursive = true): Promise<ScanResult> {
  const result: ScanResult = { added: 0, updated: 0, errors: 0, total: 0 }

  const pdfPaths = collectPdfPaths(folderPath, recursive)
  result.total = pdfPaths.length

  // Register folder as watched if not already
  try {
    getDb()
      .prepare('INSERT OR IGNORE INTO watched_folders (folder_path, is_recursive) VALUES (?, ?)')
      .run(folderPath, recursive ? 1 : 0)
    getDb()
      .prepare("UPDATE watched_folders SET last_scanned_at = datetime('now') WHERE folder_path = ?")
      .run(folderPath)
  } catch {
    // folder already registered
  }

  for (const filePath of pdfPaths) {
    try {
      const data = await extractPdfData(filePath)
      const id = insertPdf(data)
      if (id > 0) result.added++
      else result.updated++
    } catch (err) {
      console.error(`[Scanner] Error processing ${filePath}:`, err)
      result.errors++
    }
  }

  return result
}

function collectPdfPaths(dir: string, recursive: boolean): string[] {
  const results: string[] = []
  try {
    const entries = readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory() && recursive) {
        results.push(...collectPdfPaths(fullPath, recursive))
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.pdf')) {
        results.push(fullPath)
      }
    }
  } catch (err) {
    console.error(`[Scanner] Cannot read directory ${dir}:`, err)
  }
  return results
}

async function extractPdfData(filePath: string): Promise<Parameters<typeof insertPdf>[0]> {
  const stat = statSync(filePath)
  const fileName = basename(filePath)
  const base = {
    file_path: filePath,
    file_name: fileName,
    file_size_bytes: stat.size,
  }

  try {
    const bytes = readFileSync(filePath)
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })

    const pageCount = doc.getPageCount()
    const title = doc.getTitle()
    const author = doc.getAuthor()
    const subject = doc.getSubject()
    const keywords = doc.getKeywords()
    const creator = doc.getCreator()
    const producer = doc.getProducer()
    const creationDate = doc.getCreationDate()
    const modDate = doc.getModificationDate()

    return {
      ...base,
      page_count: pageCount,
      meta_title: title ?? undefined,
      meta_author: author ?? undefined,
      meta_subject: subject ?? undefined,
      meta_keywords: keywords ?? undefined,
      meta_creator: creator ?? undefined,
      meta_producer: producer ?? undefined,
      meta_created_at: creationDate?.toISOString() ?? undefined,
      meta_modified_at: modDate?.toISOString() ?? undefined,
    }
  } catch {
    // PDF may be encrypted or corrupted — still add it with file info only
    return base
  }
}
