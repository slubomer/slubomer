import type { AdminApi, AdminVerdictQuery, CurrentVerdictState, VerdictQueueItem, VerdictQueueSort } from '../../../api/admin'
import type { ApiVerdictValue, Page } from '../../../api/types'
import { adminHref, hashPath, hashQuery } from '../../../nav'
import { cleanSearchQuery, matchesVerdictSearch } from './verdictSearch'
import { ADMIN_PAGE_SIZES, DEFAULT_ADMIN_PAGE_SIZE, loadRemainingPages, MAX_API_PAGE_SIZE, type AdminPageSize } from '../promises/promiseRoutes'

/*
 * Addresses inside Na overenie (`#/admin/overovanie/…`):
 *   #/admin/overovanie?subjekt=ps&vysledok=splnene    the list of current verdicts (filters in the URL)
 *   #/admin/overovanie/12                             the promise 12 with its verdicts, to verify one
 */
export type AdminVerdictsRoute = { view: 'list' } | { view: 'detail'; promiseId: number } | { view: 'unknown' }

export function adminVerdictsRoute(hash: string): AdminVerdictsRoute {
  const [, , , segment, ...rest] = hashPath(hash).split('/')
  if (!segment) return { view: 'list' }
  if (!/^[1-9]\d*$/.test(segment) || rest.length > 0) return { view: 'unknown' }
  return { view: 'detail', promiseId: Number(segment) }
}

const base = adminHref('verdicts')

export function adminVerdictHref(promiseId: number): string {
  return `${base}/${promiseId}`
}

// --- List filters ---------------------------------------------------------------

/** Verification filter: by default only what no political scientist has verified yet. */
export type VerifiedFilter = 'nie' | 'ano' | 'vsetky'

export type AdminVerdictFilters = {
  /** Words to find in any column (see verdictSearch.ts). */
  q: string
  verified: VerifiedFilter
  value: ApiVerdictValue | ''
  state: CurrentVerdictState | ''
  subject: string
  sort: VerdictQueueSort
  page: number
  /** Not a filter: "Zrušiť filtre" keeps it. */
  size: AdminPageSize
}

export const emptyAdminVerdictFilters: AdminVerdictFilters = {
  q: '',
  verified: 'nie',
  value: '',
  state: '',
  subject: '',
  sort: 'oldest',
  page: 1,
  size: DEFAULT_ADMIN_PAGE_SIZE,
}

/** The values the backend may return for a current verdict (`VerdictValue`), the AI-only one included. */
export const queueVerdictValues: readonly ApiVerdictValue[] = ['splnene', 'ciastocne', 'porusene', 'nesplnene', 'nedostatok_informacii']
const verifiedOptions: readonly VerifiedFilter[] = ['nie', 'ano', 'vsetky']
const states: readonly CurrentVerdictState[] = ['navrh', 'publikovany']
const sortParams: Record<VerdictQueueSort, string> = { oldest: 'najstarsie', confidence: 'istota' }

const sizeParam = (size: AdminPageSize) => (size === 'all' ? 'vsetky' : String(size))
const pick = <T extends string>(options: readonly T[], value: string | null): T | '' => (options as readonly string[]).includes(value ?? '') ? (value as T) : ''

/** Filters from the list URL (Slovak parameter names, unknown values ignored). */
export function parseAdminVerdictFilters(hash: string): AdminVerdictFilters {
  const params = hashQuery(hash)
  const page = Number(params.get('strana'))
  const size = ADMIN_PAGE_SIZES.find(option => sizeParam(option) === params.get('na_stranke')) ?? DEFAULT_ADMIN_PAGE_SIZE
  const sort = (Object.keys(sortParams) as VerdictQueueSort[]).find(key => sortParams[key] === params.get('zoradenie')) ?? 'oldest'
  return {
    q: cleanSearchQuery(params.get('q') ?? ''),
    verified: pick(verifiedOptions, params.get('overenie')) || 'nie',
    value: pick(queueVerdictValues, params.get('vysledok')),
    state: pick(states, params.get('stav')),
    subject: params.get('subjekt') ?? '',
    sort,
    page: size !== 'all' && Number.isInteger(page) && page > 1 ? page : 1,
    size,
  }
}

/** Link to the list with these filters; default values are left out of the URL. */
export function adminVerdictsHref(filters: Partial<AdminVerdictFilters> = {}): string {
  const { q, verified, value, state, subject, sort, page, size } = { ...emptyAdminVerdictFilters, ...filters }
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (verified !== 'nie') params.set('overenie', verified)
  if (subject) params.set('subjekt', subject)
  if (value) params.set('vysledok', value)
  if (state) params.set('stav', state)
  if (sort !== 'oldest') params.set('zoradenie', sortParams[sort])
  if (size !== DEFAULT_ADMIN_PAGE_SIZE) params.set('na_stranke', sizeParam(size))
  if (page > 1 && size !== 'all') params.set('strana', String(page))
  const search = params.toString()
  return search ? `${base}?${search}` : base
}

/**
 * The query for `GET /admin/verdicts` (the text search is not part of it, see `loadAdminVerdicts`).
 * "Všetky" and a text search ask for the first page of the largest size.
 */
export function toAdminVerdictQuery(filters: AdminVerdictFilters): AdminVerdictQuery {
  const everything = filters.size === 'all' || filters.q !== ''
  return {
    verified: filters.verified === 'vsetky' ? undefined : filters.verified === 'ano',
    value: filters.value || undefined,
    state: filters.state || undefined,
    subject: filters.subject || undefined,
    sort: filters.sort,
    page: everything ? 1 : filters.page,
    page_size: filters.size === 'all' || everything ? MAX_API_PAGE_SIZE : filters.size,
  }
}

/**
 * One page of the list, or with "Všetky" the whole filtered list (the backend gives at most 200 rows
 * per request). A text search loads every row that passes the other filters, keeps the matching
 * ones and cuts the page out of them here.
 */
export async function loadAdminVerdicts(api: AdminApi, filters: AdminVerdictFilters, signal: AbortSignal): Promise<Page<VerdictQueueItem>> {
  const query = toAdminVerdictQuery(filters)
  const first = await api.listVerdicts(query, { signal })
  if (!filters.q) return filters.size === 'all' ? loadRemainingPages(first, page => api.listVerdicts({ ...query, page }, { signal })) : first

  const all = await loadRemainingPages(first, page => api.listVerdicts({ ...query, page }, { signal }))
  const found = all.items.filter(item => matchesVerdictSearch(item, filters.q))
  if (filters.size === 'all') return { items: found, total: found.length, page: 1, page_size: found.length }
  const start = (filters.page - 1) * filters.size
  return { items: found.slice(start, start + filters.size), total: found.length, page: filters.page, page_size: filters.size }
}

/** Filters that narrow the list beyond the default "not verified yet" (the sort order is not a filter). */
export function hasActiveAdminVerdictFilters(filters: AdminVerdictFilters): boolean {
  return Boolean(filters.q || filters.verified !== 'nie' || filters.value || filters.state || filters.subject)
}

// The last list address (with its filters), so "Späť" and a finished verification return to the same list.
let lastListHref: string | null = null

export function rememberAdminVerdictsList(hash: string): void {
  if (adminVerdictsRoute(hash).view === 'list') lastListHref = hash
}

export function adminVerdictsListLocation(): string {
  return lastListHref ?? base
}
