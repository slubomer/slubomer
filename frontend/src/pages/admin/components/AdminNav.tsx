import { cx } from '../../../lib/cx'
import { adminHref, type AdminView } from '../../../nav'

const items = [
  { view: 'home', label: 'Prehľad' },
  { view: 'account', label: 'Môj účet' },
] as const satisfies readonly { view: AdminView; label: string }[]

/** Main navigation of the admin area; the current page is marked with aria-current. */
export function AdminNav({ current, className }: { current: AdminView; className?: string }) {
  return (
    <nav aria-label="Navigácia redakcie" className={cx('flex gap-1', className)}>
      {items.map(item => {
        const active = item.view === current
        return (
          <a
            key={item.view}
            href={adminHref(item.view)}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'flex h-10 items-center rounded-xl px-4 text-[15px] font-medium transition-colors',
              active ? 'bg-mint text-brand' : 'text-muted hover:bg-paper hover:text-ink',
            )}
          >
            {item.label}
          </a>
        )
      })}
    </nav>
  )
}
