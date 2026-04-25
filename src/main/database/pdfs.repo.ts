import { getDb } from './index'

export interface PdfRow {
  id: number
  file_path: string
  file_name: string
  file_size_bytes: number
  file_hash: string | null
  meta_title: string | null
  meta_author: string | null
  meta_subject: string | null
  meta_keywords: string | null
  meta_creator: string | null
  meta_producer: string | null
  meta_created_at: string | null
  meta_modified_at: string | null
  page_count: number | null
  is_favorite: number
  is_missing: number
  user_notes: string | null
  added_at: string
  last_opened_at: string | null
  last_scanned_at: string
}

export interface InsertPdfData {
  file_path: string
  file_name: string
  file_size_bytes: number
  file_hash?: string
  meta_title?: string
  meta_author?: string
  meta_subject?: string
  meta_keywords?: string
  meta_creator?: string
  meta_producer?: string
  meta_created_at?: string
  meta_modified_at?: string
  page_count?: number
}

export interface UpdateMetadataData {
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

export interface ListPdfsOptions {
  limit?: number
  offset?: number
  sort?: 'added_at_desc' | 'added_at_asc' | 'file_name_asc' | 'file_name_desc' | 'file_size_desc'
  favoritesOnly?: boolean
  missingOnly?: boolean
  tagId?: number
  collectionId?: number
}

export function insertPdf(data: InsertPdfData): number {
  const db = getDb()
  const stmt = db.prepare(`
    INSERT INTO pdfs (
      file_path, file_name, file_size_bytes, file_hash,
      meta_title, meta_author, meta_subject, meta_keywords,
      meta_creator, meta_producer, meta_created_at, meta_modified_at, page_count
    ) VALUES (
      @file_path, @file_name, @file_size_bytes, @file_hash,
      @meta_title, @meta_author, @meta_subject, @meta_keywords,
      @meta_creator, @meta_producer, @meta_created_at, @meta_modified_at, @page_count
    )
    ON CONFLICT(file_path) DO UPDATE SET
      file_size_bytes  = excluded.file_size_bytes,
      file_hash        = excluded.file_hash,
      meta_title       = COALESCE(excluded.meta_title, pdfs.meta_title),
      meta_author      = COALESCE(excluded.meta_author, pdfs.meta_author),
      meta_subject     = COALESCE(excluded.meta_subject, pdfs.meta_subject),
      meta_keywords    = COALESCE(excluded.meta_keywords, pdfs.meta_keywords),
      meta_creator     = COALESCE(excluded.meta_creator, pdfs.meta_creator),
      meta_producer    = COALESCE(excluded.meta_producer, pdfs.meta_producer),
      page_count       = COALESCE(excluded.page_count, pdfs.page_count),
      is_missing       = 0,
      last_scanned_at  = datetime('now')
  `)
  const result = stmt.run({
    file_path: data.file_path,
    file_name: data.file_name,
    file_size_bytes: data.file_size_bytes,
    file_hash: data.file_hash ?? null,
    meta_title: data.meta_title ?? null,
    meta_author: data.meta_author ?? null,
    meta_subject: data.meta_subject ?? null,
    meta_keywords: data.meta_keywords ?? null,
    meta_creator: data.meta_creator ?? null,
    meta_producer: data.meta_producer ?? null,
    meta_created_at: data.meta_created_at ?? null,
    meta_modified_at: data.meta_modified_at ?? null,
    page_count: data.page_count ?? null,
  })
  return Number(result.lastInsertRowid)
}

export function getPdfById(id: number): PdfRow | null {
  const db = getDb()
  return (db.prepare('SELECT * FROM pdfs WHERE id = ?').get(id) as PdfRow | undefined) ?? null
}

export function getPdfByPath(filePath: string): PdfRow | null {
  const db = getDb()
  return (
    (db.prepare('SELECT * FROM pdfs WHERE file_path = ?').get(filePath) as PdfRow | undefined) ??
    null
  )
}

export function listPdfs(options: ListPdfsOptions = {}): PdfRow[] {
  const db = getDb()
  const { limit = 100, offset = 0, sort = 'added_at_desc', favoritesOnly, tagId, collectionId } = options

  const conditions: string[] = []
  const params: Record<string, unknown> = { limit, offset }

  if (favoritesOnly) conditions.push('p.is_favorite = 1')
  if (tagId !== undefined) {
    conditions.push('EXISTS (SELECT 1 FROM pdf_tags pt WHERE pt.pdf_id = p.id AND pt.tag_id = @tagId)')
    params.tagId = tagId
  }
  if (collectionId !== undefined) {
    conditions.push('EXISTS (SELECT 1 FROM pdf_collections pc WHERE pc.pdf_id = p.id AND pc.collection_id = @collectionId)')
    params.collectionId = collectionId
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const orderMap: Record<string, string> = {
    added_at_desc: 'p.added_at DESC',
    added_at_asc: 'p.added_at ASC',
    file_name_asc: 'p.file_name ASC',
    file_name_desc: 'p.file_name DESC',
    file_size_desc: 'p.file_size_bytes DESC',
  }
  const orderClause = `ORDER BY ${orderMap[sort] ?? orderMap.added_at_desc}`

  return db
    .prepare(`SELECT p.* FROM pdfs p ${whereClause} ${orderClause} LIMIT @limit OFFSET @offset`)
    .all(params) as PdfRow[]
}

export function countPdfs(options: Pick<ListPdfsOptions, 'favoritesOnly' | 'tagId' | 'collectionId'> = {}): number {
  const db = getDb()
  const { favoritesOnly, tagId, collectionId } = options

  const conditions: string[] = []
  const params: Record<string, unknown> = {}

  if (favoritesOnly) conditions.push('p.is_favorite = 1')
  if (tagId !== undefined) {
    conditions.push('EXISTS (SELECT 1 FROM pdf_tags pt WHERE pt.pdf_id = p.id AND pt.tag_id = @tagId)')
    params.tagId = tagId
  }
  if (collectionId !== undefined) {
    conditions.push('EXISTS (SELECT 1 FROM pdf_collections pc WHERE pc.pdf_id = p.id AND pc.collection_id = @collectionId)')
    params.collectionId = collectionId
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const row = db.prepare(`SELECT COUNT(*) as c FROM pdfs p ${whereClause}`).get(params) as { c: number }
  return row.c
}

export function updateMetadata(id: number, data: UpdateMetadataData): void {
  const db = getDb()
  const current = getPdfById(id)
  if (!current) throw new Error(`PDF ${id} not found`)

  // Record history for changed fields
  const historyStmt = db.prepare(
    'INSERT INTO metadata_history (pdf_id, field_name, old_value, new_value) VALUES (?, ?, ?, ?)'
  )
  for (const [field, newValue] of Object.entries(data)) {
    const oldValue = current[field as keyof PdfRow] as string | null
    if (oldValue !== newValue) {
      historyStmt.run(id, field, oldValue ?? null, newValue ?? null)
    }
  }

  db.prepare(`
    UPDATE pdfs SET
      meta_title    = COALESCE(@meta_title, meta_title),
      meta_author   = COALESCE(@meta_author, meta_author),
      meta_subject  = COALESCE(@meta_subject, meta_subject),
      meta_keywords = COALESCE(@meta_keywords, meta_keywords),
      meta_creator  = COALESCE(@meta_creator, meta_creator),
      meta_producer = COALESCE(@meta_producer, meta_producer),
      meta_created_at = COALESCE(@meta_created_at, meta_created_at),
      meta_modified_at = COALESCE(@meta_modified_at, meta_modified_at),
      user_notes    = @user_notes
    WHERE id = @id
  `).run({ id, user_notes: data.user_notes ?? current.user_notes ?? null, ...data })
}

export function toggleFavorite(id: number): boolean {
  const db = getDb()
  const current = getPdfById(id)
  if (!current) throw new Error(`PDF ${id} not found`)
  const newValue = current.is_favorite === 1 ? 0 : 1
  db.prepare('UPDATE pdfs SET is_favorite = ? WHERE id = ?').run(newValue, id)
  return newValue === 1
}

export function markMissing(filePath: string): void {
  const db = getDb()
  db.prepare('UPDATE pdfs SET is_missing = 1 WHERE file_path = ?').run(filePath)
}

export function markFound(filePath: string): void {
  const db = getDb()
  db.prepare('UPDATE pdfs SET is_missing = 0, last_scanned_at = datetime(\'now\') WHERE file_path = ?').run(filePath)
}

export function updateLastOpened(id: number): void {
  const db = getDb()
  db.prepare("UPDATE pdfs SET last_opened_at = datetime('now') WHERE id = ?").run(id)
}

export function deletePdf(id: number): void {
  const db = getDb()
  db.prepare('DELETE FROM pdfs WHERE id = ?').run(id)
}
