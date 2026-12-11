import type { HeroIcon } from '../../../constants/verdicts'
import { cx } from '../../../lib/cx'

export type AreaCardProps = { title: string; text: string; icon: HeroIcon; tone: string }

/** A work area of the account (not clickable yet – marked "Pripravujeme"). Render inside a list. */
export function AreaCard({ title, text, icon: Icon, tone }: AreaCardProps) {
  return (
    <li className="flex items-start gap-3.5 rounded-3xl bg-white p-4 ring-1 ring-line lg:p-5">
      <span aria-hidden="true" className={cx('flex size-11 shrink-0 items-center justify-center rounded-2xl', tone)}>
        <Icon className="size-6" />
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{title}</span>
          <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-muted ring-1 ring-line">Pripravujeme</span>
        </span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
    </li>
  )
}
