import { verdicts, type VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'

/** Figma: chart legend – colored dot + verdict label (text, not color only). */
export function ChartLegend({ keys, className }: { keys: readonly VerdictKey[]; className?: string }) {
  return (
    <ul className={cx('flex flex-wrap gap-x-4 gap-y-1', className)}>
      {keys.map(key => (
        <li key={key} className="inline-flex items-center gap-1.5 text-xs text-ink">
          <span aria-hidden="true" className={cx('size-2.5 rounded-full', verdicts[key].solidBgClass)} />
          {verdicts[key].label}
        </li>
      ))}
    </ul>
  )
}
