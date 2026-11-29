/**
 * Typed functions for the public endpoints under `/api/v1`
 * (backend/app/api/routes: promises, catalog, stats, glossary).
 */
import { createApiClient, type ApiClient, type RequestOptions } from './client'
import type {
  CategoryWithCount,
  GlossaryTermOut,
  HealthStatus,
  OverviewStats,
  Page,
  PromiseDetail,
  PromiseListItem,
  PromiseListParams,
  SubjectStatsOut,
  SubjectWithCount,
} from './types'

type CallOptions = Pick<RequestOptions, 'signal' | 'timeoutMs'>

export function createSlubomerApi(client: ApiClient = createApiClient()) {
  return {
    client,

    /** `GET /promises` – approved promises with their published verdict. */
    listPromises: (params: PromiseListParams = {}, options?: CallOptions) =>
      client.get<Page<PromiseListItem>>('/promises', { ...options, query: params }),

    /** `GET /promises/{slug}` – detail with evidence and verdict history. 404 → ApiError.isNotFound. */
    getPromise: (slug: string, options?: CallOptions) =>
      client.get<PromiseDetail>(`/promises/${encodeURIComponent(slug)}`, options),

    /** `GET /subjects` – political subjects with promise counts (filters). */
    listSubjects: (options?: CallOptions) => client.get<SubjectWithCount[]>('/subjects', options),

    /** `GET /categories` – categories with promise counts (filters). */
    listCategories: (options?: CallOptions) => client.get<CategoryWithCount[]>('/categories', options),

    /** `GET /stats/overview` – totals per verdict. */
    getOverviewStats: (options?: CallOptions) => client.get<OverviewStats>('/stats/overview', options),

    /** `GET /stats/subjects` – totals per verdict and subject ("Kto plní sľuby?"). */
    getSubjectStats: (options?: CallOptions) => client.get<SubjectStatsOut[]>('/stats/subjects', options),

    /** `GET /glossary` – all terms in Slovak alphabetical order. */
    listGlossaryTerms: (options?: CallOptions) => client.get<GlossaryTermOut[]>('/glossary', options),

    /** `GET /glossary/{slug}` – one term. 404 → ApiError.isNotFound. */
    getGlossaryTerm: (slug: string, options?: CallOptions) =>
      client.get<GlossaryTermOut>(`/glossary/${encodeURIComponent(slug)}`, options),
  }
}

export type SlubomerApi = ReturnType<typeof createSlubomerApi>

/** Shared instance using `VITE_API_URL`. */
export const api = createSlubomerApi()

/** `GET /health` – outside `/api/v1`; `origin` is the backend origin ('' = same origin). */
export function checkHealth(origin = '', options?: CallOptions & { fetch?: typeof fetch }) {
  return createApiClient({ baseUrl: origin, fetch: options?.fetch }).get<HealthStatus>('/health', options)
}
