import { CheckBadgeIcon, SparklesIcon, UserIcon } from '@heroicons/react/20/solid'
import type { VerdictAdmin } from '../../../api/admin'
import type { ApiVerdictValue } from '../../../api/types'
import { toVerdictKey } from '../../../api/verdicts'
import { Badge } from '../../../components/ui/Badge'
import { VerdictBadge } from '../../../components/ui/VerdictBadge'
import { verdicts } from '../../../constants/verdicts'
import { cx } from '../../../lib/cx'

/** Label of a verdict value in the editorial team, the AI-only value included. */
export function verdictValueLabel(value: ApiVerdictValue): string {
  const key = toVerdictKey(value)
  return key ? verdicts[key].label : value === 'nedostatok_informacii' ? 'Nedostatok informácií' : value
}

/**
 * The value as the public sees it, or a neutral chip for the AI-only "nedostatok informácií".
 * Size `md` is as tall as `Badge` (h-7), so it lines up with the state chip next to it.
 */
export function VerdictValueBadge({ value }: { value: ApiVerdictValue }) {
  const key = toVerdictKey(value)
  return key ? <VerdictBadge verdict={key} size="md" /> : <Badge tone="neutral">{verdictValueLabel(value)}</Badge>
}

type Reviewed = Pick<VerdictAdmin, 'ai_generated' | 'verified' | 'confidence'>

const chip = 'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-sm font-semibold'

/**
 * Who stands behind a verdict version: the political scientist (verified), the AI, or the editorial
 * team (imported by hand). A verified version may keep the AI's text unchanged – then both show.
 * - `chips`: the prominent look for the verdict being reviewed,
 * - `inline`: the version history,
 * - `compact`: a table column – the AI part is only the sparkles and "AI 40 %" (screen readers hear it in full).
 */
export function VerdictAuthorship({ verdict, variant = 'inline', className }: { verdict: Reviewed; variant?: 'inline' | 'chips' | 'compact'; className?: string }) {
  const percent = verdict.confidence !== null ? Math.round(verdict.confidence * 100) : null
  if (variant === 'chips') {
    return (
      <span className={cx('flex flex-wrap items-center gap-2', className)}>
        {verdict.verified && (
          <span className={cx(chip, 'bg-mint text-brand')}>
            <CheckBadgeIcon aria-hidden="true" className="size-4" />
            Overený politológom
          </span>
        )}
        {verdict.ai_generated && (
          <span className={cx(chip, 'bg-lilac-soft text-lilac-ink')}>
            <SparklesIcon aria-hidden="true" className="size-4" />
            {verdict.verified ? 'Text od AI' : 'Hodnotenie AI'}
            {!verdict.verified && percent !== null && ` · istota ${percent} %`}
          </span>
        )}
        {!verdict.verified && !verdict.ai_generated && (
          <span className={cx(chip, 'bg-paper text-muted ring-1 ring-line')}>
            <UserIcon aria-hidden="true" className="size-4" />
            Redakcia
          </span>
        )}
      </span>
    )
  }
  return (
    <span
      className={cx(
        'inline-flex items-center text-[13px]',
        // In a table cell everything stays on one line ("Overený politológom · AI"), the history may wrap.
        variant === 'compact' ? 'flex-nowrap gap-x-2 whitespace-nowrap' : 'flex-wrap gap-x-3 gap-y-1',
        className,
      )}
    >
      {verdict.verified && (
        <span className="inline-flex items-center gap-1 font-semibold text-brand">
          <CheckBadgeIcon aria-hidden="true" className="size-4" />
          Overený politológom
        </span>
      )}
      {verdict.ai_generated &&
        (variant === 'compact' ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
            <SparklesIcon aria-hidden="true" className="size-4 text-lilac" />
            <span className="sr-only">{verdict.verified ? 'Text od ' : 'Hodnotenie '}</span>
            AI
            {!verdict.verified && percent !== null && (
              <>
                <span className="sr-only">, istota</span> {percent} %
              </>
            )}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-muted">
            <SparklesIcon aria-hidden="true" className="size-4 text-lilac" />
            {verdict.verified ? 'Text od AI' : 'Hodnotenie AI'}
            {!verdict.verified && percent !== null && ` · istota ${percent} %`}
          </span>
        ))}
      {!verdict.verified && !verdict.ai_generated && (
        <span className="inline-flex items-center gap-1 text-muted">
          <UserIcon aria-hidden="true" className="size-4" />
          Redakcia
        </span>
      )}
    </span>
  )
}
