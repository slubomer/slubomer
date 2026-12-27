import type { AdminApi, AdminPromiseQuery, PromiseAdminItem, PromiseState } from '../../../api/admin'
import type { Page } from '../../../api/types'
import { adminHref, hashPath, hashQuery } from '../../../nav'

/*
 * Addresses inside Sľuby (`#/admin/sluby/…`):
 *   #/admin/sluby?q=dane&stav=navrh&strana=2   the list (filters, page and page size in the URL)
 *   #/admin/sluby/novy                         the form for a new promise
 *   #/admin/sluby/12                           the internal detail
 *   #/admin/sluby/12/upravit                   the edit form
 */
export type AdminPromisesRoute =
    | { view: 'list' }
    | { view: 'new' }
    | { view: 'import' }
    | { view: 'detail'; id: number }
    | { view: 'edit'; id: number }
    | { view: 'unknown' }

export function adminPromisesRoute(hash: string): AdminPromisesRoute {
  const [, , , segment, sub, ...rest] = hashPath(hash).split('/')

  if (!segment) return { view: 'list' }
  if (segment === 'novy' && !sub) return { view: 'new' }
  if (segment === 'import' && !sub && rest.length === 0) {
    return { view: 'import' }
  }
  if (!/^[1-9]\d*$/.test(segment) || rest.length > 0) {
    return { view: 'unknown' }
  }
  const id = Number(segment)
  if (!sub) return { view: 'detail', id }
  return sub === 'upravit'
      ? { view: 'edit', id }
      : { view: 'unknown' }
}

const base = adminHref('promises')

export const newPromiseHref = `${base}/novy`

export const importPromisesHref = `${base}/import`

export function adminPromiseHref(id: number): string {
  return `${base}/${id}`
}

export function editPromiseHref(id: number): string {
  return `${base}/${id}/upravit`
}

// --- List filters ---------------------------------------------------------------

/** Rows per page; `all` shows the whole (filtered) list on one page. */
export type AdminPageSize = 10 | 20 | 50 | 'all'

export const ADMIN_PAGE_SIZES: readonly AdminPageSize[] = [10, 20, 50, 'all']
export const DEFAULT_ADMIN_PAGE_SIZE: AdminPageSize = 20

export const adminPageSizeOptions = ADMIN_PAGE_SIZES.map(size => ({ value: size, label: size === 'all' ? 'Všetky' : String(size) }))

export type AdminPromiseFilters = {
  q: string
  subject: string
  category: string
  state: PromiseState | ''
  withoutCategory: boolean
  page: number
  /** Not a filter: "Zrušiť filtre" keeps it. */
  size: AdminPageSize
}

export const emptyAdminPromiseFilters: AdminPromiseFilters = {
  q: '',
  subject: '',
  category: '',
  state: '',
  withoutCategory: false,
  page: 1,
  size: DEFAULT_ADMIN_PAGE_SIZE,
}

/** The largest `page_size` the backend accepts (admin_promises.py). "Všetky" loads in pages of this size. */
export const MAX_API_PAGE_SIZE = 200

const sizeParam = (size: AdminPageSize) => (size === 'all' ? 'vsetky' : String(size))

const states: readonly PromiseState[] = ['navrh', 'schvaleny', 'zamietnuty']

/** Filters from the list URL (Slovak parameter names, unknown values ignored). */
export function parseAdminPromiseFilters(hash: string): AdminPromiseFilters {
  const params = hashQuery(hash)
  const state = params.get('stav') ?? ''
  const page = Number(params.get('strana'))
  const size = ADMIN_PAGE_SIZES.find(option => sizeParam(option) === params.get('na_stranke')) ?? DEFAULT_ADMIN_PAGE_SIZE
  return {
    q: (params.get('q') ?? '').trim(),
    subject: params.get('subjekt') ?? '',
    category: params.get('kategoria') ?? '',
    state: (states as readonly string[]).includes(state) ? (state as PromiseState) : '',
    withoutCategory: params.get('bez_kategorie') === '1',
    // Everything is on one page, so there is no page number.
    page: size !== 'all' && Number.isInteger(page) && page > 1 ? page : 1,
    size,
  }
}

/** Link to the list with these filters; default values are left out of the URL. */
export function adminPromisesHref(filters: Partial<AdminPromiseFilters> = {}): string {
  const { q, subject, category, state, withoutCategory, page, size } = { ...emptyAdminPromiseFilters, ...filters }
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (subject) params.set('subjekt', subject)
  if (withoutCategory) params.set('bez_kategorie', '1')
  else if (category) params.set('kategoria', category)
  if (state) params.set('stav', state)
  if (size !== DEFAULT_ADMIN_PAGE_SIZE) params.set('na_stranke', sizeParam(size))
  if (page > 1 && size !== 'all') params.set('strana', String(page))
  const search = params.toString()
  return search ? `${base}?${search}` : base
}

/**
 * The query for `GET /admin/promises`. "Bez kategórie" and a chosen category exclude each other.
 * For "Všetky" it asks for the first page of the largest size (see `loadAdminPromises`).
 */
export function toAdminPromiseQuery(filters: AdminPromiseFilters): AdminPromiseQuery {
  return {
    q: filters.q || undefined,
    subject: filters.subject || undefined,
    category: filters.withoutCategory ? undefined : filters.category || undefined,
    without_category: filters.withoutCategory || undefined,
    state: filters.state || undefined,
    page: filters.size === 'all' ? 1 : filters.page,
    page_size: filters.size === 'all' ? MAX_API_PAGE_SIZE : filters.size,
  }
}

/**
 * One page of the list, or with "Všetky" the whole filtered list: the backend gives at most
 * 200 rows per request, so further pages are loaded until everything is there.
 */
export async function loadAdminPromises(api: AdminApi, filters: AdminPromiseFilters, signal: AbortSignal): Promise<Page<PromiseAdminItem>> {
  const query = toAdminPromiseQuery(filters)
  const first = await api.listPromises(query, { signal })
  return filters.size === 'all' ? loadRemainingPages(first, page => api.listPromises({ ...query, page }, { signal })) : first
}

/** The whole list on one page: after `first`, loads page 2, 3 … until every row is there. */
export async function loadRemainingPages<T>(first: Page<T>, loadPage: (page: number) => Promise<Page<T>>): Promise<Page<T>> {
  const items = [...first.items]
  for (let page = 2; items.length < first.total; page++) {
    const next = await loadPage(page)
    if (next.items.length === 0) break // the list got shorter meanwhile
    items.push(...next.items)
  }
  return { items, total: first.total, page: 1, page_size: items.length }
}

export function hasActiveAdminPromiseFilters(filters: AdminPromiseFilters): boolean {
  return Boolean(filters.q || filters.subject || filters.category || filters.state || filters.withoutCategory)
}

// The last list address (with its filters), so "Späť na zoznam" returns to the same list.
let lastListHref: string | null = null

export function rememberAdminPromisesList(hash: string): void {
  if (adminPromisesRoute(hash).view === 'list') lastListHref = hash
}

export function adminPromisesListLocation(): string {
  return lastListHref ?? base
}
