import type { ComponentProps } from 'react'
import { cx } from '../../lib/cx'
import { Field, fieldRingClass, type FieldLabelProps } from './Field'

export type TextareaProps = ComponentProps<'textarea'> & FieldLabelProps

/** Multi-line twin of Input (Figma Objection form): label, hint, error wired to the field. */
export function Textarea({ label, hideLabel, optional, hint, error, id, className, rows = 4, 'aria-describedby': describedBy, ...rest }: TextareaProps) {
  return (
    <Field label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} id={id} describedBy={describedBy} className={className}>
      {control => (
        <textarea
          {...rest}
          {...control}
          rows={rows}
          className={cx(
            'w-full resize-none rounded-2xl bg-white px-4 py-3.5 text-base text-ink outline-none transition placeholder:text-muted',
            fieldRingClass(Boolean(error)),
          )}
        />
      )}
    </Field>
  )
}
