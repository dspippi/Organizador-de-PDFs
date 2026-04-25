import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useUIStore } from '../../store/ui.store'
import { Button } from '../ui/Button'
import type { Pdf } from '../../types'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  buildMetadataFormState,
  METADATA_FIELDS,
  toMetadataPayload,
  type MetadataFormState,
} from './metadataFields'

export function MetadataPanel() {
  const { selectedPdf, setSelectedPdf, setPreviewPdf } = useUIStore()

  if (!selectedPdf) {
    return (
      <aside className="w-72 shrink-0 bg-surface border-l border-border flex items-center justify-center">
        <p className="text-muted text-sm text-center px-4">
          Selecione um PDF para ver os detalhes
        </p>
      </aside>
    )
  }

  return (
    <aside className="w-72 shrink-0 bg-surface border-l border-border flex flex-col overflow-hidden animate-slide-in-right">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <h2 className="text-sm font-semibold text-primary truncate">Detalhes</h2>
        <button
          onClick={() => setSelectedPdf(null)}
          className="text-muted hover:text-secondary text-xs p-1"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <PdfDetails pdf={selectedPdf} />
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-border flex flex-col gap-2 shrink-0">
        <Button
          variant="primary"
          className="w-full justify-center"
          onClick={() => setPreviewPdf(selectedPdf)}
        >
          Abrir preview
        </Button>
        <Button
          variant="ghost"
          className="w-full justify-center"
          onClick={() => window.api.openInSystem(selectedPdf.id)}
        >
          Abrir no sistema
        </Button>
        <Button
          variant="ghost"
          className="w-full justify-center"
          onClick={() => window.api.showInExplorer(selectedPdf.id)}
        >
          Mostrar no Explorer
        </Button>
      </div>
    </aside>
  )
}

function PdfDetails({ pdf }: { pdf: Pdf }) {
  const [editing, setEditing] = useState(false)
  const queryClient = useQueryClient()

  const [form, setForm] = useState<MetadataFormState>(() => buildMetadataFormState(pdf))

  async function handleSave() {
    await window.api.saveMetadata(pdf.id, toMetadataPayload(form))
    await queryClient.invalidateQueries({ queryKey: ['pdfs'] })
    setEditing(false)
  }

  const sizeLabel = formatSize(pdf.file_size_bytes)
  const addedAt = formatDate(pdf.added_at)

  return (
    <div className="px-4 py-4 space-y-4">
      {/* File info */}
      <div>
        <Label>Arquivo</Label>
        <p className="text-xs text-secondary break-all mt-1">{pdf.file_path}</p>
        <div className="flex gap-3 mt-1.5">
          <Stat label="Tamanho" value={sizeLabel} />
          {pdf.page_count && <Stat label="Páginas" value={String(pdf.page_count)} />}
          <Stat label="Adicionado" value={addedAt} />
        </div>
      </div>

      {/* Metadata */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Metadados</Label>
          <button
            onClick={() => setEditing(!editing)}
            className="text-xs text-accent hover:underline"
          >
            {editing ? 'Cancelar' : 'Editar'}
          </button>
        </div>

        {editing ? (
          <MetadataForm form={form} onChange={setForm} onSave={handleSave} onCancel={() => setEditing(false)} />
        ) : (
          <MetadataReadOnly pdf={pdf} />
        )}
      </div>
    </div>
  )
}

function MetadataReadOnly({ pdf }: { pdf: Pdf }) {
  return (
    <div className="space-y-2">
      <Field label="Título" value={pdf.meta_title} />
      <Field label="Autor" value={pdf.meta_author} />
      <Field label="Assunto" value={pdf.meta_subject} />
      <Field label="Palavras-chave" value={pdf.meta_keywords} />
      <Field label="Criador" value={pdf.meta_creator} />
      <Field label="Produtor" value={pdf.meta_producer} />
      <Field label="Criado em" value={formatDateTime(pdf.meta_created_at)} />
      <Field label="Modificado em" value={formatDateTime(pdf.meta_modified_at)} />
      {pdf.user_notes && <Field label="Notas" value={pdf.user_notes} />}
    </div>
  )
}

function MetadataForm({
  form,
  onChange,
  onSave,
  onCancel,
}: {
  form: MetadataFormState
  onChange: (f: MetadataFormState) => void
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div className="space-y-2">
      {METADATA_FIELDS.map(({ key, label, input }) => (
        <div key={key}>
          <label className="text-[10px] text-muted uppercase tracking-wide">{label}</label>
          {input === 'textarea' ? (
            <textarea
              value={form[key]}
              onChange={(e) => onChange({ ...form, [key]: e.target.value })}
              rows={3}
              className="w-full mt-0.5 bg-base border border-border rounded px-2 py-1 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-accent resize-y"
            />
          ) : (
            <input
              type={input}
              value={form[key]}
              onChange={(e) => onChange({ ...form, [key]: e.target.value })}
              className="w-full mt-0.5 bg-base border border-border rounded px-2 py-1 text-xs text-primary focus:outline-none focus:ring-1 focus:ring-accent"
            />
          )}
        </div>
      ))}
      <div className="flex gap-2 pt-1">
        <Button variant="primary" size="sm" onClick={onSave}>Salvar</Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  )
}

// ── Small helpers ──────────────────────────────────────────────

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">{children}</p>
}

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <div>
      <p className="text-[10px] text-muted uppercase tracking-wide">{label}</p>
      <p className="text-xs text-secondary mt-0.5 break-words">{value}</p>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-muted">{label}</p>
      <p className="text-xs text-secondary">{value}</p>
    </div>
  )
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function formatDate(iso: string): string {
  try {
    return format(new Date(iso), 'dd/MM/yy', { locale: ptBR })
  } catch {
    return iso
  }
}

function formatDateTime(iso: string | null): string | null {
  if (!iso) return null
  try {
    return format(new Date(iso), 'dd/MM/yy HH:mm', { locale: ptBR })
  } catch {
    return iso
  }
}
