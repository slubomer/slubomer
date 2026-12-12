import { useId, type ComponentProps, type ReactNode } from 'react'
import { ExclamationCircleIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

export type InputProps = Omit<ComponentProps<'input'>, 'size'> & {
  /** Visible label, linked to the field via <label for>. */
  label: string
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean
  /** Shows "nepovinné" next to the label (Figma form pattern). */
  optional?: boolean
  hint?: string
  /** Error message; also marks the field aria-invalid. */
  error?: string
  /** Classes for the <input> itself; `className` goes to the wrapper. */
  inputClassName?: string
  /** Element at the right end of the field, e.g. a "show password" button. */
  trailing?: ReactNode
}

// Figma: Objection form `field`.
export const fieldClass =
  'h-13 w-full rounded-2xl bg-white px-4 text-base text-ink outline-none ring-1 ring-line transition placeholder:text-muted focus:ring-2 focus:ring-brand disabled:cursor-not-allowed disabled:bg-paper disabled:opacity-60'

export function Input({
  label,
  hideLabel = false,
  optional = false,
  hint,
  error,
  id,
  className,
  inputClassName,
  trailing,
  ...rest
}: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [rest['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={className}>
      <label htmlFor={inputId} className={cx('mb-2 flex items-baseline gap-2 text-[15px] font-semibold text-ink', hideLabel && 'sr-only')}>
        {label}
        {optional && <span className="text-[13px] font-normal text-muted">nepovinné</span>}
      </label>
      <div className={trailing !== undefined ? 'relative' : undefined}>
        <input
          {...rest}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(fieldClass, trailing !== undefined && 'pr-13', error && 'ring-2 ring-coral-ink focus:ring-coral-ink', inputClassName)}
        />
        {trailing !== undefined && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
      </div>
      {hint && (
        <p id={hintId} className="mt-2 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-coral-ink">
          <ExclamationCircleIcon className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
