import { ChevronDownIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'

export type PageSizeOption<V extends string | number> = { value: V; label: string }

export type PageSizeSelectProps<V extends string | number> = {
  value: V
  options: readonly PageSizeOption<V>[]
  onChange: (value: V) => void
  label?: string
  className?: string
}

/** Compact "Na stránke [20 ▾]" control next to a list's result count (public Sľuby list, admin tables). */
export function PageSizeSelect<V extends string | number>({ value, options, onChange, label = 'Na stránke', className }: PageSizeSelectProps<V>) {
  return (
    <label className={cx('flex shrink-0 items-center gap-2 text-sm text-muted', className)}>
      {label}
      {/* Own chevron instead of the browser arrow, so the spacing around it is ours. */}
      <span className="relative inline-flex">
        <select
          value={String(value)}
          onChange={event => {
            const picked = options.find(option => String(option.value) === event.target.value)
            if (picked) onChange(picked.value)
          }}
          className="h-10 cursor-pointer appearance-none rounded-xl bg-white pl-3 pr-9 text-sm font-semibold text-ink ring-1 ring-line transition hover:ring-brand/40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {options.map(option => (
            <option key={option.value} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink opacity-70" />
      </span>
    </label>
  )
}
