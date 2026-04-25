import { contextBridge, ipcRenderer } from 'electron'

/**
 * The IPC bridge exposed to the renderer process via window.api.
 * This is the ONLY way the React UI can communicate with the backend.
 * Every operation available to the renderer must be explicitly listed here.
 */
const api = {
  // ── PDFs ──────────────────────────────────────────────────────
  importFolder: (folderPath?: string) =>
    ipcRenderer.invoke('pdf:import-folder', folderPath),

  listPdfs: (options: {
    limit?: number
    offset?: number
    sort?: string
    favoritesOnly?: boolean
    tagId?: number
    collectionId?: number
  }) => ipcRenderer.invoke('pdf:list', options),

  countPdfs: (options: { favoritesOnly?: boolean; tagId?: number; collectionId?: number }) =>
    ipcRenderer.invoke('pdf:count', options),

  getPdf: (id: number) => ipcRenderer.invoke('pdf:get', id),
  getPdfBytes: (id: number) => ipcRenderer.invoke('pdf:get-bytes', id) as Promise<Uint8Array>,

  getPdfTags: (pdfId: number) => ipcRenderer.invoke('pdf:get-tags', pdfId),

  saveMetadata: (
    pdfId: number,
    data: {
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
  ) => ipcRenderer.invoke('pdf:save-metadata', pdfId, data),

  toggleFavorite: (id: number) => ipcRenderer.invoke('pdf:toggle-favorite', id),

  openInSystem: (id: number) => ipcRenderer.invoke('pdf:open-in-system', id),

  markOpened: (id: number) => ipcRenderer.invoke('pdf:mark-opened', id),

  showInExplorer: (id: number) => ipcRenderer.invoke('pdf:show-in-explorer', id),

  deletePdf: (id: number) => ipcRenderer.invoke('pdf:delete', id),
  getPdfThumbnailCache: (cacheKey: string) => ipcRenderer.invoke('pdf:get-thumbnail-cache', cacheKey),
  setPdfThumbnailCache: (cacheKey: string, dataUrl: string) =>
    ipcRenderer.invoke('pdf:set-thumbnail-cache', cacheKey, dataUrl),

  // ── Tags ──────────────────────────────────────────────────────
  listTags: () => ipcRenderer.invoke('tags:list'),

  createTag: (name: string, color: string) => ipcRenderer.invoke('tags:create', name, color),

  updateTag: (id: number, name: string, color: string) =>
    ipcRenderer.invoke('tags:update', id, name, color),

  deleteTag: (id: number) => ipcRenderer.invoke('tags:delete', id),

  addTagToPdf: (pdfId: number, tagId: number) =>
    ipcRenderer.invoke('tags:add-to-pdf', pdfId, tagId),

  removeTagFromPdf: (pdfId: number, tagId: number) =>
    ipcRenderer.invoke('tags:remove-from-pdf', pdfId, tagId),

  getTagCounts: () => ipcRenderer.invoke('tags:count-by-tag'),

  // ── Collections ───────────────────────────────────────────────
  listCollections: () => ipcRenderer.invoke('collections:list'),

  createCollection: (name: string, icon: string, parentId?: number) =>
    ipcRenderer.invoke('collections:create', name, icon, parentId),

  updateCollection: (id: number, name: string, icon: string) =>
    ipcRenderer.invoke('collections:update', id, name, icon),

  deleteCollection: (id: number) => ipcRenderer.invoke('collections:delete', id),

  addPdfToCollection: (pdfId: number, collectionId: number) =>
    ipcRenderer.invoke('collections:add-pdf', pdfId, collectionId),

  removePdfFromCollection: (pdfId: number, collectionId: number) =>
    ipcRenderer.invoke('collections:remove-pdf', pdfId, collectionId),

  getCollectionsForPdf: (pdfId: number) => ipcRenderer.invoke('collections:for-pdf', pdfId),

  getCollectionCounts: () => ipcRenderer.invoke('collections:count-by-collection'),

  // ── Search ────────────────────────────────────────────────────
  searchPdfs: (options: {
    query?: string
    tagIds?: number[]
    collectionId?: number
    favoritesOnly?: boolean
    missingOnly?: boolean
    limit?: number
    offset?: number
  }) => ipcRenderer.invoke('search:pdfs', options),

  // ── Watched Folders ───────────────────────────────────────────
  listFolders: () => ipcRenderer.invoke('folders:list'),
  unsyncFolder: (folderPath: string) => ipcRenderer.invoke('folders:unsync', folderPath),
}

contextBridge.exposeInMainWorld('api', api)

// TypeScript declaration so the renderer knows window.api exists
export type ElectronAPI = typeof api
