import { useMemo, useState } from 'react'
import type { TeamMember } from '../../../api/admin'
import { roleLabels, type UserRole } from '../../../api/auth'
import { Badge } from '../../../components/ui/Badge'
import { DataTable, type DataTableColumn } from '../../../components/ui/DataTable'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { formatDateTime } from '../../../lib/dates'
import { pluralize } from '../../../lib/plural'
import { userHref } from '../users/userRoutes'

/** Slovak plural of "účet": 1 účet, 2–4 účty, 0 and 5+ účtov. */
export function pluralAccounts(count: number): string {
  return pluralize(count, ['účet', 'účty', 'účtov'])
}

type RoleFilter = UserRole | 'all'

const roleOptions: readonly SelectOption<RoleFilter>[] = [
  { value: 'all', label: 'Všetky roly' },
  ...(Object.keys(roleLabels) as UserRole[]).map(role => ({ value: role, label: roleLabels[role] })),
]

function teamColumns(myId: number): DataTableColumn<TeamMember>[] {
  return [
    {
      key: 'account',
      header: 'Účet',
      className: 'min-w-[220px]',
      cell: user => (
        <>
          {/* The name opens the account: role, access and password. */}
          <a href={userHref(user.id)} className="block font-semibold text-brand underline-offset-4 hover:underline">
            {user.name}
            {user.id === myId && <span className="font-normal text-muted"> (ty)</span>}
          </a>
          <span className="block text-sm break-words text-muted">{user.email}</span>
        </>
      ),
    },
    { key: 'role', header: 'Rola', cell: user => roleLabels[user.role] },
    {
      key: 'totp',
      header: '2FA',
      // An admin without 2FA is locked out of admin work (deps.py) – worth a warning colour.
      cell: user => (user.totp_enabled ? <Badge>Zapnutá</Badge> : <Badge tone={user.role === 'admin' ? 'warning' : 'neutral'}>Vypnutá</Badge>),
    },
    {
      key: 'login',
      header: 'Posledné prihlásenie',
      cell: user => <span className="text-sm whitespace-nowrap">{formatDateTime(user.last_login_at, 'Zatiaľ nikdy')}</span>,
    },
    {
      key: 'state',
      header: 'Stav',
      alignEnd: true,
      cell: user => (user.is_active ? <Badge>Aktívny</Badge> : <Badge tone="danger">Deaktivovaný</Badge>),
    },
  ]
}

/** Team accounts with a role filter (filtered here – the backend returns the whole small team). */
export function TeamTable({ users, myId }: { users: readonly TeamMember[]; myId: number }) {
  const [role, setRole] = useState<RoleFilter>('all')
  const columns = useMemo(() => teamColumns(myId), [myId])
  const shown = useMemo(() => (role === 'all' ? users : users.filter(user => user.role === role)), [users, role])

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Select label="Rola" options={roleOptions} value={role} onChange={setRole} className="w-full sm:w-64" />
        <p role="status" className="text-sm text-muted sm:pb-3.5">
          Zobrazené: {pluralAccounts(shown.length)}
        </p>
      </div>
      <DataTable
        caption="Účty redakcie"
        columns={columns}
        rows={shown}
        rowKey={user => user.id}
        emptyText="S touto rolou nie je žiadny účet."
        className="mt-4"
      />
    </>
  )
}
