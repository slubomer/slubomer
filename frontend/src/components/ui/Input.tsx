import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Field, fieldClass, type FieldLabelProps } from './Field'

export type InputProps = Omit<ComponentProps<'input'>, 'size'> &
  FieldLabelProps & {
    /** Classes for the <input> itself; `className` goes to the wrapper. */
    inputClassName?: string
    /** Element at the right end of the field, e.g. a "show password" button. */
    trailing?: ReactNode
  }

// Figma: Objection form `field`.
export function Input({ label, hideLabel, optional, hint, error, id, className, inputClassName, trailing, 'aria-describedby': describedBy, ...rest }: InputProps) {
  return (
    <Field label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} id={id} describedBy={describedBy} className={className}>
      {control => (
        <div className={trailing !== undefined ? 'relative' : undefined}>
          <input {...rest} {...control} className={cx(fieldClass(Boolean(error)), trailing !== undefined && 'pr-13', inputClassName)} />
          {trailing !== undefined && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
        </div>
      )}
    </Field>
  )
}
