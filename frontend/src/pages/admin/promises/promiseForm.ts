import type { PromiseAdminDetail, PromiseCreateInput, PromiseUpdateInput } from '../../../api/admin'
import { isApiError } from '../../../api/errors'
import type { PromiseType } from '../../../api/types'

/** What the form fields hold (strings, as the inputs give them). */
export type PromiseFormValues = {
  subject: string
  title: string
  description: string
  category: string
  type: PromiseType | ''
  documentId: string
  page: string
  quote: string
  /** Why an existing quote or page changes (goes to the audit log). */
  reason: string
}

export type PromiseFormErrors = Partial<Record<keyof PromiseFormValues, string>>

/** Limits from backend/app/schemas/admin.py. */
export const TITLE_MAX = 300
export const REASON_MIN = 3
export const REASON_MAX = 1000

export function formValuesFrom(promise?: PromiseAdminDetail): PromiseFormValues {
  return {
    subject: promise?.subject.slug ?? '',
    title: promise?.title ?? '',
    description: promise?.description ?? '',
    category: promise?.category?.slug ?? '',
    type: promise?.type ?? '',
    documentId: promise?.document ? String(promise.document.id) : '',
    page: promise?.page ? String(promise.page) : '',
    quote: promise?.quote ?? '',
    reason: '',
  }
}

const orNull = (text: string): string | null => text.trim() || null
const pageNumber = (text: string): number | null => (text.trim() ? Number(text.trim()) : null)

/**
 * The backend wants a reason when a quote or page that is already filled in changes
 * (`PROTECTED_FIELDS` in promise_admin_service.py) – adding a missing one needs none.
 */
export function needsReason(values: PromiseFormValues, original?: PromiseAdminDetail): boolean {
  if (!original) return false
  const quoteChanged = original.quote !== null && orNull(values.quote) !== original.quote
  const pageChanged = original.page !== null && pageNumber(values.page) !== original.page
  return quoteChanged || pageChanged
}

/** Checks before sending; the same rules as the backend, with Slovak messages. */
export function validatePromiseForm(values: PromiseFormValues, original?: PromiseAdminDetail): PromiseFormErrors {
  const errors: PromiseFormErrors = {}
  if (!values.subject) errors.subject = 'Vyber politický subjekt.'
  const title = values.title.trim()
  if (!title) errors.title = 'Napíš názov sľubu.'
  else if (title.length > TITLE_MAX) errors.title = `Názov môže mať najviac ${TITLE_MAX} znakov.`
  if (!values.description.trim()) errors.description = 'Napíš, čo presne strana sľúbila.'
  const page = values.page.trim()
  if (page && !/^[1-9]\d*$/.test(page)) errors.page = 'Strana musí byť celé číslo od 1.'
  if (needsReason(values, original)) {
    const reason = values.reason.trim()
    if (reason.length < REASON_MIN) errors.reason = 'Napíš, prečo meníš citáciu alebo stranu (aspoň 3 znaky).'
    else if (reason.length > REASON_MAX) errors.reason = `Zdôvodnenie môže mať najviac ${REASON_MAX} znakov.`
  }
  return errors
}

export function toCreateInput(values: PromiseFormValues): PromiseCreateInput {
  return {
    subject: values.subject,
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category || null,
    type: values.type || null,
    document_id: values.documentId ? Number(values.documentId) : null,
    quote: orNull(values.quote),
    page: pageNumber(values.page),
  }
}

/** Only what changed (PATCH); empty when nothing did. The reason is added when the backend needs it. */
export function toUpdateInput(values: PromiseFormValues, original: PromiseAdminDetail): PromiseUpdateInput {
  const next = toCreateInput(values)
  const before: PromiseCreateInput = {
    subject: original.subject.slug,
    title: original.title,
    description: original.description,
    category: original.category?.slug ?? null,
    type: original.type,
    document_id: original.document?.id ?? null,
    quote: original.quote,
    page: original.page,
  }
  const changes: PromiseUpdateInput = {}
  for (const key of Object.keys(next) as (keyof PromiseCreateInput)[]) {
    if (next[key] !== before[key]) Object.assign(changes, { [key]: next[key] })
  }
  if (Object.keys(changes).length > 0 && needsReason(values, original)) changes.reason = values.reason.trim()
  return changes
}

// Backend field → form field, for errors of a 422 validation answer.
const apiFields: Record<string, keyof PromiseFormValues> = {
  subject: 'subject',
  title: 'title',
  description: 'description',
  category: 'category',
  type: 'type',
  document_id: 'documentId',
  quote: 'quote',
  page: 'page',
  reason: 'reason',
}

/**
 * Turns a failed save into messages for the form:
 * - FastAPI validation (422 with a list) → "check this value" at each named field,
 * - the backend's own Slovak text (unknown subject, reason needed …) → the message above the form.
 */
export function promiseFormErrorsFromApi(error: unknown): { fields: PromiseFormErrors; message: string } {
  const fields: PromiseFormErrors = {}
  if (!isApiError(error)) return { fields, message: 'Niečo sa pokazilo. Skús to znova.' }
  if (Array.isArray(error.detail)) {
    for (const item of error.detail as { loc?: unknown[] }[]) {
      const name = Array.isArray(item?.loc) ? String(item.loc[item.loc.length - 1]) : ''
      const field = apiFields[name]
      if (field) fields[field] = 'Skontroluj túto hodnotu.'
    }
    return { fields, message: 'Niektoré údaje nie sú platné. Oprav označené polia.' }
  }
  const text = error.detailText
  if (text && error.status >= 400 && error.status < 500) {
    if (/zdôvodnenie/i.test(text)) fields.reason = 'Napíš, prečo meníš citáciu alebo stranu.'
    return { fields, message: text }
  }
  return { fields, message: error.message }
}
