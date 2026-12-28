import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverse' | 'danger'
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
  primary: 'bg-brand text-white shadow-brand',
  secondary: 'bg-mint text-brand',
  outline: 'bg-white text-ink ring-1 ring-line',
  ghost: 'text-brand underline-offset-4',
  inverse: 'bg-white text-brand',
  /** Deleting something for good (white on coral-ink, ≥ 4.5:1). */
  danger: 'bg-coral-ink text-white',
}

// Hover = the border effect used across the app (filter chips, cards): a soft brand ring.
// Buttons only hover when enabled; links (ButtonLink) have no disabled state.
const buttonHover: Record<ButtonVariant, string> = {
  primary: 'enabled:hover:ring-2 enabled:hover:ring-brand/40',
  secondary: 'enabled:hover:ring-1 enabled:hover:ring-brand/40',
  outline: 'enabled:hover:ring-brand/40',
  ghost: 'enabled:hover:underline',
  inverse: 'enabled:hover:ring-2 enabled:hover:ring-white/50',
  danger: 'enabled:hover:ring-2 enabled:hover:ring-coral/50',
}

const linkHover: Record<ButtonVariant, string> = {
  primary: 'hover:ring-2 hover:ring-brand/40',
  secondary: 'hover:ring-1 hover:ring-brand/40',
  outline: 'hover:ring-brand/40',
  ghost: 'hover:underline',
  inverse: 'hover:ring-2 hover:ring-white/50',
  danger: 'hover:ring-2 hover:ring-coral/50',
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
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        baseClasses(variant, size, fullWidth),
        'enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none',
        // Loading is busy, not unavailable: keep it fully visible.
        'aria-busy:cursor-wait aria-busy:opacity-100',
        buttonHover[variant],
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

export type ButtonLinkProps = Omit<ComponentProps<'a'>, 'children'> &
  Pick<ButtonProps, 'children' | 'variant' | 'size' | 'leftIcon' | 'rightIcon' | 'fullWidth'> & { href: string }

/** A link (navigation) that looks like a Button. Use Button for actions. */
export function ButtonLink({ children, variant = 'primary', size = 'md', leftIcon, rightIcon, fullWidth = false, className, ...rest }: ButtonLinkProps) {
  return (
    <a className={cx(baseClasses(variant, size, fullWidth), 'active:scale-[0.98]', linkHover[variant], className)} {...rest}>
      {leftIcon && <Icon>{leftIcon}</Icon>}
      <span>{children}</span>
      {rightIcon && <Icon>{rightIcon}</Icon>}
    </a>
  )
}

function baseClasses(variant: ButtonVariant, size: ButtonSize, fullWidth: boolean): string {
  const ghost = variant === 'ghost'
  return cx(
    'inline-flex select-none items-center justify-center gap-2 transition',
    ghost ? 'font-semibold' : 'font-bold',
    ghost ? ghostSizes[size] : sizes[size],
    variants[variant],
    fullWidth && 'w-full',
  )
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-5">
      {children}
    </span>
  )
}
