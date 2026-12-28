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

/** Who changes editorial data (`EditorUser` in deps.py): add, edit, approve and reject promises. */
export const EDITOR_ROLES: readonly UserRole[] = ['redaktor']

/** May this user add, edit, approve and reject promises? (The political scientist only reads them.) */
export function canEditPromises(user: AuthUser): boolean {
  return canAccess(user, EDITOR_ROLES)
}

/** Who comments on promises (`VerifierUser` in deps.py): the political scientist. */
export const VERIFIER_ROLES: readonly UserRole[] = ['overovatel']

/** May this user write comments on promises? (The editor may not.) */
export function canCommentPromises(user: AuthUser): boolean {
  return canAccess(user, VERIFIER_ROLES)
}

/**
 * May this user verify verdicts? Only the political scientist, not even the admin (the backend
 * answers 403): otherwise the web would say "overený politológom" about a verdict no political
 * scientist has seen.
 */
export function canVerifyVerdicts(user: AuthUser): boolean {
  return user.role === 'overovatel'
}

/** May this user add and rename categories? Only the editor (the political scientist only reads them). */
export function canEditCategories(user: AuthUser): boolean {
  return canAccess(user, EDITOR_ROLES)
}

/** May this user add, edit and delete glossary terms? The whole editorial team (`EditorialUser` in admin_catalog.py). */
export function canEditGlossary(user: AuthUser): boolean {
  return canAccess(user, EDITORIAL_ROLES)
}

/** May this user edit or delete this comment? Only its author, or an admin. */
export function canChangeComment(user: AuthUser, comment: { author_id: number | null }): boolean {
  return user.role === 'admin' || (comment.author_id !== null && comment.author_id === user.id)
}

/**
 * Who may open each admin view (all of them need a login): the same groups the backend
 * uses for reading the data of that section. An empty list means the admin only.
 */
export const adminViewRoles: Record<Exclude<AdminView, 'login'>, readonly UserRole[] | 'all'> = {
  home: 'all',
  account: 'all',
  totp: 'all',
  promises: EDITORIAL_ROLES,
  verdicts: EDITORIAL_ROLES,
  documents: EDITORIAL_ROLES,
  categories: EDITORIAL_ROLES,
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
