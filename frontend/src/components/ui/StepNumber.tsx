import { cx } from '../../lib/cx'

/** Numbered circle of a step (Figma Objection form: 1 Čo nesedí?, 2 Popis…). Decorative: the heading carries the text. */
export function StepNumber({ n, className }: { n: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white', className)}>
      {n}
    </span>
  )
}
