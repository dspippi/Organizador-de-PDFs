import { app } from 'electron'
import { createHash } from 'crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { getPdfById } from '../database/pdfs.repo'

const THUMB_CACHE_DIR = join(app.getPath('userData'), 'thumb-cache')

export function getPdfBytes(pdfId: number): Uint8Array {
  const record = getPdfById(pdfId)
  if (!record) throw new Error(`PDF record ${pdfId} not found`)
  return new Uint8Array(readFileSync(record.file_path))
}

export function getThumbnailCache(cacheKey: string): string | null {
  const cachePath = resolveCachePath(cacheKey)
  if (!existsSync(cachePath)) return null
  return readFileSync(cachePath, 'utf8')
}

export function setThumbnailCache(cacheKey: string, dataUrl: string): void {
  ensureCacheDir()
  writeFileSync(resolveCachePath(cacheKey), dataUrl, 'utf8')
}

function ensureCacheDir(): void {
  if (!existsSync(THUMB_CACHE_DIR)) {
    mkdirSync(THUMB_CACHE_DIR, { recursive: true })
  }
}

function resolveCachePath(cacheKey: string): string {
  ensureCacheDir()
  const safeName = createHash('sha1').update(cacheKey).digest('hex')
  return join(THUMB_CACHE_DIR, `${safeName}.txt`)
}
