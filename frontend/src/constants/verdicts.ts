import { ChartPieIcon, CheckCircleIcon, ClockIcon, NoSymbolIcon } from '@heroicons/react/20/solid'

/**
 * The single source of truth for public verdicts (statuses of a promise).
 * Keys, labels, descriptions and order match the backend `VerdictValue` enum
 * (backend/app/models/enums.py, also the "stav" values in data/sluby.json) and
 * docs/metodika-hodnotenia.md. Legends, filters and charts follow this order.
 * Every verdict is shown by text AND color (plus an icon) – never color only.
 */
export const verdictKeys = ['splnene', 'ciastocne', 'porusene', 'nesplnene'] as const

export type VerdictKey = (typeof verdictKeys)[number]

export type HeroIcon = typeof CheckCircleIcon

export type VerdictConfig = {
  key: VerdictKey
  /** Visible label, e.g. "Splnený". */
  label: string
  /** Plural form used in chart summaries, e.g. "splnených". */
  plural: string
  /** One-sentence explanation for filters, legends and the methodology. */
  description: string
  icon: HeroIcon
  /** Text color on the soft background (WCAG AA). */
  textClass: string
  /** Soft background of badges and verdict cards. */
  softBgClass: string
  /** Solid accent (legend dots, bars, icon tiles). */
  solidBgClass: string
  /** CSS color for SVG charts. */
  chartColor: string
  /** Gradient stops for donut segments. */
  chartGradient: [from: string, to: string]
}

export const verdicts: Record<VerdictKey, VerdictConfig> = {
  splnene: {
    key: 'splnene',
    label: 'Splnený',
    plural: 'splnených',
    description: 'Sľub je splnený celý, alebo opozičná strana preukázateľne urobila, čo mohla.',
    icon: CheckCircleIcon,
    textClass: 'text-leaf-ink',
    softBgClass: 'bg-leaf-soft',
    solidBgClass: 'bg-leaf',
    chartColor: 'var(--color-leaf)',
    chartGradient: ['var(--color-leaf-from)', 'var(--color-leaf-to)'],
  },
  ciastocne: {
    key: 'ciastocne',
    label: 'Čiastočne splnený',
    plural: 'čiastočne splnených',
    description: 'Práca sa začala alebo je splnená len časť sľubu.',
    icon: ChartPieIcon,
    textClass: 'text-sky-ink',
    softBgClass: 'bg-sky-soft',
    solidBgClass: 'bg-sky',
    chartColor: 'var(--color-sky)',
    chartGradient: ['var(--color-sky-from)', 'var(--color-sky-to)'],
  },
  nesplnene: {
    key: 'nesplnene',
    label: 'Nesplnený',
    plural: 'nesplnených',
    description: 'Zatiaľ nesplnený: nenašiel sa žiadny dôkaz, že sa plnenie začalo.',
    icon: ClockIcon,
    textClass: 'text-sun-deep',
    softBgClass: 'bg-sun-soft',
    solidBgClass: 'bg-sun',
    chartColor: 'var(--color-sun)',
    chartGradient: ['var(--color-sun-from)', 'var(--color-sun-to)'],
  },
  porusene: {
    key: 'porusene',
    label: 'Porušený',
    plural: 'porušených',
    description: 'Sľub zhodili poslanci strany, ktorá ho dala.',
    icon: NoSymbolIcon,
    textClass: 'text-coral-ink',
    softBgClass: 'bg-coral-soft',
    solidBgClass: 'bg-coral',
    chartColor: 'var(--color-coral)',
    chartGradient: ['var(--color-coral-from)', 'var(--color-coral-to)'],
  },
}

/** Ordered list for filters and legends. */
export const verdictList: VerdictConfig[] = verdictKeys.map(key => verdicts[key])

/** Narrows API values: the backend also has an internal `nedostatok_informacii`, never shown publicly. */
export function isVerdictKey(value: unknown): value is VerdictKey {
  return typeof value === 'string' && (verdictKeys as readonly string[]).includes(value)
}
