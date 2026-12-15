import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

const tones = {
  brand: 'bg-mint text-brand',
  warning: 'bg-sun-soft text-sun-deep',
  danger: 'bg-coral-soft text-coral-ink',
  neutral: 'bg-paper text-muted ring-1 ring-line',
} as const

export type BadgeTone = keyof typeof tones

/**
 * Figma admin chip ("Aktívny", "Na kontrolu", "Interné rozhranie"): a short status in text.
 * The text says it all – the colour only helps, it never carries the meaning alone.
 */
export function Badge({ tone = 'brand', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex h-7 items-center whitespace-nowrap rounded-lg px-2.5 text-[13px] font-semibold', tones[tone], className)}>{children}</span>
}
