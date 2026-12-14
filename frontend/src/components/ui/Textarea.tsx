import type { ComponentProps } from 'react'
import { cx } from '../../lib/cx'
import { Field, fieldRingClass, type FieldLabelProps } from './Field'

export type TextareaProps = ComponentProps<'textarea'> &
  FieldLabelProps & {
    /** With `maxLength`: shows "123 / 5000" under the field and says so when the limit is reached. */
    showCount?: boolean
  }

const numbers = new Intl.NumberFormat('sk-SK')

/** Multi-line twin of Input (Figma Objection form): label, hint, error wired to the field. */
export function Textarea({ label, hideLabel, optional, hint, error, id, className, rows = 4, showCount = false, 'aria-describedby': describedBy, ...rest }: TextareaProps) {
  const max = rest.maxLength
  const length = typeof rest.value === 'string' ? rest.value.length : 0
  const counted = showCount && max !== undefined
  const full = counted && length >= max
  return (
    <Field label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} id={id} describedBy={describedBy} className={className}>
      {control => (
        <>
          <textarea
            {...rest}
            {...control}
            aria-describedby={counted ? [control['aria-describedby'], `${control.id}-count`].filter(Boolean).join(' ') : control['aria-describedby']}
            rows={rows}
            className={cx(
              'w-full resize-none rounded-2xl bg-white px-4 py-3.5 text-base text-ink outline-none transition placeholder:text-muted',
              fieldRingClass(Boolean(error)),
            )}
          />
          {counted && (
            <>
              <p id={`${control.id}-count`} className={cx('mt-1.5 text-right text-[13px] tabular-nums', full ? 'font-semibold text-coral-ink' : 'text-muted')}>
                {numbers.format(length)} / {numbers.format(max)} znakov
              </p>
              {/* Said once when the limit is reached (typing or pasting more does nothing then). */}
              <p aria-live="polite" className="sr-only">
                {full ? `Dosiahnutý limit ${numbers.format(max)} znakov.` : ''}
              </p>
            </>
          )}
        </>
      )}
    </Field>
  )
}
