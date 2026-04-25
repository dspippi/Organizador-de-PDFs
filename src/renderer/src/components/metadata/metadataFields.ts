import type { Pdf } from '../../types'

export type MetadataFormState = {
  meta_title: string
  meta_author: string
  meta_subject: string
  meta_keywords: string
  meta_creator: string
  meta_producer: string
  meta_created_at: string
  meta_modified_at: string
  user_notes: string
}

export const METADATA_FIELDS: Array<{
  key: keyof MetadataFormState
  label: string
  input: 'text' | 'datetime-local' | 'textarea'
}> = [
  { key: 'meta_title', label: 'Titulo', input: 'text' },
  { key: 'meta_author', label: 'Autor', input: 'text' },
  { key: 'meta_subject', label: 'Assunto', input: 'text' },
  { key: 'meta_keywords', label: 'Palavras-chave', input: 'text' },
  { key: 'meta_creator', label: 'Criador', input: 'text' },
  { key: 'meta_producer', label: 'Produtor', input: 'text' },
  { key: 'meta_created_at', label: 'Criado em', input: 'datetime-local' },
  { key: 'meta_modified_at', label: 'Modificado em', input: 'datetime-local' },
  { key: 'user_notes', label: 'Notas', input: 'textarea' },
]

export function buildMetadataFormState(pdf: Pdf): MetadataFormState {
  return {
    meta_title: pdf.meta_title ?? '',
    meta_author: pdf.meta_author ?? '',
    meta_subject: pdf.meta_subject ?? '',
    meta_keywords: pdf.meta_keywords ?? '',
    meta_creator: pdf.meta_creator ?? '',
    meta_producer: pdf.meta_producer ?? '',
    meta_created_at: toDateTimeLocalValue(pdf.meta_created_at),
    meta_modified_at: toDateTimeLocalValue(pdf.meta_modified_at),
    user_notes: pdf.user_notes ?? '',
  }
}

export function toMetadataPayload(form: MetadataFormState) {
  return {
    meta_title: emptyToUndefined(form.meta_title),
    meta_author: emptyToUndefined(form.meta_author),
    meta_subject: emptyToUndefined(form.meta_subject),
    meta_keywords: emptyToUndefined(form.meta_keywords),
    meta_creator: emptyToUndefined(form.meta_creator),
    meta_producer: emptyToUndefined(form.meta_producer),
    meta_created_at: dateTimeLocalToIso(form.meta_created_at),
    meta_modified_at: dateTimeLocalToIso(form.meta_modified_at),
    user_notes: emptyToUndefined(form.user_notes),
  }
}

function emptyToUndefined(value: string) {
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

function toDateTimeLocalValue(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function dateTimeLocalToIso(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const date = new Date(trimmed)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}
