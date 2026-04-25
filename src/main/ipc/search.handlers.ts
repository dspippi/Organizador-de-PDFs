import { IpcMain } from 'electron'
import { searchPdfs, type SearchOptions } from '../database/search.repo'

export function registerSearchHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('search:pdfs', (_event, options: SearchOptions) => {
    return searchPdfs(options)
  })
}
