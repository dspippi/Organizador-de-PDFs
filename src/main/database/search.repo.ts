import { getDb } from './index'
import type { PdfRow } from './pdfs.repo'

export interface SearchOptions {
  query?: string
  tagIds?: number[]
  collectionId?: number
  favoritesOnly?: boolean
  missingOnly?: boolean
  limit?: number
  offset?: number
}

export function searchPdfs(options: SearchOptions): PdfRow[] {
  const db = getDb()
  const { query, tagIds, collectionId, favoritesOnly, missingOnly, limit = 100, offset = 0 } = options

  const conditions: string[] = []
  const params: Record<string, unknown> = { limit, offset }

  if (query && query.trim()) {
    // FTS5 full-text search — returns ranked results
    conditions.push(`p.id IN (
      SELECT CAST(pdf_id AS INTEGER) FROM pdfs_fts
      WHERE pdfs_fts MATCH @ftsQuery
      ORDER BY rank
    )`)
    // Escape special FTS5 characters and append wildcard
    params.ftsQuery = escapeFts(query.trim()) + '*'
  }

  if (favoritesOnly) conditions.push('p.is_favorite = 1')
  if (missingOnly) conditions.push('p.is_missing = 1')

  if (tagIds && tagIds.length > 0) {
    // PDF must have ALL specified tags
    for (let i = 0; i < tagIds.length; i++) {
      conditions.push(
        `EXISTS (SELECT 1 FROM pdf_tags pt${i} WHERE pt${i}.pdf_id = p.id AND pt${i}.tag_id = @tagId${i})`
      )
      params[`tagId${i}`] = tagIds[i]
    }
  }

  if (collectionId !== undefined) {
    conditions.push(
      'EXISTS (SELECT 1 FROM pdf_collections pc WHERE pc.pdf_id = p.id AND pc.collection_id = @collectionId)'
    )
    params.collectionId = collectionId
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  return db
    .prepare(
      `SELECT p.* FROM pdfs p ${whereClause}
       ORDER BY p.added_at DESC
       LIMIT @limit OFFSET @offset`
    )
    .all(params) as PdfRow[]
}

function escapeFts(input: string): string {
  // Remove characters that would break FTS5 syntax
  return input.replace(/['"*^]/g, ' ').trim()
}
