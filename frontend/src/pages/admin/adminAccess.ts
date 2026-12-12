import { needsTotpSetup, type AuthUser, type UserRole } from '../../api/auth'
import type { AuthState } from '../../auth/AuthProvider'
import { adminHref, adminReturnTo, type AdminView } from '../../nav'

/**
 * Same rule as the backend (`require_role` in app/api/deps.py): the listed roles may enter,
 * the admin always may (the backend also insists on 2FA – see `needsTotpSetup`).
 */
export function canAccess(user: AuthUser, roles: readonly UserRole[] | 'all'): boolean {
  return roles === 'all' || user.role === 'admin' || roles.includes(user.role)
}

/** The editorial team (`EditorialUser` in deps.py): the editor changes data, the political scientist reads and comments. */
export const EDITORIAL_ROLES: readonly UserRole[] = ['redaktor', 'overovatel']

/**
 * Who may open each admin view (all of them need a login): the same groups the backend
 * uses for reading the data of that section. An empty list means the admin only.
 */
export const adminViewRoles: Record<Exclude<AdminView, 'login'>, readonly UserRole[] | 'all'> = {
  home: 'all',
  account: 'all',
  totp: 'all',
  promises: EDITORIAL_ROLES,
  documents: EDITORIAL_ROLES,
  glossary: EDITORIAL_ROLES,
  audit: EDITORIAL_ROLES,
  system: [],
}

/**
 * Where the admin area has to send the browser before showing `view`, or null to show it:
 * - not logged in → login (remembering where to come back),
 * - logged in on the login page → back to `spat` or the admin home,
 * - an admin without 2FA → the 2FA setup, whatever they open.
 */
export function adminRedirect(view: AdminView, state: AuthState, hash: string): string | null {
  if (state.status === 'loading' || state.status === 'error') return null
  if (state.status === 'anonymous') return view === 'login' ? null : adminHref('login', view)

  const { user } = state
  if (needsTotpSetup(user)) return view === 'totp' ? null : adminHref('totp')
  if (view === 'login') return adminHref(adminReturnTo(hash) ?? 'home')
  return null
}
