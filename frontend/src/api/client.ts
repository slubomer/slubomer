/**
 * Central HTTP client for the backend. All requests go through `request()`:
 * one place for the base URL, timeout, cancellation, JSON parsing and errors.
 */
import { API_BASE_URL, DEFAULT_TIMEOUT_MS } from './config'
import { ApiError, errorMessages, httpErrorMessage } from './errors'

export type QueryValue = string | number | boolean | null | undefined

export type RequestOptions = {
  /** Query parameters; `undefined`, `null` and `''` are left out. */
  query?: Record<string, QueryValue>
  /** Cancels the request, e.g. from a React effect cleanup. */
  signal?: AbortSignal
  /** Overrides the client timeout for this request. */
  timeoutMs?: number
}

export type ApiClientOptions = {
  /** e.g. `/api/v1` or `https://api.example.sk/api/v1`. */
  baseUrl?: string
  timeoutMs?: number
  /** Injected in tests; defaults to the global fetch. */
  fetch?: typeof fetch
  /**
   * `'omit'` (default) for the public API. `'include'` sends the httpOnly session cookie –
   * only the auth/admin client uses it (the cookie is never readable from JavaScript).
   */
  credentials?: RequestCredentials
}

export type ApiClient = {
  readonly baseUrl: string
  get<T>(path: string, options?: RequestOptions): Promise<T>
  /** POST with an optional JSON body. */
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>
  /** PATCH with a JSON body: only the sent fields change. */
  patch<T>(path: string, body: unknown, options?: RequestOptions): Promise<T>
  /** DELETE without a body. */
  delete<T>(path: string, options?: RequestOptions): Promise<T>
}

export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): string {
  const base = baseUrl.replace(/\/+$/, '')
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === '') continue
    params.append(key, String(value))
  }
  const search = params.toString()
  return `${base}${cleanPath}${search ? `?${search}` : ''}`
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return undefined
  return JSON.parse(text)
}

export function createApiClient({
  baseUrl = API_BASE_URL,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetch: fetchImpl,
  credentials = 'omit',
}: ApiClientOptions = {}): ApiClient {
  async function request<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, options: RequestOptions = {}, body?: unknown): Promise<T> {
    const url = buildUrl(baseUrl, path, options.query)
    const doFetch = fetchImpl ?? globalThis.fetch
    if (options.signal?.aborted) throw new ApiError(errorMessages.aborted, { kind: 'aborted', url, cause: options.signal.reason })

    // One controller for both the timeout and the caller's signal.
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, options.timeoutMs ?? timeoutMs)
    const onCallerAbort = () => controller.abort()
    options.signal?.addEventListener('abort', onCallerAbort, { once: true })

    let response: Response
    try {
      response = await doFetch(url, {
        method,
        headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials,
        signal: controller.signal,
      })
    } catch (cause) {
      if (timedOut) throw new ApiError(errorMessages.timeout, { kind: 'timeout', url, cause })
      if (controller.signal.aborted) throw new ApiError(errorMessages.aborted, { kind: 'aborted', url, cause })
      throw new ApiError(errorMessages.network, { kind: 'network', url, cause })
    } finally {
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', onCallerAbort)
    }

    if (!response.ok) {
      let detail: unknown
      try {
        const body = await readBody(response)
        detail = body && typeof body === 'object' && 'detail' in body ? (body as { detail: unknown }).detail : body
      } catch {
        // Error page that is not JSON (e.g. a proxy's HTML) – the status is enough.
      }
      throw new ApiError(httpErrorMessage(response.status, detail), { kind: 'http', status: response.status, detail, url })
    }

    try {
      return (await readBody(response)) as T
    } catch (cause) {
      throw new ApiError(errorMessages.parse, { kind: 'parse', status: response.status, url, cause })
    }
  }

  return {
    baseUrl,
    get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, options, body),
    patch: <T>(path: string, body: unknown, options?: RequestOptions) => request<T>('PATCH', path, options, body),
    delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
  }
}

/**
 * Client for requests of a logged-in team member (login, account, `/admin/…`): sends the
 * httpOnly session cookie. A missing or expired session answers 401, a role that may not
 * do it 403 – the admin area handles both (see `useAdminResource`).
 */
export function createSessionClient(options: Omit<ApiClientOptions, 'credentials'> = {}): ApiClient {
  return createApiClient({ ...options, credentials: 'include' })
}
