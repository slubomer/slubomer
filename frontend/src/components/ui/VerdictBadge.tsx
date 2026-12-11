import { verdicts, type VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'

export type VerdictBadgeProps = {
  verdict: VerdictKey
  size?: 'sm' | 'md' | 'lg'
  /** Screen-reader prefix giving context, e.g. "Výsledok: Splnený". Pass "" to omit. */
  srPrefix?: string
  className?: string
}

const sizes = {
  sm: 'h-6 pl-1.5 pr-2.5 text-xs',
  md: 'h-7 pl-2 pr-3 text-[13px]',
  lg: 'h-10 gap-1.5 pl-3 pr-4 text-[15px] font-bold',
} as const

const iconSizes = { sm: 'size-3.5', md: 'size-4', lg: 'size-5' } as const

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
        sizes[size],
        className,
      )}
    >
      <Icon className={iconSizes[size]} />
      {srPrefix && <span className="sr-only">{srPrefix} </span>}
      {config.label}
    </span>
  )
}
