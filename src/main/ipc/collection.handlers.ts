import { IpcMain } from 'electron'
import {
  listCollections,
  createCollection,
  updateCollection,
  deleteCollection,
  addPdfToCollection,
  removePdfFromCollection,
  getCollectionsForPdf,
  getPdfCountByCollection,
} from '../database/collections.repo'

export function registerCollectionHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('collections:list', () => listCollections())
  ipcMain.handle('collections:create', (_event, name: string, icon: string, parentId?: number) =>
    createCollection(name, icon, parentId)
  )
  ipcMain.handle('collections:update', (_event, id: number, name: string, icon: string) =>
    updateCollection(id, name, icon)
  )
  ipcMain.handle('collections:delete', (_event, id: number) => deleteCollection(id))
  ipcMain.handle('collections:add-pdf', (_event, pdfId: number, collectionId: number) =>
    addPdfToCollection(pdfId, collectionId)
  )
  ipcMain.handle('collections:remove-pdf', (_event, pdfId: number, collectionId: number) =>
    removePdfFromCollection(pdfId, collectionId)
  )
  ipcMain.handle('collections:for-pdf', (_event, pdfId: number) => getCollectionsForPdf(pdfId))
  ipcMain.handle('collections:count-by-collection', () => getPdfCountByCollection())
}
