import { getDb } from './index'

export interface CollectionRow {
  id: number
  name: string
  description: string | null
  icon: string
  parent_id: number | null
  sort_order: number
  created_at: string
}

export function listCollections(): CollectionRow[] {
  return getDb()
    .prepare('SELECT * FROM collections ORDER BY sort_order ASC, name ASC')
    .all() as CollectionRow[]
}

export function createCollection(name: string, icon = '📁', parentId?: number): CollectionRow {
  const db = getDb()
  const result = db
    .prepare('INSERT INTO collections (name, icon, parent_id) VALUES (?, ?, ?)')
    .run(name, icon, parentId ?? null)
  return db.prepare('SELECT * FROM collections WHERE id = ?').get(result.lastInsertRowid) as CollectionRow
}

export function updateCollection(id: number, name: string, icon: string): void {
  getDb().prepare('UPDATE collections SET name = ?, icon = ? WHERE id = ?').run(name, icon, id)
}

export function deleteCollection(id: number): void {
  getDb().prepare('DELETE FROM collections WHERE id = ?').run(id)
}

export function addPdfToCollection(pdfId: number, collectionId: number): void {
  getDb()
    .prepare('INSERT OR IGNORE INTO pdf_collections (pdf_id, collection_id) VALUES (?, ?)')
    .run(pdfId, collectionId)
}

export function removePdfFromCollection(pdfId: number, collectionId: number): void {
  getDb()
    .prepare('DELETE FROM pdf_collections WHERE pdf_id = ? AND collection_id = ?')
    .run(pdfId, collectionId)
}

export function getCollectionsForPdf(pdfId: number): CollectionRow[] {
  return getDb()
    .prepare(
      `SELECT c.* FROM collections c
       JOIN pdf_collections pc ON pc.collection_id = c.id
       WHERE pc.pdf_id = ?
       ORDER BY c.name ASC`
    )
    .all(pdfId) as CollectionRow[]
}

export function getPdfCountByCollection(): Array<{ collection_id: number; count: number }> {
  return getDb()
    .prepare('SELECT collection_id, COUNT(*) as count FROM pdf_collections GROUP BY collection_id')
    .all() as Array<{ collection_id: number; count: number }>
}
