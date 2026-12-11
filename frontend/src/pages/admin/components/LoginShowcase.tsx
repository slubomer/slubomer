import { VerdictBadge } from '../../../components/ui/VerdictBadge'
import type { VerdictKey } from '../../../constants/verdicts'
import { cx } from '../../../lib/cx'

// Decorative cards: verdict badges with placeholder lines (no made-up promises).
const cards: { verdict: VerdictKey; tilt: string; lines: [string, string] }[] = [
  { verdict: 'ciastocne', tilt: '-rotate-6 translate-x-2', lines: ['w-3/4', 'w-1/2'] },
  { verdict: 'porusene', tilt: 'rotate-3 -translate-x-3', lines: ['w-2/3', 'w-5/12'] },
  { verdict: 'splnene', tilt: '-rotate-2 translate-x-5', lines: ['w-4/5', 'w-7/12'] },
]

/** One decorative "paper" promise card. */
function PaperCard({ verdict, tilt, lines, className }: (typeof cards)[number] & { className?: string }) {
  return (
    <div className={cx('w-[300px] rounded-3xl bg-white p-4 shadow-panel ring-1 ring-black/5', tilt, className)}>
      <VerdictBadge verdict={verdict} srPrefix="" />
      <span className={cx('mt-3 block h-2.5 rounded-full bg-track', lines[0])} />
      <span className={cx('mt-2 block h-2.5 rounded-full bg-track', lines[1])} />
    </div>
  )
}

/**
 * Left half of the login card: a blurred brand background with a stack of paper promise cards at the bottom.
 * Decorative and desktop only – smaller screens show just the form.
 */
export function LoginShowcase() {
  return (
    <div className="relative hidden min-w-0 flex-col overflow-hidden rounded-[22px] bg-linear-to-br from-brand to-brand-deep px-10 pt-12 text-white lg:flex">
      {/* Soft light spots for depth. */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-10 -left-20 size-64 rounded-full bg-leaf/30 blur-3xl" />

      <div aria-hidden="true" className="relative mt-auto flex flex-col items-center pt-10">
        {cards.map((card, index) => (
          <PaperCard key={card.verdict} {...card} className={cx(index > 0 && '-mt-5', index === cards.length - 1 && '-mb-6')} />
        ))}
      </div>
    </div>
  )
}
