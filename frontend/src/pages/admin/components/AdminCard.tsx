import { useId, type ReactNode } from 'react'
import { cx } from '../../../lib/cx'

/** White section with an h2, labelled by its heading (account settings and similar). */
export function AdminCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cx('rounded-3xl bg-white p-5 ring-1 ring-line lg:p-6', className)}>
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}
