/**
 * Filters of the promise list. They live in the URL (`#/sluby?q=…&subject=…&page=2`),
 * so a link, the Back button and a page reload all restore the same list.
 */
import type { PromiseListParams, PromiseType } from '../api/types'
import { isPromiseType } from '../constants/promiseTypes'
import { isVerdictKey, type VerdictKey } from '../constants/verdicts'

export type PromiseFilters = {
  q: string
  /** Subject slug. */
  subject: string | null
  /** Category slug. */
  category: string | null
  verdict: VerdictKey | null
  type: PromiseType | null
  /** 1-based. */
  page: number
}

export type PromiseFilterKey = 'subject' | 'category' | 'verdict' | 'type'

export const promiseFilterKeys: readonly PromiseFilterKey[] = ['subject', 'category', 'verdict', 'type']

export const emptyPromiseFilters: PromiseFilters = { q: '', subject: null, category: null, verdict: null, type: null, page: 1 }

/** Reads filters from URL query parameters; unknown or invalid values are ignored. */
export function parsePromiseFilters(params: URLSearchParams): PromiseFilters {
  const text = (name: string) => params.get(name)?.trim() || null
  const verdict = text('verdict')
  const type = text('type')
  const page = Number.parseInt(params.get('page') ?? '', 10)
  return {
    q: text('q') ?? '',
    subject: text('subject'),
    category: text('category'),
    verdict: isVerdictKey(verdict) ? verdict : null,
    type: isPromiseType(type) ? type : null,
    page: Number.isFinite(page) && page > 1 ? page : 1,
  }
}

/** URL query parameters for filters, in a stable order; defaults (empty, page 1) are left out. */
export function promiseFiltersToParams(filters: Partial<PromiseFilters>): URLSearchParams {
  const params = new URLSearchParams()
  const q = filters.q?.trim()
  if (q) params.set('q', q)
  for (const key of promiseFilterKeys) {
    const value = filters[key]
    if (value) params.set(key, value)
  }
  if (filters.page && filters.page > 1) params.set('page', String(filters.page))
  return params
}

/** True when the search or any filter narrows the list. */
export function hasActivePromiseFilters(filters: PromiseFilters): boolean {
  return Boolean(filters.q) || promiseFilterKeys.some(key => filters[key] !== null)
}

/** Query for `GET /promises`. */
export function toPromiseListParams(filters: PromiseFilters, pageSize: number): PromiseListParams {
  return {
    q: filters.q || undefined,
    subject: filters.subject ?? undefined,
    category: filters.category ?? undefined,
    verdict: filters.verdict ?? undefined,
    type: filters.type ?? undefined,
    page: filters.page,
    page_size: pageSize,
  }
}
