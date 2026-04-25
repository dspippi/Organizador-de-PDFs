import { IpcMain, dialog, shell } from 'electron'
import { scanFolder } from '../services/scanner.service'
import { savePdfMetadata } from '../services/metadata.service'
import { getPdfBytes, getThumbnailCache, setThumbnailCache } from '../services/thumbnail-cache.service'
import {
  listPdfs,
  countPdfs,
  getPdfById,
  toggleFavorite,
  updateLastOpened,
  deletePdf,
  type ListPdfsOptions,
} from '../database/pdfs.repo'
import {
  getTagsForPdf,
  listTags,
  createTag,
  updateTag,
  deleteTag,
  addTagToPdf,
  removeTagFromPdf,
  getPdfCountByTag,
} from '../database/tags.repo'
import { listWatchedFolders, unsyncFolder } from '../database/watched.repo'

export function registerPdfHandlers(ipcMain: IpcMain): void {
  // --- File import ---
  ipcMain.handle('pdf:import-folder', async (_event, folderPath?: string) => {
    let targetPath = folderPath
    if (!targetPath) {
      const result = await dialog.showOpenDialog({ properties: ['openDirectory'] })
      if (result.canceled || result.filePaths.length === 0) return null
      targetPath = result.filePaths[0]
    }
    return scanFolder(targetPath)
  })

  // --- List / fetch ---
  ipcMain.handle('pdf:list', (_event, options: ListPdfsOptions) => {
    return listPdfs(options)
  })

  ipcMain.handle('pdf:count', (_event, options: Pick<ListPdfsOptions, 'favoritesOnly' | 'tagId' | 'collectionId'>) => {
    return countPdfs(options)
  })

  ipcMain.handle('pdf:get', (_event, id: number) => {
    return getPdfById(id)
  })

  ipcMain.handle('pdf:get-tags', (_event, pdfId: number) => {
    return getTagsForPdf(pdfId)
  })

  ipcMain.handle('pdf:get-bytes', (_event, pdfId: number) => {
    return getPdfBytes(pdfId)
  })

  ipcMain.handle('pdf:get-thumbnail-cache', (_event, cacheKey: string) => {
    return getThumbnailCache(cacheKey)
  })

  ipcMain.handle('pdf:set-thumbnail-cache', (_event, cacheKey: string, dataUrl: string) => {
    setThumbnailCache(cacheKey, dataUrl)
  })

  // --- Metadata editing ---
  ipcMain.handle('pdf:save-metadata', async (_event, pdfId: number, data) => {
    await savePdfMetadata(pdfId, data)
    return getPdfById(pdfId)
  })

  // --- Favorite ---
  ipcMain.handle('pdf:toggle-favorite', (_event, id: number) => {
    return toggleFavorite(id)
  })

  // --- Open ---
  ipcMain.handle('pdf:open-in-system', async (_event, id: number) => {
    const record = getPdfById(id)
    if (!record) throw new Error('PDF not found')
    updateLastOpened(id)
    await shell.openPath(record.file_path)
  })

  ipcMain.handle('pdf:mark-opened', (_event, id: number) => {
    updateLastOpened(id)
  })

  // --- Show in Explorer ---
  ipcMain.handle('pdf:show-in-explorer', (_event, id: number) => {
    const record = getPdfById(id)
    if (!record) return
    shell.showItemInFolder(record.file_path)
  })

  // --- Delete from catalog ---
  ipcMain.handle('pdf:delete', (_event, id: number) => {
    deletePdf(id)
  })

  // --- Tags ---
  ipcMain.handle('tags:list', () => listTags())
  ipcMain.handle('tags:create', (_event, name: string, color: string) => createTag(name, color))
  ipcMain.handle('tags:update', (_event, id: number, name: string, color: string) => updateTag(id, name, color))
  ipcMain.handle('tags:delete', (_event, id: number) => deleteTag(id))
  ipcMain.handle('tags:add-to-pdf', (_event, pdfId: number, tagId: number) => addTagToPdf(pdfId, tagId))
  ipcMain.handle('tags:remove-from-pdf', (_event, pdfId: number, tagId: number) => removeTagFromPdf(pdfId, tagId))
  ipcMain.handle('tags:count-by-tag', () => getPdfCountByTag())

  // --- Watched folders ---
  ipcMain.handle('folders:list', () => listWatchedFolders())
  ipcMain.handle('folders:unsync', (_event, folderPath: string) => unsyncFolder(folderPath))
}
