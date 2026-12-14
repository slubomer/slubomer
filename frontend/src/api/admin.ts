/**
 * Editorial admin API (`/admin/…` in backend/app/api/routes/admin_*.py).
 *
 * Every call needs the session cookie and the right role (see app/api/deps.py):
 * 401 "Prihlás sa" = no valid session, 403 = this account type may not do it.
 * The section screens add their calls here as they are built.
 */
import type { AuthUser } from './auth'
import { createSessionClient, type ApiClient, type RequestOptions } from './client'

type CallOptions = Pick<RequestOptions, 'signal' | 'timeoutMs'>

/** `UserOut` – the same shape as the logged-in user. */
export type TeamMember = AuthUser

export function createAdminApi(client: ApiClient = createSessionClient()) {
  return {
    /** `GET /admin/users` – all team accounts. Admin only (with 2FA). */
    listUsers: (options?: CallOptions) => client.get<TeamMember[]>('/admin/users', options),
  }
}

export type AdminApi = ReturnType<typeof createAdminApi>

/** Shared instance using `VITE_API_URL`. */
export const adminApi = createAdminApi()
