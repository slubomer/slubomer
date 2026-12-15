import { useId, type ComponentProps } from 'react'
import { CheckIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'checked' | 'onChange' | 'size'> & {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}

/**
 * A native checkbox (keyboard and screen readers work as usual) drawn in the app's style,
 * with the whole label clickable and at least 44 px tall.
 */
export function Checkbox({ label, checked, onChange, hint, id, className, disabled, ...rest }: CheckboxProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const hintId = hint ? `${inputId}-hint` : undefined
  return (
    <div className={className}>
      <label htmlFor={inputId} className={cx('inline-flex min-h-11 items-center gap-3 text-[15px] font-semibold text-ink', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}>
        <span className="relative flex size-6 shrink-0">
          <input
            {...rest}
            id={inputId}
            type="checkbox"
            checked={checked}
            disabled={disabled}
            aria-describedby={hintId}
            onChange={event => onChange(event.target.checked)}
            className="peer size-6 cursor-[inherit] appearance-none rounded-lg bg-white ring-[1.5px] ring-muted transition checked:bg-brand checked:ring-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          <CheckIcon aria-hidden="true" className="pointer-events-none absolute inset-0.5 hidden size-5 text-white peer-checked:block" />
        </span>
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mt-1 pl-9 text-[13px] text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
