import { useRef, type KeyboardEvent } from 'react'
import { CheckIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

export type FilterOption = {
  /** `null` = "all" (no filter). */
  value: string | null
  label: string
  hint?: string
  /** Color dot (verdicts); the label always carries the meaning too. */
  dotClass?: string
}

export type FilterOptionsProps = {
  label: string
  options: FilterOption[]
  selected: string | null
  onSelect: (value: string | null) => void
  /** Desktop dropdown style (smaller, no hints). */
  compact?: boolean
}

/**
 * Figma: FilterOptions – single choice as a radio group.
 * Arrow keys / Home / End move between options, Enter or Space picks one.
 */
export function FilterOptions({ label, options, selected, onSelect, compact = false }: FilterOptionsProps) {
  const listRef = useRef<HTMLUListElement>(null)

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? [])]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (index < 0) return
    const next = { ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1, Home: 0, End: buttons.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    buttons[(next + buttons.length) % buttons.length].focus()
  }

  return (
    <ul ref={listRef} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={compact ? 'flex flex-col gap-1 p-2' : 'flex flex-col gap-2'}>
      {options.map(option => {
        const on = selected === option.value
        return (
          <li key={option.value ?? 'all'} role="none">
            <button
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onSelect(option.value)}
              className={cx(
                'flex w-full items-center gap-3 text-left transition',
                compact ? 'min-h-11 rounded-lg px-3 py-2 hover:bg-paper' : 'min-h-14 rounded-2xl px-4 py-3',
                on ? 'bg-mint text-brand' : compact ? 'bg-white' : 'bg-paper',
              )}
            >
              {option.dotClass && <span aria-hidden="true" className={cx('size-3 shrink-0 rounded-full', option.dotClass)} />}
              <span className="min-w-0 flex-1">
                <span className={cx('block font-semibold text-ink', compact ? 'text-sm' : 'text-base')}>{option.label}</span>
                {option.hint && !compact && <span className="block text-[13px] text-muted">{option.hint}</span>}
              </span>
              {on && <CheckIcon aria-hidden="true" className="size-5 shrink-0 text-brand" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
