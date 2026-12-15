import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../lib/cx'

const variants = {
  /** White with a line, like the outline Button (close of the full-screen menu). */
  outline: 'size-11 rounded-2xl bg-white text-ink ring-1 ring-line hover:ring-brand/40',
  /** Round and soft (close of a Sheet). */
  soft: 'size-9 rounded-full bg-paper text-ink',
  /** No background until hover (inside a field, e.g. "show password"). */
  ghost: 'size-10 rounded-xl text-muted hover:bg-paper hover:text-ink',
} as const

export type IconButtonVariant = keyof typeof variants

export type IconButtonProps = Omit<ComponentProps<'button'>, 'children' | 'aria-label'> & {
  /** What the button does – its accessible name, since there is no visible text. */
  label: string
  icon: ReactNode
  variant?: IconButtonVariant
}

/**
 * A button with only an icon. The label is required, so it is never nameless for screen readers
 * (Heroicons are aria-hidden themselves).
 */
export function IconButton({ label, icon, variant = 'outline', type = 'button', className, ...rest }: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={cx('grid shrink-0 place-items-center transition [&>svg]:size-5', variants[variant], className)}
    >
      {icon}
    </button>
  )
}
