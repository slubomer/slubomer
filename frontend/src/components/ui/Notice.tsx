import type { ReactNode } from 'react'
import { CheckCircleIcon, ExclamationTriangleIcon, InformationCircleIcon } from '@heroicons/react/20/solid'
import type { HeroIcon } from '../../constants/verdicts'
import { cx } from '../../lib/cx'

export type NoticeTone = 'info' | 'success' | 'warning' | 'error'

const tones: Record<NoticeTone, { className: string; icon: HeroIcon }> = {
  info: { className: 'bg-mint text-brand', icon: InformationCircleIcon },
  success: { className: 'bg-leaf-soft text-leaf-ink', icon: CheckCircleIcon },
  warning: { className: 'bg-sun-soft text-sun-deep', icon: ExclamationTriangleIcon },
  error: { className: 'bg-coral-soft text-coral-ink', icon: ExclamationTriangleIcon },
}

export type NoticeProps = {
  tone: NoticeTone
  children: ReactNode
  /**
   * `alert` for errors that appear after an action, `status` for confirmations.
   * Leave it out for a notice that is part of the page from the start.
   */
  role?: 'alert' | 'status'
  className?: string
}

/** Short message in a soft colored box: icon + text, so the tone is never told by color alone. */
export function Notice({ tone, children, role, className }: NoticeProps) {
  const { className: toneClass, icon: Icon } = tones[tone]
  return (
    <p role={role} className={cx('flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-semibold', toneClass, className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}
