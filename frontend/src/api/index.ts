export { api, checkHealth, createSlubomerApi, type SlubomerApi } from './endpoints'
export { adminApi, createAdminApi, type AdminApi, type TeamMember } from './admin'
export {
  authApi,
  authDetails,
  authErrorMessage,
  createAuthApi,
  isSessionExpired,
  isTotpRequired,
  needsTotpSetup,
  PASSWORD_MIN_LENGTH,
  roleLabels,
  type AuthApi,
  type AuthUser,
  type LoginInput,
  type TotpSetup,
  type UserRole,
} from './auth'
export { buildUrl, createApiClient, createSessionClient, type ApiClient, type ApiClientOptions, type QueryValue, type RequestOptions } from './client'
export { API_BASE_URL, API_PREFIX, DEFAULT_TIMEOUT_MS, resolveApiBaseUrl } from './config'
export { ApiError, errorMessages, httpErrorMessage, isAbortError, isApiError, type ApiErrorKind } from './errors'
export {
  LEGACY_VERDICT_KEYS,
  normalizeVerdictCounts,
  overviewFromApi,
  promiseVerdictKey,
  publicVerdict,
  subjectStatsFromApi,
  toVerdictKey,
} from './verdicts'
export type * from './types'
