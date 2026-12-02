import { SparklesIcon, UserCircleIcon } from '@heroicons/react/20/solid'
import { publicVerdict, toVerdictKey } from '../../api/verdicts'
import type { PromiseDetail } from '../../api/types'
import { verdicts } from '../../constants/verdicts'
import { cx } from '../../lib/cx'
import { formatDate } from '../../lib/promiseDetail'

/**
 * Figma Detail: "VÝSLEDOK" card – verdict as icon + label + color, the plain-language reason
 * and who rated it (AI or a political scientist; role only, GDPR).
 */
export function VerdictPanel({ promise, className }: { promise: PromiseDetail; className?: string }) {
  const verdict = publicVerdict(promise.verdict)
  if (!verdict) {
    return (
      <div className={cx('rounded-3xl bg-white p-5 ring-1 ring-line', className)}>
        <p className="text-xs font-bold tracking-wide text-muted">VÝSLEDOK</p>
        <p className="mt-1 text-xl font-bold text-ink">Zatiaľ nehodnotený</p>
        <p className="mt-2 text-[15px] text-ink/80">Tento sľub ešte čaká na vyhodnotenie.</p>
      </div>
    )
  }
  const config = verdicts[verdict.key]
  const verifiedByHuman = verdict.verified ?? (!verdict.ai_generated && promise.history[0]?.reviewer_role != null)
  const reviewer = promise.history[0]?.reviewer_role
  const older = promise.history.slice(1).filter(version => toVerdictKey(version.value))

  return (
    <section aria-labelledby="verdict-heading" className={cx('rounded-3xl p-5 ring-1 ring-ink/5', config.softBgClass, className)}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={cx('flex size-12 shrink-0 items-center justify-center rounded-2xl text-white', config.solidBgClass)}>
          <config.icon className="size-7" />
        </span>
        <div>
          <h2 id="verdict-heading" className="text-xs font-bold tracking-wide text-ink/60">
            VÝSLEDOK
          </h2>
          <p className={cx('text-[22px] font-bold leading-tight', config.textClass)}>{config.label}</p>
        </div>
      </div>
      <p className="mt-4 text-base leading-snug text-ink">{verdict.explanation}</p>

      <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-ink/10 pt-3 text-[13px] text-ink/70">
        {verifiedByHuman ? (
          <>
            <UserCircleIcon aria-hidden="true" className="size-4.5" />
            Overil {reviewer ?? 'politológ'}
          </>
        ) : (
          <>
            <SparklesIcon aria-hidden="true" className="size-4.5" />
            Hodnotila AI, politológ zatiaľ neoveril
          </>
        )}
        {verdict.published_at && <span>· zverejnené {formatDate(verdict.published_at)}</span>}
      </p>

      {older.length > 0 && (
        <details className="mt-3 text-[13px] text-ink/80">
          <summary className="cursor-pointer font-semibold text-ink">Predošlé hodnotenia ({older.length})</summary>
          <ul className="mt-2 space-y-2">
            {older.map(version => {
              const key = toVerdictKey(version.value)!
              return (
                <li key={version.version}>
                  <span className="font-semibold">{verdicts[key].label}</span>
                  {version.published_at && ` · ${formatDate(version.published_at)}`} – {version.explanation}
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </section>
  )
}
