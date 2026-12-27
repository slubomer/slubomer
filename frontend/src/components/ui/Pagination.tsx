import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid'
import { cx } from '../../lib/cx'
import { pageItems } from '../../lib/pagination'

export type PaginationProps = {
  page: number
  totalPages: number
  onChange: (page: number) => void
  /** ‹ and › right next to the page numbers, all centred (admin lists); by default they sit at the far edges. */
  centered?: boolean
  className?: string
}

const arrow =
  'flex size-11 items-center justify-center rounded-2xl bg-white text-ink ring-1 ring-line transition enabled:hover:ring-brand/40 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-35'

/** Figma: Paginator on the Sľuby screen – ‹ 1 … 4 5 6 … 10 ›. */
export function Pagination({ page, totalPages, onChange, centered = false, className }: PaginationProps) {
  if (totalPages <= 1) return null
  return (
    <nav aria-label="Stránkovanie" className={cx('flex items-center gap-2', centered ? 'justify-center sm:gap-3' : 'justify-between', className)}>
      <button type="button" className={arrow} onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Predchádzajúca strana">
        <ChevronLeftIcon className="size-5" />
      </button>
      <ol className="flex items-center gap-1.5">
        {pageItems(page, totalPages).map((item, index) =>
          item === 'gap' ? (
            <li key={`gap-${index}`} aria-hidden="true" className="w-6 text-center text-muted">
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                onClick={() => onChange(item)}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Strana ${item}`}
                className={cx(
                  'flex size-11 items-center justify-center rounded-2xl text-[15px] font-bold transition active:scale-95',
                  // Same hover border as the filter chips: a ring right on the button (no offset), others get a white tile with a ring.
                  item === page
                    ? 'bg-brand text-white shadow-brand hover:ring-2 hover:ring-brand/40'
                    : 'text-ink ring-1 ring-transparent hover:bg-white hover:ring-brand/40',
                )}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ol>
      <button type="button" className={arrow} onClick={() => onChange(page + 1)} disabled={page >= totalPages} aria-label="Ďalšia strana">
        <ChevronRightIcon className="size-5" />
      </button>
    </nav>
  )
}
