import { useId, useRef, type ComponentProps, type KeyboardEvent } from 'react'
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

export type SearchInputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'size'> & {
  value: string
  onChange: (value: string) => void
  /** Called after the field is cleared by the button or Escape. */
  onClear?: () => void
  /** Accessible name; the Figma design has no visible label. */
  label?: string
  clearLabel?: string
}

// Figma: search field on the "Sľuby" screen.
export function SearchInput({
  value,
  onChange,
  onClear,
  label = 'Hľadať sľub',
  clearLabel = 'Vymazať vyhľadávanie',
  placeholder = 'Názov sľubu alebo téma',
  id,
  className,
  onKeyDown,
  ...rest
}: SearchInputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const inputRef = useRef<HTMLInputElement>(null)

  const clear = () => {
    onChange('')
    onClear?.()
    inputRef.current?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event)
    if (event.key === 'Escape' && value && !event.defaultPrevented) {
      event.preventDefault()
      clear()
    }
  }

  return (
    <div
      role="search"
      className={cx(
        'flex h-13 items-center gap-2.5 rounded-2xl bg-white px-4 text-ink ring-1 ring-line transition focus-within:ring-2 focus-within:ring-brand lg:rounded-xl',
        className,
      )}
    >
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <MagnifyingGlassIcon className="size-5 shrink-0 text-muted" />
      <input
        {...rest}
        ref={inputRef}
        id={inputId}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={event => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          onClick={clear}
          aria-label={clearLabel}
          className="-mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-paper hover:text-ink"
        >
          <XMarkIcon className="size-5" />
        </button>
      )}
    </div>
  )
}
