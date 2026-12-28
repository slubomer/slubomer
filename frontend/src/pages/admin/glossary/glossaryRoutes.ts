import type { GlossaryTermAdmin } from '../../../api/admin'
import { cleanSearchQuery, matchesAllWords } from '../../../lib/search'
import { adminHref, hashPath, hashQuery } from '../../../nav'
import { stemsToText } from './glossaryStems'

/*
 * Addresses inside Slovník pojmov (`#/admin/slovnik/…`):
 *   #/admin/slovnik?q=rozpočet&priklad=nie   the terms by letter, searched and filtered in the browser
 *   #/admin/slovnik/novy         the form for a new term
 *   #/admin/slovnik/12           one term: its form and its deletion
 * The backend sends the whole glossary at once (a few hundred terms), so it has no search
 * and the list shows every term on one page, with an A–Z index instead of pages.
 */
export type AdminGlossaryRoute = { view: 'list' } | { view: 'new' } | { view: 'edit'; id: number } | { view: 'unknown' }

export function adminGlossaryRoute(hash: string): AdminGlossaryRoute {
  const [, , , segment, ...rest] = hashPath(hash).split('/')
  if (!segment) return { view: 'list' }
  if (rest.length > 0) return { view: 'unknown' }
  if (segment === 'novy') return { view: 'new' }
  return /^[1-9]\d*$/.test(segment) ? { view: 'edit', id: Number(segment) } : { view: 'unknown' }
}

const base = adminHref('glossary')
export const newGlossaryTermHref = `${base}/novy`

export function glossaryTermHref(id: number): string {
  return `${base}/${id}`
}

/** Whether a term has a field filled in: any (no filter), filled ("ano") or missing ("nie"). */
export type FilledFilter = '' | 'ano' | 'nie'

/** The optional parts of a term the list can filter on, with their address parameter. */
export const glossaryFillFields = [
  { key: 'long', param: 'rozsirene', label: 'Rozšírené vysvetlenie', has: (term: GlossaryTermAdmin) => !!term.long?.trim() },
  { key: 'example', param: 'priklad', label: 'Príklad', has: (term: GlossaryTermAdmin) => !!term.example?.trim() },
  { key: 'link', param: 'odkaz', label: 'Odkaz na zdroj', has: (term: GlossaryTermAdmin) => !!term.wiki_url?.trim() },
  { key: 'stems', param: 'rozpoznavanie', label: 'Slovné základy', has: (term: GlossaryTermAdmin) => term.stems.length > 0 },
] as const

export type GlossaryFillKey = (typeof glossaryFillFields)[number]['key']

export type AdminGlossaryFilters = { q: string } & Record<GlossaryFillKey, FilledFilter>

export const emptyAdminGlossaryFilters: AdminGlossaryFilters = { q: '', long: '', example: '', link: '', stems: '' }

const filled = (value: string | null): FilledFilter => (value === 'ano' || value === 'nie' ? value : '')

export function parseAdminGlossaryFilters(hash: string): AdminGlossaryFilters {
  const query = hashQuery(hash)
  const filters: AdminGlossaryFilters = { ...emptyAdminGlossaryFilters, q: cleanSearchQuery(query.get('q')) }
  for (const field of glossaryFillFields) filters[field.key] = filled(query.get(field.param))
  return filters
}

export function adminGlossaryHref(filters: Partial<AdminGlossaryFilters> = {}): string {
  const params = new URLSearchParams()
  const q = cleanSearchQuery(filters.q)
  if (q) params.set('q', q)
  for (const field of glossaryFillFields) {
    const value = filled(filters[field.key] ?? null)
    if (value) params.set(field.param, value)
  }
  const search = params.toString()
  return search ? `${base}?${search}` : base
}

export function hasActiveGlossaryFillFilters(filters: AdminGlossaryFilters): boolean {
  return glossaryFillFields.some(field => filters[field.key] !== '')
}

/** The terms whose filled-in parts match every chosen filter. */
export function filterGlossaryByFill(terms: readonly GlossaryTermAdmin[], filters: AdminGlossaryFilters): GlossaryTermAdmin[] {
  return terms.filter(term => glossaryFillFields.every(field => filters[field.key] === '' || field.has(term) === (filters[field.key] === 'ano')))
}

/** Everything an editor sees about a term, so the search finds it by any of it. */
export function glossarySearchText(term: GlossaryTermAdmin): string {
  return [term.name, term.slug, term.short, term.long, term.example, term.source_name, term.wiki_url, stemsToText(term.stems)].filter(Boolean).join(' \n ')
}

/** The terms matching every word of the search (the list sorts them by letter). */
export function searchGlossary(terms: readonly GlossaryTermAdmin[], q: string): GlossaryTermAdmin[] {
  return q ? terms.filter(term => matchesAllWords(glossarySearchText(term), q)) : [...terms]
}

// The last list address (with its search), so "Späť na slovník" returns to the same list,
// and the last term opened from it, so the list scrolls back to that term.
let lastListHref: string | null = null
let lastOpenedTerm: number | null = null

export function rememberAdminGlossaryList(hash: string): void {
  if (adminGlossaryRoute(hash).view === 'list') lastListHref = hash
}

export function adminGlossaryListLocation(): string {
  return lastListHref ?? base
}

export function rememberOpenedTerm(id: number | null): void {
  lastOpenedTerm = id
}

/** The term to scroll back to, once: reading it forgets it. */
export function takeOpenedTerm(): number | null {
  const id = lastOpenedTerm
  lastOpenedTerm = null
  return id
}
