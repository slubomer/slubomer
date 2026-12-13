import { roleLabels, type AuthUser } from '../../../api/auth'
import { DetailList } from '../../../components/ui/DetailList'
import { formatDateTime } from '../../../lib/dates'

/** Read-only profile of the logged-in user. */
export function ProfileDetails({ user }: { user: AuthUser }) {
  return (
    <>
      <DetailList
        items={[
          { label: 'Meno', value: user.name },
          { label: 'E-mail', value: user.email, breakAll: true },
          { label: 'Typ účtu', value: roleLabels[user.role] },
          { label: 'Posledné prihlásenie', value: formatDateTime(user.last_login_at) },
        ]}
      />
      <p className="mt-4 text-sm text-muted">Meno, e-mail a typ účtu mení administrátor.</p>
    </>
  )
}
