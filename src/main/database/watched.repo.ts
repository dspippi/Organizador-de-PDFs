import { win32 } from 'path'
import { getDb } from './index'

export interface WatchedFolderRow {
  id: number
  folder_path: string
  is_recursive: number
  last_scanned_at: string | null
  added_at: string
}

export function listWatchedFolders(): WatchedFolderRow[] {
  return getDb().prepare('SELECT * FROM watched_folders ORDER BY added_at DESC').all() as WatchedFolderRow[]
}

export function removeWatchedFolder(id: number): void {
  getDb().prepare('DELETE FROM watched_folders WHERE id = ?').run(id)
}

export interface UnsyncFolderResult {
  removedFolders: number
  removedPdfs: number
}

export function unsyncFolder(folderPath: string): UnsyncFolderResult {
  const db = getDb()
  const targetPath = normalizePathKey(folderPath)

  const tx = db.transaction(() => {
    const watchedFolders = db
      .prepare('SELECT id, folder_path FROM watched_folders')
      .all() as Array<Pick<WatchedFolderRow, 'id' | 'folder_path'>>
    const pdfs = db.prepare('SELECT id, file_path FROM pdfs').all() as Array<{
      id: number
      file_path: string
    }>

    const folderIds = watchedFolders
      .filter((folder) => isInsideOrEqual(folder.folder_path, targetPath))
      .map((folder) => folder.id)
    const pdfIds = pdfs
      .filter((pdf) => isInsideOrEqual(pdf.file_path, targetPath))
      .map((pdf) => pdf.id)

    const deleteFolder = db.prepare('DELETE FROM watched_folders WHERE id = ?')
    const deletePdf = db.prepare('DELETE FROM pdfs WHERE id = ?')

    let removedFolders = 0
    let removedPdfs = 0

    for (const id of folderIds) {
      removedFolders += deleteFolder.run(id).changes
    }

    for (const id of pdfIds) {
      removedPdfs += deletePdf.run(id).changes
    }

    return { removedFolders, removedPdfs }
  })

  return tx()
}

function isInsideOrEqual(candidatePath: string, normalizedRootPath: string): boolean {
  const candidate = normalizePathKey(candidatePath)
  if (candidate === normalizedRootPath) return true

  const rootPrefix = normalizedRootPath.endsWith('\\')
    ? normalizedRootPath
    : `${normalizedRootPath}\\`

  return candidate.startsWith(rootPrefix)
}

function normalizePathKey(rawPath: string): string {
  let normalized = win32.normalize(rawPath.trim().replace(/\//g, '\\'))
  const isDriveRoot = /^[A-Za-z]:\\?$/.test(normalized)
  const isUncShareRoot = /^\\\\[^\\]+\\[^\\]+\\?$/.test(normalized)

  while (normalized.length > 1 && normalized.endsWith('\\') && !isDriveRoot && !isUncShareRoot) {
    normalized = normalized.slice(0, -1)
  }

  return normalized.toLowerCase()
}
