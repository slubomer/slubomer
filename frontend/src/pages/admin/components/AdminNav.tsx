import { useCurrentUser } from '../../../auth/AuthProvider'
import { cx } from '../../../lib/cx'
import { adminHref, type AdminView } from '../../../nav'
import { sectionsFor } from '../adminSections'

/**
 * Main navigation of the admin area (Figma sidebar): only the sections this account may open.
 * The current page is marked with aria-current. `onNavigate` closes the phone menu.
 */
export function AdminNav({ current, onNavigate, className }: { current: AdminView; onNavigate?: () => void; className?: string }) {
  const user = useCurrentUser()
  return (
    <nav aria-label="Navigácia redakcie" className={className}>
      <ul className="flex flex-col gap-1">
        {sectionsFor(user).map(({ view, label, icon: Icon }) => {
          const active = view === current
          return (
            <li key={view}>
              <a
                href={adminHref(view)}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-medium transition-colors',
                  // Hover: a soft white tile on the sage sidebar, the text stays dark.
                  active ? 'bg-brand text-white' : 'group text-ink hover:bg-white/70',
                )}
              >
                <Icon aria-hidden="true" className={cx('size-5 shrink-0', active ? 'text-white' : 'text-muted transition-colors group-hover:text-ink')} />
                {label}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
