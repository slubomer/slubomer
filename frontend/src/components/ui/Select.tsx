import type { ComponentProps } from 'react'
import { ChevronDownIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'
import { Field, fieldClass, type FieldLabelProps } from './Field'

export type SelectOption<V extends string = string> = { value: V; label: string }

export type SelectProps<V extends string = string> = Omit<ComponentProps<'select'>, 'size' | 'children' | 'value' | 'onChange'> &
  FieldLabelProps & {
    options: readonly SelectOption<V>[]
    value: V
    /** The chosen option's value (typed, no `event.target.value` casting at the call site). */
    onChange: (value: V) => void
    /** Classes for the <select> itself; `className` goes to the wrapper. */
    selectClassName?: string
  }

/**
 * Native select in the look of Input (same label, hint and error wiring), so it keeps the
 * system picker on phones and full keyboard support everywhere.
 */
export function Select<V extends string = string>({
  label,
  hideLabel,
  optional,
  hint,
  error,
  options,
  value,
  onChange,
  id,
  className,
  selectClassName,
  'aria-describedby': describedBy,
  ...rest
}: SelectProps<V>) {
  return (
    <Field label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} id={id} describedBy={describedBy} className={className}>
      {control => (
        <div className="relative">
          <select
            {...rest}
            {...control}
            value={value}
            onChange={event => onChange(event.target.value as V)}
            className={cx(fieldClass(Boolean(error)), 'cursor-pointer appearance-none pr-11', selectClassName)}
          >
            {options.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted" />
        </div>
      )}
    </Field>
  )
}
