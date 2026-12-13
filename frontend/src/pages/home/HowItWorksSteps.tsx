import { CheckBadgeIcon, DocumentMagnifyingGlassIcon, HandRaisedIcon } from '@heroicons/react/24/solid'
import { cx } from '../../lib/cx'

// Figma Home: "Ako na to?" strip.
const steps = [
  { label: 'Vyber sľub', icon: HandRaisedIcon, tone: 'bg-coral text-white' },
  { label: 'Pozri výsledok', icon: CheckBadgeIcon, tone: 'bg-sun text-ink' },
  { label: 'Over si dôkazy', icon: DocumentMagnifyingGlassIcon, tone: 'bg-sky text-white' },
]

export function HowItWorksSteps() {
  return (
    <ol className="grid grid-cols-3 gap-2.5 lg:gap-4">
      {steps.map((step, index) => (
        <li key={step.label} className="rounded-3xl bg-white p-3 ring-1 ring-line lg:p-5">
          <span aria-hidden="true" className={cx('flex size-10 items-center justify-center rounded-2xl', step.tone)}>
            <step.icon className="size-5" />
          </span>
          <p className="mt-3 text-xs font-bold text-muted">Krok {index + 1}</p>
          <p className="text-sm font-bold leading-tight text-ink lg:text-base">{step.label}</p>
        </li>
      ))}
    </ol>
  )
}
