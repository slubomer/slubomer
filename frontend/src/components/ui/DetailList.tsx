import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

export type DetailItem = {
  label: string
  value: ReactNode
  /** Long values without spaces (e-mails, links) may break anywhere. */
  breakAll?: boolean
}

/** Label – value pairs as a description list (<dl>), e.g. a profile or the data of a promise. */
export function DetailList({ items, className }: { items: readonly DetailItem[]; className?: string }) {
  return (
    <dl className={cx('grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[15px]', className)}>
      {items.map(item => (
        <div key={item.label} className="contents">
          <dt className="text-muted">{item.label}</dt>
          <dd className={cx('min-w-0 font-semibold', item.breakAll ? 'break-all' : 'break-words')}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
