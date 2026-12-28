import type { GlossaryTermAdmin, GlossaryTermInput } from '../../../api/admin'
import { isApiError } from '../../../api/errors'
import { actionErrorMessage } from '../useAdminAction'
import { parseStems, stemsToText } from './glossaryStems'

/** Limits of `GlossaryTermCreate` in backend/app/schemas/admin.py (and the columns of `glossary_term`). */
export const NAME_MAX = 100
export const SHORT_MAX = 300
export const EXAMPLE_MAX = 300
export const SOURCE_NAME_MAX = 200
export const URL_MAX = 500
/** The backend has no limit for the long explanation; this keeps it a paragraph, not a document. */
export const LONG_MAX = 5000

export type GlossaryFormValues = {
  name: string
  short: string
  long: string
  example: string
  sourceName: string
  wikiUrl: string
  /** One phrase of word starts per line (see glossaryStems.ts). */
  stems: string
}

export type GlossaryFormErrors = Partial<Record<keyof GlossaryFormValues, string>>

export const glossaryFieldOrder: (keyof GlossaryFormValues)[] = ['name', 'short', 'long', 'example', 'sourceName', 'wikiUrl', 'stems']

export function glossaryValuesFrom(term?: GlossaryTermAdmin): GlossaryFormValues {
  return {
    name: term?.name ?? '',
    short: term?.short ?? '',
    long: term?.long ?? '',
    example: term?.example ?? '',
    sourceName: term?.source_name ?? '',
    wikiUrl: term?.wiki_url ?? '',
    stems: term ? stemsToText(term.stems) : '',
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

const tooLong = (value: string, max: number) => value.trim().length > max

/** The backend rules, checked before sending. `term` is the term being edited (its stored stems are kept). */
export function validateGlossaryForm(values: GlossaryFormValues, term?: GlossaryTermAdmin): GlossaryFormErrors {
  const errors: GlossaryFormErrors = {}
  if (!values.name.trim()) errors.name = 'Napíš pojem.'
  else if (tooLong(values.name, NAME_MAX)) errors.name = `Pojem môže mať najviac ${NAME_MAX} znakov.`
  if (!values.short.trim()) errors.short = 'Napíš krátke vysvetlenie.'
  else if (tooLong(values.short, SHORT_MAX)) errors.short = `Krátke vysvetlenie môže mať najviac ${SHORT_MAX} znakov.`
  if (tooLong(values.long, LONG_MAX)) errors.long = `Rozšírené vysvetlenie môže mať najviac ${LONG_MAX} znakov.`
  if (tooLong(values.example, EXAMPLE_MAX)) errors.example = `Príklad môže mať najviac ${EXAMPLE_MAX} znakov.`
  if (tooLong(values.sourceName, SOURCE_NAME_MAX)) errors.sourceName = `Názov zdroja môže mať najviac ${SOURCE_NAME_MAX} znakov.`
  const url = values.wikiUrl.trim()
  if (url && (!isHttpUrl(url) || url.length > URL_MAX)) errors.wikiUrl = 'Zadaj celú webovú adresu, napr. https://sk.wikipedia.org/wiki/…'
  const stems = parseStems(values.stems, term?.stems)
  if ('error' in stems) errors.stems = stems.error
  return errors
}

const optional = (value: string) => value.trim() || null

/** The whole term as the backend takes it (call only after `validateGlossaryForm` found nothing). */
export function toGlossaryInput(values: GlossaryFormValues, term?: GlossaryTermAdmin): GlossaryTermInput {
  const stems = parseStems(values.stems, term?.stems)
  return {
    name: values.name.trim(),
    short: values.short.trim(),
    long: optional(values.long),
    example: optional(values.example),
    source_name: optional(values.sourceName),
    wiki_url: optional(values.wikiUrl),
    stems: 'stems' in stems ? stems.stems : [],
  }
}

/** Only what changed, for `PATCH /admin/glossary/{id}`. */
export function toGlossaryUpdate(values: GlossaryFormValues, term: GlossaryTermAdmin): Partial<GlossaryTermInput> {
  const next = toGlossaryInput(values, term)
  const changes: Partial<GlossaryTermInput> = {}
  for (const key of Object.keys(next) as (keyof GlossaryTermInput)[]) {
    const same = key === 'stems' ? next.stems.join('\n') === term.stems.join('\n') : next[key] === term[key]
    if (!same) Object.assign(changes, { [key]: next[key] })
  }
  return changes
}

const apiFields: Record<string, keyof GlossaryFormValues> = {
  name: 'name',
  short: 'short',
  long: 'long',
  example: 'example',
  source_name: 'sourceName',
  wiki_url: 'wikiUrl',
  stems: 'stems',
}

/** A refused save on the form: pydantic's list marks the fields, a taken name goes to the name field. */
export function glossaryErrorsFromApi(error: unknown): { fields: GlossaryFormErrors; message: string } {
  const fields: GlossaryFormErrors = {}
  if (!isApiError(error)) return { fields, message: actionErrorMessage(error) }
  if (error.kind === 'http' && error.status === 422 && Array.isArray(error.detail)) {
    for (const item of error.detail as { loc?: unknown[] }[]) {
      const field = Array.isArray(item?.loc) ? apiFields[String(item.loc[item.loc.length - 1])] : undefined
      if (field) fields[field] = 'Skontroluj túto hodnotu.'
    }
    return { fields, message: 'Niektoré údaje nie sú platné. Oprav označené polia.' }
  }
  if (error.kind === 'http' && error.status === 409) {
    fields.name = 'Taký pojem už v slovníku je.'
    return { fields, message: 'Pojem sa neuložil. Taký pojem už v slovníku je, uprav radšej ten.' }
  }
  return { fields, message: actionErrorMessage(error) }
}
