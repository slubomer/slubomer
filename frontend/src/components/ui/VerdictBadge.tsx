import { verdicts, type VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'

export type VerdictBadgeProps = {
  verdict: VerdictKey
  size?: 'sm' | 'md'
  /** Screen-reader prefix giving context, e.g. "Výsledok: Splnený". Pass "" to omit. */
  srPrefix?: string
  className?: string
}

// Figma: StatusPill. Always icon + text label + color, never color alone.
export function VerdictBadge({ verdict, size = 'md', srPrefix = 'Výsledok:', className }: VerdictBadgeProps) {
  const config = verdicts[verdict]
  const Icon = config.icon
  return (
    <span
      data-verdict={verdict}
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold',
        config.softBgClass,
        config.textClass,
        size === 'sm' ? 'h-6 pl-1.5 pr-2.5 text-xs' : 'h-7 pl-2 pr-3 text-[13px]',
        className,
      )}
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} />
      {srPrefix && <span className="sr-only">{srPrefix} </span>}
      {config.label}
    </span>
  )
}
