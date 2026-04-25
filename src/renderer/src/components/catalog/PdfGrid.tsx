import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { useUIStore } from '../../store/ui.store'
import { PdfCard } from './PdfCard'
import { Spinner } from '../ui/Spinner'
import { Button } from '../ui/Button'
import type { Pdf } from '../../types'
import {
  buildMetadataFormState,
  METADATA_FIELDS,
  toMetadataPayload,
  type MetadataFormState,
} from '../metadata/metadataFields'

type SortDirection = 'asc' | 'desc'

type DetailsColumnKey =
  | 'file_name'
  | 'meta_title'
  | 'meta_author'
  | 'meta_subject'
  | 'meta_keywords'
  | 'meta_creator'
  | 'meta_producer'
  | 'meta_created_at'
  | 'meta_modified_at'
  | 'user_notes'

type DetailsColumn = {
  key: DetailsColumnKey
  label: string
  width: number
  minWidth: number
  sortable?: boolean
  fieldKey?: keyof MetadataFormState
  compact?: boolean
}

const DETAILS_COLUMNS: DetailsColumn[] = [
  { key: 'file_name', label: 'Arquivo', width: 180, minWidth: 120, sortable: true },
  { key: 'meta_title', label: 'Titulo', width: 150, minWidth: 110, sortable: true, fieldKey: 'meta_title' },
  { key: 'meta_author', label: 'Autor', width: 130, minWidth: 110, sortable: true, fieldKey: 'meta_author' },
  { key: 'meta_subject', label: 'Assunto', width: 130, minWidth: 110, sortable: true, fieldKey: 'meta_subject' },
  { key: 'meta_keywords', label: 'Palavras-chave', width: 150, minWidth: 120, sortable: true, fieldKey: 'meta_keywords' },
  { key: 'meta_creator', label: 'Criador', width: 130, minWidth: 110, sortable: true, fieldKey: 'meta_creator' },
  { key: 'meta_producer', label: 'Produtor', width: 130, minWidth: 110, sortable: true, fieldKey: 'meta_producer' },
  { key: 'meta_created_at', label: 'Criado', width: 150, minWidth: 130, sortable: true, fieldKey: 'meta_created_at', compact: true },
  { key: 'meta_modified_at', label: 'Modificado', width: 150, minWidth: 130, sortable: true, fieldKey: 'meta_modified_at', compact: true },
  { key: 'user_notes', label: 'Notas', width: 170, minWidth: 130, sortable: true, fieldKey: 'user_notes' },
]

export function PdfGrid() {
  const { currentView, currentViewId, searchQuery, displayMode } = useUIStore()

  const queryOptions = buildQueryOptions(currentView, currentViewId, searchQuery)

  const { data: pdfs = [], isLoading, error } = useQuery<Pdf[]>({
    queryKey: ['pdfs', currentView, currentViewId, searchQuery],
    queryFn: queryOptions.queryFn,
  })

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Spinner size={32} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-danger text-sm">
        Erro ao carregar PDFs.
      </div>
    )
  }

  if (pdfs.length === 0) {
    return <EmptyState view={currentView} />
  }

  if (displayMode === 'details') {
    return <PdfDetailsTable pdfs={pdfs} />
  }

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {pdfs.map((pdf) => (
          <PdfCard key={pdf.id} pdf={pdf} />
        ))}
      </div>
      <p className="text-center text-xs text-muted mt-6 pb-2">
        {pdfs.length} {pdfs.length === 1 ? 'arquivo' : 'arquivos'}
      </p>
    </div>
  )
}

