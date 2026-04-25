import { clsx } from 'clsx'
import { useUIStore } from '../../store/ui.store'
import type { Pdf } from '../../types'
import { PdfThumbnail } from './PdfThumbnail'

interface PdfCardProps {
  pdf: Pdf
}

export function PdfCard({ pdf }: PdfCardProps) {
  const { selectedPdf, setSelectedPdf } = useUIStore()
  const isSelected = selectedPdf?.id === pdf.id

  const displayTitle = pdf.meta_title || pdf.file_name.replace(/\.pdf$/i, '')
  const displayAuthor = pdf.meta_author || 'Autor desconhecido'
  const sizeKb = Math.round(pdf.file_size_bytes / 1024)
  const sizeLabel = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`

  return (
    <div
      onClick={() => setSelectedPdf(pdf)}
      onDoubleClick={() => void window.api.openInSystem(pdf.id)}
      className={clsx(
        'group relative flex flex-col rounded-lg border cursor-pointer transition-all select-none',
        'hover:border-accent/50 hover:shadow-lg hover:shadow-black/20',
        isSelected
          ? 'border-accent bg-accent/10'
          : 'border-border bg-surface hover:bg-raised/50'
      )}
    >
      {/* Thumbnail area */}
      <div className="relative aspect-[3/4] rounded-t-lg overflow-hidden bg-raised flex items-center justify-center">
        {pdf.is_missing === 1 && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10">
            <span className="text-warning text-xs font-medium">Arquivo ausente</span>
          </div>
        )}
        <PdfThumbnail pdf={pdf} title={displayTitle} />

        {/* Favorite star */}
        {pdf.is_favorite === 1 && (
          <span className="absolute top-1.5 right-1.5 text-warning text-sm">★</span>
        )}
      </div>

      {/* Info */}
      <div className="p-2.5 flex flex-col gap-0.5">
        <p
          className="text-xs font-medium text-primary leading-snug line-clamp-2"
          title={displayTitle}
        >
          {displayTitle}
        </p>
        <p className="text-[11px] text-muted truncate">{displayAuthor}</p>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px] text-muted">
            {pdf.page_count ? `${pdf.page_count} págs` : ''}
          </span>
          <span className="text-[10px] text-muted">{sizeLabel}</span>
        </div>
      </div>
    </div>
  )
}
