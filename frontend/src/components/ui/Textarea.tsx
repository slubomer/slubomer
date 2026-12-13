import { useId, type ComponentProps } from 'react'
import { ExclamationCircleIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

export type TextareaProps = ComponentProps<'textarea'> & {
  label: string
  hideLabel?: boolean
  optional?: boolean
  hint?: string
  error?: string
}

/** Multi-line twin of Input (Figma Objection form): label, hint, error wired to the field. */
export function Textarea({ label, hideLabel = false, optional = false, hint, error, id, className, rows = 4, ...rest }: TextareaProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const hintId = hint ? `${fieldId}-hint` : undefined
  const errorId = error ? `${fieldId}-error` : undefined
  return (
    <div className={className}>
      <label htmlFor={fieldId} className={cx('mb-2 flex items-baseline gap-2 text-[15px] font-semibold text-ink', hideLabel && 'sr-only')}>
        {label}
        {optional && <span className="text-[13px] font-normal text-muted">nepovinné</span>}
      </label>
      <textarea
        {...rest}
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={cx(
          'w-full resize-none rounded-2xl bg-white px-4 py-3.5 text-base text-ink outline-none ring-1 ring-line transition placeholder:text-muted focus:ring-2 focus:ring-brand',
          error && 'ring-2 ring-coral-ink focus:ring-coral-ink',
        )}
      />
      {hint && (
        <p id={hintId} className="mt-2 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-coral-ink">
          <ExclamationCircleIcon aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
