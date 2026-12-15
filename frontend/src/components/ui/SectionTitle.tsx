import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

/** Figma: SectionTitle – section heading with an optional action on the right. */
export function SectionTitle({ children, action, id, className }: { children: ReactNode; action?: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cx('mb-3 flex items-end justify-between gap-4', className)}>
      <h2 id={id} className="text-xl font-bold leading-tight text-ink lg:text-[28px]">{children}</h2>
      {action}
    </div>
  )
}
