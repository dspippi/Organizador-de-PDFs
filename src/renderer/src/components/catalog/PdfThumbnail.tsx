import { useEffect, useRef, useState } from 'react'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import type { Pdf } from '../../types'

GlobalWorkerOptions.workerSrc = new URL(
  '../../../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

const MAX_CONCURRENT_RENDERS = 2
const TARGET_THUMBNAIL_WIDTH = 520
const MAX_RENDER_SCALE = 2.4
let activeRenders = 0
const waitQueue: Array<() => void> = []

async function withThumbnailSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeRenders >= MAX_CONCURRENT_RENDERS) {
    await new Promise<void>((resolve) => waitQueue.push(resolve))
  }
  activeRenders += 1
  try {
    return await task()
  } finally {
    activeRenders -= 1
    const next = waitQueue.shift()
    if (next) next()
  }
}

export function PdfThumbnail({ pdf, title }: { pdf: Pdf; title: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '300px' }
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isVisible || pdf.is_missing === 1) return

    let canceled = false
    const cacheKey = buildThumbnailCacheKey(pdf)

    async function loadThumbnail() {
      setStatus('loading')

      const cached = await window.api.getPdfThumbnailCache(cacheKey)
      if (canceled) return
      if (cached) {
        setThumbnailUrl(cached)
        setStatus('ready')
        return
      }

      try {
        const rendered = await withThumbnailSlot(async () => {
          const pdfBytes = await window.api.getPdfBytes(pdf.id)
          const pdfDocument = await getDocument({ data: pdfBytes }).promise
          const page = await pdfDocument.getPage(1)
          const viewport = page.getViewport({ scale: 1 })
          const scale = Math.min(MAX_RENDER_SCALE, TARGET_THUMBNAIL_WIDTH / viewport.width)
          const scaledViewport = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          if (!context) throw new Error('Canvas 2D context unavailable')

          canvas.width = Math.ceil(scaledViewport.width)
          canvas.height = Math.ceil(scaledViewport.height)

          await page.render({ canvasContext: context, viewport: scaledViewport }).promise

          const dataUrl = canvas.toDataURL('image/webp', 0.9)
          page.cleanup()
          await pdfDocument.destroy()
          return dataUrl
        })

        if (canceled) return
        setThumbnailUrl(rendered)
        setStatus('ready')
        void window.api.setPdfThumbnailCache(cacheKey, rendered)
      } catch (error) {
        if (canceled) return
        console.error('Failed to render PDF thumbnail', error)
        setStatus('error')
      }
    }

    void loadThumbnail()

    return () => {
      canceled = true
    }
  }, [isVisible, pdf])

  return (
    <div ref={containerRef} className="w-full h-full">
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={title}
          className="w-full h-full object-cover"
          loading="lazy"
          draggable={false}
        />
      ) : (
        <PdfThumbnailPlaceholder title={title} loading={status === 'loading'} />
      )}
    </div>
  )
}

function PdfThumbnailPlaceholder({
  title,
  loading,
}: {
  title: string
  loading: boolean
}) {
  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#06b6d4', '#10b981', '#f59e0b']
  const color = colors[title.charCodeAt(0) % colors.length]

  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center gap-2 p-3"
      style={{ background: `${color}15` }}
    >
      <svg viewBox="0 0 40 52" className="w-10 h-14 shrink-0" fill="none">
        <rect x="0" y="0" width="40" height="52" rx="3" fill={`${color}30`} />
        <rect
          x="0"
          y="0"
          width="40"
          height="52"
          rx="3"
          stroke={color}
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />
        <path
          d="M8 16h24M8 22h24M8 28h16"
          stroke={color}
          strokeOpacity="0.6"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text
          x="20"
          y="46"
          textAnchor="middle"
          fontSize="8"
          fill={color}
          fontWeight="600"
          fontFamily="sans-serif"
        >
          PDF
        </text>
      </svg>
      {loading && <span className="text-[10px] text-muted">Carregando capa...</span>}
    </div>
  )
}

function buildThumbnailCacheKey(pdf: Pdf): string {
  return `${pdf.id}:${pdf.file_size_bytes}:${pdf.last_scanned_at}:w${TARGET_THUMBNAIL_WIDTH}:s${MAX_RENDER_SCALE}`
}
