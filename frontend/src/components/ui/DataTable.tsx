import { useId, type CSSProperties, type ReactNode } from 'react'
import { cx } from '../../lib/cx'

export type DataTableColumn<T> = {
  /** Unique within the table (React key). */
  key: string
  header: string
  cell: (row: T) => ReactNode
  /** Right-aligned column, e.g. a status or numbers. */
  alignEnd?: boolean
  /** Extra classes for the column's cells (e.g. a width). */
  className?: string
  /** In the phone card: the card's title, shown without its column name. */
  primary?: boolean
}

export type DataTableProps<T> = {
  /** What the table lists – its <caption> and the name of the scroll region. */
  caption: string
  /** Shows the caption above the table instead of keeping it for screen readers only. */
  showCaption?: boolean
  columns: readonly DataTableColumn<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string | number
  /** Text of the single row shown when `rows` is empty. */
  emptyText?: string
  /** Narrowest width before the table scrolls sideways (small phones). */
  minWidth?: string
  /** On phones each row becomes a card with the column names as labels, instead of scrolling sideways. */
  stackOnMobile?: boolean
  /** New rows are on their way (the old ones stay visible, dimmed). */
  busy?: boolean
  className?: string
}

/**
 * Figma admin table (Správa systému → Používatelia): white card, muted column headers, rows
 * divided by lines. A real <table> with <caption> and column headers, so screen readers
 * read every cell with its column.
 *
 * On narrow screens it either scrolls sideways inside its own region (focusable, so the
 * keyboard can scroll it) or, with `stackOnMobile`, shows each row as a card. The cards change
 * only the CSS display; the explicit table roles keep it a table for screen readers.
 */
export function DataTable<T>({
  caption,
  showCaption = false,
  columns,
  rows,
  rowKey,
  emptyText = 'Zatiaľ tu nič nie je.',
  minWidth = '640px',
  stackOnMobile = false,
  busy = false,
  className,
}: DataTableProps<T>) {
  const captionId = useId()
  const stack = stackOnMobile
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      aria-busy={busy || undefined}
      tabIndex={stack ? undefined : 0}
      className={cx('rounded-3xl bg-white ring-1 ring-line transition-opacity', stack ? 'md:overflow-x-auto' : 'overflow-x-auto', busy && 'opacity-60', className)}
    >
      <table
        role="table"
        className={cx('w-full border-collapse text-left text-[15px]', stack ? 'max-md:block md:min-w-(--table-min)' : 'min-w-(--table-min)')}
        style={{ '--table-min': minWidth } as CSSProperties}
      >
        <caption id={captionId} className={showCaption ? 'px-5 pt-5 text-left text-lg font-bold lg:px-6' : 'sr-only'}>
          {caption}
        </caption>
        <thead role="rowgroup" className={cx(stack && 'max-md:sr-only')}>
          <tr role="row" className="border-b border-line">
            {columns.map(column => (
              <th
                key={column.key}
                role="columnheader"
                scope="col"
                // A column name stays on one line ("Stav verdiktu"); the cells below may wrap.
                className={cx('px-5 py-4 text-sm font-semibold whitespace-nowrap text-muted lg:first:pl-6 lg:last:pr-6', column.alignEnd && 'text-right', column.className)}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className={cx(stack && 'max-md:block')}>
          {rows.length === 0 ? (
            <tr role="row" className={cx(stack && 'max-md:block')}>
              <td role="cell" colSpan={columns.length} className={cx('px-5 py-8 text-center text-muted lg:px-6', stack && 'max-md:block')}>
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map(row => (
              <tr key={rowKey(row)} role="row" className={cx('border-b border-line last:border-b-0', stack && 'max-md:flex max-md:flex-col max-md:gap-2 max-md:px-5 max-md:py-4')}>
                {columns.map(column => (
                  <td
                    key={column.key}
                    role="cell"
                    className={cx(
                      'px-5 py-4 align-middle lg:first:pl-6 lg:last:pr-6',
                      column.alignEnd && 'text-right',
                      column.className,
                      stack && 'max-md:flex max-md:min-w-0 max-md:items-baseline max-md:gap-3 max-md:p-0 max-md:text-left',
                    )}
                  >
                    {stack && !column.primary && (
                      // The cell is already announced with its column header; this label is only visual.
                      <span aria-hidden="true" className="w-28 shrink-0 text-[13px] font-semibold text-muted md:hidden">
                        {column.header}
                      </span>
                    )}
                    <span className={cx(stack && 'max-md:min-w-0 max-md:flex-1')}>{column.cell(row)}</span>
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
