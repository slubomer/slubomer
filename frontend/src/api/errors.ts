/**
 * Errors of the API client. Every failure – network, timeout, HTTP status or an
 * unreadable body – becomes an ApiError with a Slovak message ready for the UI
 * (e.g. `<ErrorState message={error.message} />`).
 */

export type ApiErrorKind =
  /** The request never reached the server (offline, DNS, CORS, server down). */
  | 'network'
  /** The server did not answer within the timeout. */
  | 'timeout'
  /** The caller cancelled the request (AbortSignal) – usually ignore it. */
  | 'aborted'
  /** The server answered with a non-2xx status. */
  | 'http'
  /** The server answered 2xx but the body is not valid JSON. */
  | 'parse'

export type ApiErrorOptions = {
  kind: ApiErrorKind
  status?: number
  /** Raw `detail` from a FastAPI error body (string or validation error list). */
  detail?: unknown
  url?: string
  cause?: unknown
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  /** HTTP status; 0 when there was no response. */
  readonly status: number
  readonly detail: unknown
  readonly url?: string

  constructor(message: string, { kind, status = 0, detail, url, cause }: ApiErrorOptions) {
    super(message, { cause })
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.detail = detail
    this.url = url
  }

  get isNotFound(): boolean {
    return this.kind === 'http' && this.status === 404
  }

  /** 401: not logged in, the session expired, or wrong login details. */
  get isUnauthorized(): boolean {
    return this.kind === 'http' && this.status === 401
  }

  /** The backend's own `detail` text when it is a plain string (its service errors are Slovak). */
  get detailText(): string | undefined {
    return typeof this.detail === 'string' && this.detail.trim() ? this.detail : undefined
  }

  /** Worth showing "Skúsiť znova": network problems, timeouts and server errors. */
  get isRetryable(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || (this.kind === 'http' && this.status >= 500)
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/** True for requests cancelled by the caller, e.g. when a component unmounts. */
export function isAbortError(error: unknown): boolean {
  return isApiError(error) && error.kind === 'aborted'
}

export const errorMessages = {
  network: 'Nepodarilo sa spojiť so serverom. Skontroluj pripojenie a skús to znova.',
  timeout: 'Server neodpovedá. Skús to o chvíľu znova.',
  aborted: 'Požiadavka bola zrušená.',
  parse: 'Server vrátil neočakávanú odpoveď.',
  notFound: 'Požadované údaje sa nenašli.',
  badRequest: 'Požiadavka nie je platná.',
  unauthorized: 'Prihlás sa, prosím.',
  forbidden: 'Na túto akciu nemáš oprávnenie.',
  tooManyRequests: 'Príliš veľa pokusov. Skús to o chvíľu znova.',
  server: 'Na serveri nastala chyba. Skús to o chvíľu znova.',
  unavailable: 'Služba je dočasne nedostupná. Skús to o chvíľu znova.',
  other: 'Požiadavku sa nepodarilo spracovať.',
} as const

/** Slovak message for an HTTP error; prefers the backend's own Slovak `detail` text for 404. */
export function httpErrorMessage(status: number, detail: unknown): string {
  if (status === 404) return typeof detail === 'string' && detail.trim() ? detail : errorMessages.notFound
  if (status === 400 || status === 422) return errorMessages.badRequest
  if (status === 401) return errorMessages.unauthorized
  if (status === 403) return errorMessages.forbidden
  if (status === 429) return errorMessages.tooManyRequests
  if (status === 502 || status === 503 || status === 504) return errorMessages.unavailable
  if (status >= 500) return errorMessages.server
  return errorMessages.other
}
