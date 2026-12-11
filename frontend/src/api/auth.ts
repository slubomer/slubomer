/**
 * Login and the user's own account – `backend/app/api/routes/auth.py`.
 *
 * The session lives only in the backend's httpOnly cookie (`slubomer_session`): the browser
 * sends it, JavaScript can't read it, and nothing about the login is kept in localStorage.
 * After a reload `me()` tells whether the cookie is still valid.
 */
import { createApiClient, type ApiClient, type RequestOptions } from './client'
import { isApiError } from './errors'

/** Backend `UserRole`. In practice: `admin` and `overovatel` (the political scientist). */
export type UserRole = 'redaktor' | 'overovatel' | 'admin'

/** `UserOut` from backend/app/schemas/user.py. */
export type AuthUser = {
  id: number
  email: string
  name: string
  role: UserRole
  is_active: boolean
  totp_enabled: boolean
  last_login_at: string | null
}

export type LoginInput = { email: string; password: string; totpCode?: string }

/** `TotpSetupOut`: the secret for the authenticator app and its `otpauth://` URI (shown as a QR code). */
export type TotpSetup = { secret: string; otpauth_uri: string }

type CallOptions = Pick<RequestOptions, 'signal' | 'timeoutMs'>

export function createAuthApi(client: ApiClient = createApiClient({ credentials: 'include' })) {
  return {
    /** `POST /auth/login` – sets the session cookie. Needs `totpCode` once 2FA is on. */
    login: ({ email, password, totpCode }: LoginInput) =>
      client.post<AuthUser>('/auth/login', { email, password, totp_code: totpCode || null }),

    /** `POST /auth/logout` – ends the session and deletes the cookie. */
    logout: () => client.post<void>('/auth/logout'),

    /** `GET /auth/me` – the logged-in user; 401 when there is no valid session. */
    me: (options?: CallOptions) => client.get<AuthUser>('/auth/me', options),

    /** `POST /auth/2fa/setup` – step 1: a new secret (2FA is on only after `confirmTotp`). */
    startTotpSetup: () => client.post<TotpSetup>('/auth/2fa/setup'),

    /** `POST /auth/2fa/confirm` – step 2: the first code from the app turns 2FA on. */
    confirmTotp: (code: string) => client.post<void>('/auth/2fa/confirm', { code }),

    /** `POST /auth/password` – logs out other sessions; this one gets a new cookie. */
    changePassword: (currentPassword: string, newPassword: string) =>
      client.post<AuthUser>('/auth/password', { current_password: currentPassword, new_password: newPassword }),
  }
}

export type AuthApi = ReturnType<typeof createAuthApi>

/** Shared instance using `VITE_API_URL`. */
export const authApi = createAuthApi()

/** Same rule as the backend (`Password` in schemas/user.py): long beats complex. */
export const PASSWORD_MIN_LENGTH = 12

/*
 * The backend has no error codes, only Slovak `detail` texts (app/services/auth_service.py,
 * app/api/deps.py). These are the ones the UI must tell apart; keep them in sync.
 */
export const authDetails = {
  /** 401 from /auth/login: the password was right, now the 2FA code is needed. */
  totpRequired: 'Zadaj kód z aplikácie na 2FA',
  /** 401 from /auth/login, 400 from /auth/2fa/confirm. */
  invalidTotp: 'Nesprávny 2FA kód',
  /** 401 from any endpoint that needs a session: missing, expired or logged out elsewhere. */
  loginRequired: 'Prihlás sa',
} as const

/** The password was correct and the backend now asks for the 2FA code. */
export function isTotpRequired(error: unknown): boolean {
  return isApiError(error) && error.isUnauthorized && error.detailText === authDetails.totpRequired
}

/** The session is missing or expired (not a wrong password or 2FA code). */
export function isSessionExpired(error: unknown): boolean {
  return isApiError(error) && error.isUnauthorized && error.detailText === authDetails.loginRequired
}

/**
 * Message for a form: the backend's own Slovak text for 4xx answers
 * (e.g. "Nesprávny e-mail alebo heslo"), otherwise the client's generic message.
 */
export function authErrorMessage(error: unknown): string {
  if (!isApiError(error)) return 'Niečo sa pokazilo. Skús to znova.'
  if (error.kind === 'http' && error.status >= 400 && error.status < 500 && error.status !== 422 && error.detailText) return error.detailText
  return error.message
}

/**
 * The team has two kinds of accounts: the admin and the political scientist (`overovatel`).
 * `redaktor` still exists in the backend enum, so it keeps a label in case such an account appears.
 */
export const roleLabels: Record<UserRole, string> = {
  admin: 'Administrátor',
  overovatel: 'Politológ',
  redaktor: 'Redaktor',
}

/** Admins must have 2FA on – the backend refuses their admin requests until then (deps.py). */
export function needsTotpSetup(user: AuthUser): boolean {
  return user.role === 'admin' && !user.totp_enabled
}
