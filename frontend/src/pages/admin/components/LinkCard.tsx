import { ChevronRightIcon } from '@heroicons/react/20/solid'
import type { HeroIcon } from '../../../constants/verdicts'
import { cx } from '../../../lib/cx'

const variants = {
  default: {
    card: 'bg-white ring-1 ring-line hover:ring-brand/40 lg:p-5',
    icon: 'size-11 rounded-2xl',
    iconTone: 'bg-mint text-brand',
    title: '',
    text: 'text-muted',
    chevron: 'text-muted',
  },
  // Call to action, e.g. "turn on 2FA".
  warning: {
    card: 'bg-sun-soft ring-2 ring-transparent hover:ring-sun',
    icon: '',
    iconTone: 'text-sun-ink',
    title: 'text-sun-deep',
    text: 'text-ink/75',
    chevron: 'text-sun-deep',
  },
} as const

export type LinkCardProps = {
  href: string
  title: string
  text: string
  icon: HeroIcon
  /** Colours of the icon tile (default variant), e.g. per section. */
  iconTone?: string
  variant?: keyof typeof variants
  className?: string
}

/** Whole-card link: icon, title, one line of text and a chevron. */
export function LinkCard({ href, title, text, icon: Icon, iconTone, variant = 'default', className }: LinkCardProps) {
  const style = variants[variant]
  return (
    <a href={href} className={cx('flex items-center gap-3.5 rounded-3xl p-4 transition', style.card, className)}>
      <span aria-hidden="true" className={cx('flex shrink-0 items-center justify-center', style.icon, iconTone ?? style.iconTone)}>
        <Icon className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block font-bold', style.title)}>{title}</span>
        <span className={cx('block text-sm', style.text)}>{text}</span>
      </span>
      <ChevronRightIcon aria-hidden="true" className={cx('size-5 shrink-0', style.chevron)} />
    </a>
  )
}
