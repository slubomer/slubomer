import { roleLabels, type AuthUser } from '../../../api/auth'
import { formatDateTime } from '../../../lib/dates'

/** Read-only profile of the logged-in user. */
export function ProfileDetails({ user }: { user: AuthUser }) {
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[15px]">
        <dt className="text-muted">Meno</dt>
        <dd className="min-w-0 break-words font-semibold">{user.name}</dd>
        <dt className="text-muted">E-mail</dt>
        <dd className="min-w-0 break-all font-semibold">{user.email}</dd>
        <dt className="text-muted">Typ účtu</dt>
        <dd className="font-semibold">{roleLabels[user.role]}</dd>
        <dt className="text-muted">Posledné prihlásenie</dt>
        <dd className="font-semibold">{formatDateTime(user.last_login_at)}</dd>
      </dl>
      <p className="mt-4 text-sm text-muted">Meno, e-mail a typ účtu mení administrátor.</p>
    </>
  )
}
