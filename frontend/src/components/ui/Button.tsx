import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverse'
export type ButtonSize = 'sm' | 'md'

export type ButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  children: ReactNode
  /** primary = brand CTA, secondary = soft mint, outline = white with border, ghost = text link style, inverse = on dark backgrounds. */
  variant?: ButtonVariant
  size?: ButtonSize
  /** Shows a spinner, disables the button and sets aria-busy. */
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  fullWidth?: boolean
}

// Figma: Button (primary | soft | outline | white) and TextAction (ghost).
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-brand enabled:hover:bg-brand-deep',
  secondary: 'bg-mint text-brand enabled:hover:bg-line',
  outline: 'bg-white text-ink ring-1 ring-line enabled:hover:bg-paper',
  ghost: 'text-brand underline-offset-4 enabled:hover:underline',
  inverse: 'bg-white text-brand enabled:hover:bg-mint',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-11 rounded-2xl px-5 text-[15px]',
  md: 'h-13 rounded-2xl px-5 text-base',
}

const ghostSizes: Record<ButtonSize, string> = {
  sm: 'min-h-8 rounded-md text-sm',
  md: 'min-h-11 rounded-md text-[15px]',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  type = 'button',
  className,
  ...rest
}: ButtonProps) {
  const ghost = variant === 'ghost'
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 transition enabled:active:scale-[0.98]',
        'disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none',
        // Loading is busy, not unavailable: keep it fully visible.
        'aria-busy:cursor-wait aria-busy:opacity-100',
        ghost ? 'font-semibold' : 'font-bold',
        ghost ? ghostSizes[size] : sizes[size],
        variants[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : leftIcon && <Icon>{leftIcon}</Icon>}
      <span>{children}</span>
      {rightIcon && <Icon>{rightIcon}</Icon>}
    </button>
  )
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-5">
      {children}
    </span>
  )
}
