import { useId, type ReactNode } from 'react'
import { cx } from '../../../lib/cx'

/**
 * White section with an h2, labelled by its heading (account settings and similar).
 * - `count` (e.g. how many pieces of evidence) sits at the right end of the heading; screen readers
 *   hear it as part of the name ("Dôkazy: 2").
 * - `aside` (e.g. "verzia 3") sits at the right end of the header row, outside the heading.
 */
export function AdminCard({ title, count, aside, children, className }: { title: string; count?: number; aside?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cx('rounded-3xl bg-white p-5 ring-1 ring-line lg:p-6', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="flex flex-1 items-baseline justify-between gap-3 text-lg font-bold">
          {count === undefined ? (
            <span>{title}</span>
          ) : (
            <>
              {/* One text for screen readers ("Dôkazy: 2"); the visible title and count are split for the layout. */}
              <span className="sr-only">{`${title}: ${count}`}</span>
              <span aria-hidden="true">{title}</span>
              <span aria-hidden="true" className="font-semibold text-ink/75 tabular-nums">
                {count}
              </span>
            </>
          )}
        </h2>
        {aside !== undefined && <div className="shrink-0 text-[13px] text-muted">{aside}</div>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}
