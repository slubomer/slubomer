import { useId, type ReactNode } from 'react'
import { ExclamationCircleIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

/** Props every form field shares (Input, Textarea, Select). */
export type FieldLabelProps = {
  /** Visible label, linked to the control via <label for>. */
  label: string
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean
  /** Shows "nepovinné" next to the label (Figma form pattern); `'end'` puts it at the right edge. */
  optional?: boolean | 'end'
  hint?: string
  /** Error message; also marks the control aria-invalid. */
  error?: string
}

/** What `Field` passes to its control so the label, hint and error are read with it. */
export type FieldControlProps = {
  id: string
  'aria-describedby': string | undefined
  'aria-invalid': true | undefined
}

export type FieldProps = FieldLabelProps & {
  /** The control's own id, if the caller needs a fixed one. */
  id?: string
  /** Extra ids to describe the control with (kept first). */
  describedBy?: string
  className?: string
  children: (control: FieldControlProps) => ReactNode
}

// Figma: Objection form `field`. Shared look of text fields and selects, without the ring.
const fieldBase =
  'h-13 w-full rounded-2xl bg-white px-4 text-base text-ink outline-none transition placeholder:text-muted disabled:cursor-not-allowed disabled:bg-paper disabled:opacity-60'

// Exactly one ring style is used: in Tailwind v4 the order of classes does not decide conflicts.
const fieldRing = 'ring-1 ring-line focus:ring-2 focus:ring-brand'
const fieldErrorRing = 'ring-2 ring-coral-ink'

/** Ring of a form control: normal, or red when it has an error. */
export function fieldRingClass(error: boolean): string {
  return error ? fieldErrorRing : fieldRing
}

/** Classes of a single-line control (input, select). */
export function fieldClass(error: boolean): string {
  return cx(fieldBase, fieldRingClass(error))
}

/** Label, hint and error around one form control, all wired up with ids. */
export function Field({ label, hideLabel = false, optional = false, hint, error, id, describedBy, className, children }: FieldProps) {
  const autoId = useId()
  const controlId = id ?? autoId
  const hintId = hint ? `${controlId}-hint` : undefined
  const errorId = error ? `${controlId}-error` : undefined

  return (
    <div className={className}>
      <label
        htmlFor={controlId}
        className={cx('mb-2 flex items-baseline gap-2 text-[15px] font-semibold text-ink', optional === 'end' && 'justify-between', hideLabel && 'sr-only')}
      >
        {label}
        {optional && <span className="text-[13px] font-normal text-muted">nepovinné</span>}
      </label>
      {children({
        id: controlId,
        'aria-describedby': [describedBy, hintId, errorId].filter(Boolean).join(' ') || undefined,
        'aria-invalid': error ? true : undefined,
      })}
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
