import { ChevronRightIcon, UserCircleIcon } from '@heroicons/react/20/solid'
import { roleLabels } from '../../../api/auth'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { cx } from '../../../lib/cx'
import { adminHref } from '../../../nav'
import { LogoutButton } from './LogoutButton'

type AccountBoxProps = {
  /** "Môj účet" is the current page (marked with aria-current). */
  current: boolean
  /** While an admin must set up 2FA, the account page is closed too – only logout stays. */
  locked: boolean
  onError: (message: string | null) => void
  onNavigate?: () => void
}

/** Bottom of the sidebar (Figma "Redakčný tím" card): who is logged in, their account and logout. */
export function AccountBox({ current, locked, onError, onNavigate }: AccountBoxProps) {
  const user = useCurrentUser()
  const who = (
    <>
      <UserCircleIcon aria-hidden="true" className={cx('size-6 shrink-0', current ? 'text-white' : 'text-brand')} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-bold">{user.name}</span>
        <span className={cx('block text-xs', current ? 'text-white/85' : 'text-muted')}>{roleLabels[user.role]}</span>
      </span>
    </>
  )

  return (
    <div className="flex flex-col gap-2">
      {locked ? (
        <p className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line">{who}</p>
      ) : (
        <a
          href={adminHref('account')}
          onClick={onNavigate}
          aria-current={current ? 'page' : undefined}
          aria-label={`Môj účet: ${user.name}, ${roleLabels[user.role]}`}
          className={cx(
            'flex items-center gap-3 rounded-2xl p-3 ring-1 transition',
            current ? 'bg-brand text-white ring-brand' : 'bg-white text-ink ring-line hover:ring-brand/40',
          )}
        >
          {who}
          <ChevronRightIcon aria-hidden="true" className={cx('size-5 shrink-0', current ? 'text-white' : 'text-muted')} />
        </a>
      )}
      <LogoutButton onError={onError} className="w-full justify-center" />
    </div>
  )
}
