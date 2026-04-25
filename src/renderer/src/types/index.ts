// Mirrors the PdfRow shape from the database — used throughout the renderer
export interface Pdf {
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

export interface Tag {
  id: number
  name: string
  color: string
  created_at: string
}

export interface Collection {
  id: number
  name: string
  description: string | null
  icon: string
  parent_id: number | null
  sort_order: number
  created_at: string
}

export interface WatchedFolder {
  id: number
  folder_path: string
  is_recursive: number
  last_scanned_at: string | null
  added_at: string
}

export type SortOption =
  | 'added_at_desc'
  | 'added_at_asc'
  | 'file_name_asc'
  | 'file_name_desc'
  | 'file_size_desc'

export interface ListPdfsOptions {
  limit?: number
  offset?: number
  sort?: SortOption
  favoritesOnly?: boolean
  tagId?: number
  collectionId?: number
}

// Augment the Window interface so TypeScript knows about window.api
declare global {
  interface Window {
    api: import('../../../preload/index').ElectronAPI
  }
}