function PdfDetailsTable({ pdfs }: { pdfs: Pdf[] }) {
  const queryClient = useQueryClient()
  const [pendingEdits, setPendingEdits] = useState<Record<number, MetadataFormState>>({})
  const [savingAll, setSavingAll] = useState(false)
  const [sortKey, setSortKey] = useState<DetailsColumnKey>('file_name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [columnWidths, setColumnWidths] = useState<Record<DetailsColumnKey, number>>(() =>
    Object.fromEntries(DETAILS_COLUMNS.map((column) => [column.key, column.width])) as Record<
      DetailsColumnKey,
      number
    >
  )
  const [resizingColumn, setResizingColumn] = useState<{
    key: DetailsColumnKey
    startX: number
    startWidth: number
  } | null>(null)
  const [fillDrag, setFillDrag] = useState<{
    fieldKey: keyof MetadataFormState
    value: string
    sourceIndex: number
  } | null>(null)

  useEffect(() => {
    if (!resizingColumn) return
    const activeResize = resizingColumn

    function handlePointerMove(event: PointerEvent) {
      const column = DETAILS_COLUMNS.find((item) => item.key === activeResize.key)
      if (!column) return
      const nextWidth = activeResize.startWidth + (event.clientX - activeResize.startX)
      setColumnWidths((prev) => ({
        ...prev,
        [activeResize.key]: Math.max(column.minWidth, nextWidth),
      }))
    }

    function handlePointerUp() {
      setResizingColumn(null)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)

    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [resizingColumn])

  useEffect(() => {
    if (!fillDrag) return

    function handlePointerUp() {
      setFillDrag(null)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.body.style.cursor = 'crosshair'
    document.body.style.userSelect = 'none'
    window.addEventListener('pointerup', handlePointerUp)

    return () => {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [fillDrag])

  const sortedPdfs = useMemo(() => {
    const items = [...pdfs]
    items.sort((a, b) => comparePdfs(a, b, sortKey, sortDirection))
    return items
  }, [pdfs, sortDirection, sortKey])

  const gridTemplateColumns = DETAILS_COLUMNS.map((column) => `${columnWidths[column.key]}px`).join(' ')
  const dirtyCount = Object.keys(pendingEdits).length

  function getFormForPdf(pdf: Pdf): MetadataFormState {
    return pendingEdits[pdf.id] ?? buildMetadataFormState(pdf)
  }

  function updatePdfForm(pdf: Pdf, updater: (current: MetadataFormState) => MetadataFormState) {
    setPendingEdits((prev) => {
      const current = prev[pdf.id] ?? buildMetadataFormState(pdf)
      const next = updater(current)
      if (areFormsEqual(next, buildMetadataFormState(pdf))) {
        const { [pdf.id]: _removed, ...rest } = prev
        return rest
      }
      return { ...prev, [pdf.id]: next }
    })
  }

  function handleSort(columnKey: DetailsColumnKey) {
    const column = DETAILS_COLUMNS.find((item) => item.key === columnKey)
    if (!column?.sortable) return

    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
      return
    }

    setSortKey(columnKey)
    setSortDirection('asc')
  }

  async function handleSaveAll() {
    if (dirtyCount === 0) return
    setSavingAll(true)
    try {
      for (const pdf of pdfs) {
        const pending = pendingEdits[pdf.id]
        if (!pending) continue
        await window.api.saveMetadata(pdf.id, toMetadataPayload(pending))
      }
      await queryClient.invalidateQueries({ queryKey: ['pdfs'] })
      setPendingEdits({})
    } finally {
      setSavingAll(false)
    }
  }

  function handleDiscardAll() {
    setPendingEdits({})
  }

  return (
    <div className="flex-1 overflow-auto bg-base">
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-surface px-3 py-2">
        <p className="text-[11px] text-muted">
          {dirtyCount === 0 ? 'Sem alteracoes pendentes' : `${dirtyCount} arquivo(s) com alteracoes pendentes`}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleDiscardAll} disabled={dirtyCount === 0 || savingAll}>
            Descartar
          </Button>
          <Button variant="primary" size="sm" onClick={handleSaveAll} disabled={dirtyCount === 0 || savingAll}>
            Salvar tudo
          </Button>
        </div>
      </div>
      <div style={{ minWidth: `${Object.values(columnWidths).reduce((sum, value) => sum + value, 0)}px` }}>
        <div
          className="sticky top-[41px] z-10 grid gap-px border-b border-border bg-border text-[9px] uppercase tracking-wide text-muted"
          style={{ gridTemplateColumns }}
        >
          {DETAILS_COLUMNS.map((column) => (
            <div key={column.key} className="relative bg-surface px-2 py-1.5">
              <button
                type="button"
                onClick={() => handleSort(column.key)}
                className={clsx(
                  'flex w-full items-center justify-between gap-2 text-left',
                  column.sortable ? 'hover:text-primary' : 'cursor-default'
                )}
              >
                <span className="truncate">{column.label}</span>
                {column.sortable && (
                  <span className="shrink-0 text-[8px]">
                    {sortKey === column.key ? (sortDirection === 'asc' ? '▲' : '▼') : '↕'}
                  </span>
                )}
              </button>
              <div
                onPointerDown={(event) => {
                  event.preventDefault()
                  setResizingColumn({
                    key: column.key,
                    startX: event.clientX,
                    startWidth: columnWidths[column.key],
                  })
                }}
                className="absolute inset-y-0 right-0 w-2 cursor-col-resize"
              />
            </div>
          ))}
        </div>
        <div className="divide-y divide-border">
          {sortedPdfs.map((pdf, index) => (
            <EditablePdfRow
              key={pdf.id}
              pdf={pdf}
              rowIndex={index}
              gridTemplateColumns={gridTemplateColumns}
              form={getFormForPdf(pdf)}
              updatePdfForm={updatePdfForm}
              startFillDrag={(fieldKey, value) => setFillDrag({ fieldKey, value, sourceIndex: index })}
              applyFillDrag={(targetPdf, targetIndex) => {
                if (!fillDrag || targetIndex <= fillDrag.sourceIndex) return
                updatePdfForm(targetPdf, (current) => ({ ...current, [fillDrag.fieldKey]: fillDrag.value }))
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function EditablePdfRow({
  pdf,
  rowIndex,
  gridTemplateColumns,
  form,
  updatePdfForm,
  startFillDrag,
  applyFillDrag,
}: {
  pdf: Pdf
  rowIndex: number
  gridTemplateColumns: string
  form: MetadataFormState
  updatePdfForm: (pdf: Pdf, updater: (current: MetadataFormState) => MetadataFormState) => void
  startFillDrag: (fieldKey: keyof MetadataFormState, value: string) => void
  applyFillDrag: (pdf: Pdf, rowIndex: number) => void
}) {
  const { setSelectedPdf } = useUIStore()

  return (
    <div className="grid gap-px bg-border" style={{ gridTemplateColumns }}>
      <div className="bg-surface px-2 py-1.5">
        <button
          type="button"
          onClick={() => setSelectedPdf(pdf)}
          onDoubleClick={() => void window.api.openInSystem(pdf.id)}
          className="w-full text-left"
          title={pdf.file_path}
        >
          <p className="text-[11px] leading-4 text-primary truncate">{pdf.file_name}</p>
        </button>
      </div>

      {DETAILS_COLUMNS.filter((column) => column.fieldKey).map((column) => (
        <MetadataCell
          key={column.key}
          form={form}
          pdf={pdf}
          rowIndex={rowIndex}
          updatePdfForm={updatePdfForm}
          fieldKey={column.fieldKey as keyof MetadataFormState}
          compact={column.compact}
          startFillDrag={startFillDrag}
          applyFillDrag={applyFillDrag}
        />
      ))}
    </div>
  )
}

function comparePdfs(a: Pdf, b: Pdf, sortKey: DetailsColumnKey, direction: SortDirection): number {
  const aValue = getSortableValue(a, sortKey)
  const bValue = getSortableValue(b, sortKey)
  const result = aValue.localeCompare(bValue, undefined, { numeric: true, sensitivity: 'base' })
  return direction === 'asc' ? result : -result
}

function getSortableValue(pdf: Pdf, key: DetailsColumnKey): string {
  switch (key) {
    case 'file_name':
      return pdf.file_name ?? ''
    case 'meta_title':
      return pdf.meta_title ?? ''
    case 'meta_author':
      return pdf.meta_author ?? ''
    case 'meta_subject':
      return pdf.meta_subject ?? ''
    case 'meta_keywords':
      return pdf.meta_keywords ?? ''
    case 'meta_creator':
      return pdf.meta_creator ?? ''
    case 'meta_producer':
      return pdf.meta_producer ?? ''
    case 'meta_created_at':
      return pdf.meta_created_at ?? ''
    case 'meta_modified_at':
      return pdf.meta_modified_at ?? ''
    case 'user_notes':
      return pdf.user_notes ?? ''
    default:
      return ''
  }
}

function MetadataCell({
  form,
  pdf,
  rowIndex,
  updatePdfForm,
  fieldKey,
  compact = false,
  startFillDrag,
  applyFillDrag,
}: {
  form: MetadataFormState
  pdf: Pdf
  rowIndex: number
  updatePdfForm: (pdf: Pdf, updater: (current: MetadataFormState) => MetadataFormState) => void
  fieldKey: keyof MetadataFormState
  compact?: boolean
  startFillDrag: (fieldKey: keyof MetadataFormState, value: string) => void
  applyFillDrag: (pdf: Pdf, rowIndex: number) => void
}) {
  const field = METADATA_FIELDS.find((item) => item.key === fieldKey)
  if (!field) return null

  const baseClass = clsx(
    'w-full bg-base border border-border rounded px-1.5 py-1 text-[11px] leading-4 text-primary focus:outline-none focus:ring-1 focus:ring-accent',
    compact ? 'h-7' : 'h-7'
  )

  const handleChange = (value: string) => {
    updatePdfForm(pdf, (current) => ({ ...current, [fieldKey]: value }))
  }

  return (
    <div
      className="relative bg-surface px-2 py-1.5"
      onPointerEnter={() => applyFillDrag(pdf, rowIndex)}
    >
      <input
        type={field.input === 'textarea' ? 'text' : field.input}
        value={form[fieldKey]}
        onChange={(e) => handleChange(e.target.value)}
        className={baseClass}
      />
      <button
        type="button"
        onPointerDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
          startFillDrag(fieldKey, form[fieldKey])
        }}
        className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-[2px] border border-border bg-raised hover:bg-accent/30"
        title="Arrastar valor para baixo"
        aria-label={`Arrastar valor de ${field.label} para baixo`}
      />
    </div>
  )
}

function areFormsEqual(a: MetadataFormState, b: MetadataFormState): boolean {
  return (
    a.meta_title === b.meta_title &&
    a.meta_author === b.meta_author &&
    a.meta_subject === b.meta_subject &&
    a.meta_keywords === b.meta_keywords &&
    a.meta_creator === b.meta_creator &&
    a.meta_producer === b.meta_producer &&
    a.meta_created_at === b.meta_created_at &&
    a.meta_modified_at === b.meta_modified_at &&
    a.user_notes === b.user_notes
  )
}

function buildQueryOptions(view: string, viewId: number | null, searchQuery: string) {
  if (searchQuery.trim()) {
    return {
      queryFn: () => window.api.searchPdfs({ query: searchQuery, limit: 200 }),
    }
  }

  switch (view) {
    case 'favorites':
      return {
        queryFn: () => window.api.listPdfs({ favoritesOnly: true, limit: 500 }),
      }
    case 'tag':
      return {
        queryFn: () => window.api.listPdfs({ tagId: viewId ?? undefined, limit: 500 }),
      }
    case 'collection':
      return {
        queryFn: () => window.api.listPdfs({ collectionId: viewId ?? undefined, limit: 500 }),
      }
    case 'missing':
      return {
        queryFn: () => window.api.searchPdfs({ missingOnly: true, limit: 500 }),
      }
    default:
      return {
        queryFn: () => window.api.listPdfs({ limit: 500 }),
      }
  }
}

function EmptyState({ view }: { view: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-8">
      <div className="w-16 h-16 rounded-full bg-raised flex items-center justify-center text-2xl">
        {view === 'favorites' ? '★' : view === 'missing' ? '⚠' : '📂'}
      </div>
      <div>
        <p className="text-primary font-medium mb-1">
          {view === 'favorites'
            ? 'Nenhum favorito ainda'
            : view === 'missing'
              ? 'Nenhum arquivo ausente'
              : 'Biblioteca vazia'}
        </p>
        <p className="text-secondary text-sm">
          {view === 'library'
            ? 'Clique em "Importar pasta" para adicionar PDFs'
            : 'Nada para mostrar aqui'}
        </p>
      </div>
    </div>
  )
}
