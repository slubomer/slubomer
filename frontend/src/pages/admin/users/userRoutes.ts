import { adminHref, hashPath } from '../../../nav'

/*
 * Addresses inside Správa systému (`#/admin/sprava/…`):
 *   #/admin/sprava        the team accounts
 *   #/admin/sprava/novy   the form for a new account
 *   #/admin/sprava/4      one account: data, role, access and password reset
 */
export type SystemRoute = { view: 'list' } | { view: 'new' } | { view: 'detail'; id: number } | { view: 'unknown' }

export function systemRoute(hash: string): SystemRoute {
  const [, , , segment, ...rest] = hashPath(hash).split('/')
  if (!segment) return { view: 'list' }
  if (rest.length > 0) return { view: 'unknown' }
  if (segment === 'novy') return { view: 'new' }
  return /^[1-9]\d*$/.test(segment) ? { view: 'detail', id: Number(segment) } : { view: 'unknown' }
}

export const usersHref = adminHref('system')
export const newUserHref = `${usersHref}/novy`

export function userHref(id: number): string {
  return `${usersHref}/${id}`
}
