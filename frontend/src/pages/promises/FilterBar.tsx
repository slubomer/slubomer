import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDownIcon, XMarkIcon } from '@heroicons/react/20/solid'
import { FilterOptions, type FilterOption } from '../../components/ui/FilterOptions'
import { Sheet } from '../../components/ui/Sheet'
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery'
import { cx } from '../../lib/cx'
import type { PromiseFilterKey } from '../../lib/promiseFilters'

export type FilterDefinition = {
  key: PromiseFilterKey
  /** Text on the chip when nothing is selected, e.g. "Kto sľúbil". */
  chip: string
  /** Title of the sheet / name of the option group, e.g. "Kto sľúbil?". */
  title: string
  /** First option = no filter, e.g. "Všetky strany". */
  allLabel: string
  options: FilterOption[]
  /** Shown instead of the options while they cannot be loaded. */
  note?: string
}

export type FilterBarProps = {
  filters: FilterDefinition[]
  values: Record<PromiseFilterKey, string | null>
  onChange: (key: PromiseFilterKey, value: string | null) => void
  /** "Zrušiť filtre" at the end of the row; shown only while something is filtered. */
  onReset: () => void
  canReset: boolean
}

/** Figma Sľuby: four filter chips; dropdown on desktop, bottom sheet on phones. */
export function FilterBar({ filters, values, onChange, onReset, canReset }: FilterBarProps) {
  const [open, setOpen] = useState<PromiseFilterKey | null>(null)
  const desktop = useMediaQuery(DESKTOP_QUERY)
  const barRef = useRef<HTMLDivElement>(null)
  const idPrefix = useId()

  // Desktop dropdown: close on a click outside or Escape (focus goes back to its chip).
  useEffect(() => {
    if (!open || !desktop) return
    const onPointerDown = (event: PointerEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setOpen(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      document.getElementById(`${idPrefix}-${open}-chip`)?.focus()
      setOpen(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, desktop, idPrefix])

  // Move focus into the dropdown when it opens (selected option, or "all").
  useEffect(() => {
    if (!open || !desktop) return
    document.getElementById(`${idPrefix}-${open}-menu`)?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }, [open, desktop, idPrefix])

  const choose = (key: PromiseFilterKey, value: string | null) => {
    setOpen(null)
    if (desktop) document.getElementById(`${idPrefix}-${key}-chip`)?.focus()
    onChange(key, value)
  }

  const current = filters.find(filter => filter.key === open)
  const optionsFor = (filter: FilterDefinition): FilterOption[] => [{ value: null, label: filter.allLabel }, ...filter.options]

  return (
    <div
      ref={barRef}
      className={cx(
        'desktop-container -mt-1 flex gap-2 overflow-x-auto px-5 pb-3 [scrollbar-width:none] lg:mt-0 lg:grid lg:gap-3 lg:overflow-visible lg:px-0 lg:pt-7 lg:pb-5',
        // A fifth, narrow column only while "Zrušiť filtre" is shown.
        canReset ? 'lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]' : 'lg:grid-cols-4',
      )}
    >
      {filters.map(filter => {
        const value = values[filter.key]
        const selectedLabel = value ? (filter.options.find(option => option.value === value)?.label ?? value) : null
        const isOpen = open === filter.key
        return (
          <div key={filter.key} className="relative shrink-0 lg:shrink">
            <button
              id={`${idPrefix}-${filter.key}-chip`}
              type="button"
              onClick={() => setOpen(isOpen ? null : filter.key)}
              aria-expanded={isOpen}
              aria-haspopup={desktop ? 'true' : 'dialog'}
              aria-controls={isOpen && desktop ? `${idPrefix}-${filter.key}-menu` : undefined}
              aria-label={selectedLabel ? `${filter.chip}: ${selectedLabel}` : undefined}
              className={cx(
                'inline-flex h-10 w-full items-center gap-1 whitespace-nowrap rounded-full pl-4 pr-3 text-sm font-semibold transition lg:h-12 lg:justify-between lg:rounded-xl lg:px-4 lg:text-[15px]',
                selectedLabel ? 'bg-brand text-white ring-offset-2 ring-offset-paper hover:ring-2 hover:ring-brand/40' : 'bg-white text-ink ring-1 ring-line hover:ring-brand/40',
              )}
            >
              <span className="truncate">{selectedLabel ?? filter.chip}</span>
              <ChevronDownIcon aria-hidden="true" className={cx('size-4 shrink-0 opacity-70 transition', isOpen && 'rotate-180')} />
            </button>

            {isOpen && desktop && (
              <div
                id={`${idPrefix}-${filter.key}-menu`}
                className="absolute inset-x-0 top-[calc(100%+8px)] z-40 max-h-[360px] overflow-y-auto rounded-2xl bg-white p-1 shadow-panel ring-1 ring-line"
              >
                {filter.note ? (
                  <p className="px-3 py-2 text-sm text-muted">{filter.note}</p>
                ) : (
                  <FilterOptions label={filter.title} options={optionsFor(filter)} selected={value} onSelect={next => choose(filter.key, next)} compact />
                )}
              </div>
            )}
          </div>
        )
      })}

      {canReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-sm font-semibold text-brand ring-1 ring-line transition hover:ring-brand/40 lg:h-12 lg:rounded-xl lg:text-[15px]"
        >
          <XMarkIcon aria-hidden="true" className="size-4" />
          Zrušiť filtre
        </button>
      )}

      {!desktop && (
        <Sheet open={current !== undefined} onClose={() => setOpen(null)} title={current?.title ?? ''}>
          {current &&
            (current.note ? (
              <p className="text-sm text-muted">{current.note}</p>
            ) : (
              <FilterOptions label={current.title} options={optionsFor(current)} selected={values[current.key]} onSelect={next => choose(current.key, next)} />
            ))}
        </Sheet>
      )}
    </div>
  )
}
