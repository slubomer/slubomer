import { verdictList, type VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'
import { pluralPromises } from '../../lib/stats'

export type VerdictSummaryProps = {
  /** Number of public promises. */
  total: number
  byVerdict: Record<VerdictKey, number>
  /** Public promises without a published verdict yet. */
  unrated: number
  href: string
  className?: string
}

/** Figma Home: "Výsledky v skratke" – total, stacked bar and a legend with counts (text + color). */
export function VerdictSummary({ total, byVerdict, unrated, href, className }: VerdictSummaryProps) {
  const parts = verdictList.filter(verdict => byVerdict[verdict.key] > 0)
  return (
    <a href={href} className={cx('block rounded-3xl bg-white p-4 text-left ring-1 ring-line transition hover:ring-brand/40 lg:p-6', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink lg:text-xl">Výsledky v skratke</h2>
        <p className="text-[13px] text-muted lg:text-sm">
          <span className="font-bold text-ink">{pluralPromises(total)}</span> spolu
        </p>
      </div>

      {parts.length > 0 && (
        <div aria-hidden="true" className="mt-3 flex h-3 gap-1 overflow-hidden rounded-full">
          {parts.map(verdict => (
            <span key={verdict.key} className={cx('rounded-full', verdict.solidBgClass)} style={{ flexGrow: byVerdict[verdict.key] }} />
          ))}
        </div>
      )}

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {verdictList.map(verdict => (
          <li key={verdict.key} className="inline-flex items-center gap-1.5 text-[13px] text-ink">
            <span aria-hidden="true" className={cx('size-2 rounded-full', verdict.solidBgClass)} />
            {verdict.label}
            <span className="font-bold">{byVerdict[verdict.key]}</span>
          </li>
        ))}
      </ul>

      {unrated > 0 && <p className="mt-2 text-xs text-muted">Z toho {pluralPromises(unrated)} zatiaľ bez verdiktu.</p>}
    </a>
  )
}
