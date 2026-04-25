import { getDb } from './index'

export interface TagRow {
  id: number
  name: string
  color: string
  created_at: string
}

export function listTags(): TagRow[] {
  return getDb().prepare('SELECT * FROM tags ORDER BY name ASC').all() as TagRow[]
}

export function createTag(name: string, color = '#6366f1'): TagRow {
  const db = getDb()
  const result = db.prepare('INSERT INTO tags (name, color) VALUES (?, ?)').run(name, color)
  return db
    .prepare('SELECT * FROM tags WHERE id = ?')
    .get(result.lastInsertRowid) as TagRow
}

export function updateTag(id: number, name: string, color: string): void {
  getDb().prepare('UPDATE tags SET name = ?, color = ? WHERE id = ?').run(name, color, id)
}

export function deleteTag(id: number): void {
  getDb().prepare('DELETE FROM tags WHERE id = ?').run(id)
}

export function addTagToPdf(pdfId: number, tagId: number): void {
  getDb()
    .prepare('INSERT OR IGNORE INTO pdf_tags (pdf_id, tag_id) VALUES (?, ?)')
    .run(pdfId, tagId)
}

export function removeTagFromPdf(pdfId: number, tagId: number): void {
  getDb().prepare('DELETE FROM pdf_tags WHERE pdf_id = ? AND tag_id = ?').run(pdfId, tagId)
}

export function getTagsForPdf(pdfId: number): TagRow[] {
  return getDb()
    .prepare(
      `SELECT t.* FROM tags t
       JOIN pdf_tags pt ON pt.tag_id = t.id
       WHERE pt.pdf_id = ?
       ORDER BY t.name ASC`
    )
    .all(pdfId) as TagRow[]
}

export function getPdfCountByTag(): Array<{ tag_id: number; count: number }> {
  return getDb()
    .prepare(
      `SELECT tag_id, COUNT(*) as count FROM pdf_tags GROUP BY tag_id`
    )
    .all() as Array<{ tag_id: number; count: number }>
}
