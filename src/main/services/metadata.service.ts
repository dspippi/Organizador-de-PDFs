import { readFileSync, writeFileSync } from 'fs'
import { PDFDocument } from 'pdf-lib'
import { getPdfById, updateMetadata } from '../database/pdfs.repo'

export interface MetadataUpdate {
  meta_title?: string
  meta_author?: string
  meta_subject?: string
  meta_keywords?: string
  meta_creator?: string
  meta_producer?: string
  meta_created_at?: string
  meta_modified_at?: string
  user_notes?: string
}

export async function savePdfMetadata(pdfId: number, data: MetadataUpdate): Promise<void> {
  const record = getPdfById(pdfId)
  if (!record) throw new Error(`PDF record ${pdfId} not found`)

  // Write metadata into the actual PDF file
  const bytes = readFileSync(record.file_path)
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })

  if (data.meta_title !== undefined) doc.setTitle(data.meta_title)
  if (data.meta_author !== undefined) doc.setAuthor(data.meta_author)
  if (data.meta_subject !== undefined) doc.setSubject(data.meta_subject)
  if (data.meta_keywords !== undefined) doc.setKeywords(data.meta_keywords ? [data.meta_keywords] : [])
  if (data.meta_creator !== undefined) doc.setCreator(data.meta_creator)
  if (data.meta_producer !== undefined) doc.setProducer(data.meta_producer)
  if (data.meta_created_at) {
    try {
      doc.setCreationDate(new Date(data.meta_created_at))
    } catch {
      // invalid date — skip
    }
  }
  if (data.meta_modified_at) {
    try {
      doc.setModificationDate(new Date(data.meta_modified_at))
    } catch {
      // invalid date — skip
    }
  }

  const updatedBytes = await doc.save()
  writeFileSync(record.file_path, updatedBytes)

  // Update database record
  updateMetadata(pdfId, data)
}
