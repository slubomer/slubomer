import { useId, type ReactNode } from 'react'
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
  className?: string
}

/**
 * Figma admin table (Správa systému → Používatelia): white card, muted column headers, rows
 * divided by lines. A real <table> with <caption> and column headers, so screen readers
 * read every cell with its column. On narrow screens it scrolls sideways inside its own
 * region, which can be focused and scrolled from the keyboard.
 */
export function DataTable<T>({
  caption,
  showCaption = false,
  columns,
  rows,
  rowKey,
  emptyText = 'Zatiaľ tu nič nie je.',
  minWidth = '640px',
  className,
}: DataTableProps<T>) {
  const captionId = useId()
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className={cx('overflow-x-auto rounded-3xl bg-white ring-1 ring-line', className)}
    >
      <table className="w-full border-collapse text-left text-[15px]" style={{ minWidth }}>
        <caption id={captionId} className={showCaption ? 'px-5 pt-5 text-left text-lg font-bold lg:px-6' : 'sr-only'}>
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-line">
            {columns.map(column => (
              <th
                key={column.key}
                scope="col"
                className={cx('px-5 py-4 text-sm font-semibold text-muted lg:first:pl-6 lg:last:pr-6', column.alignEnd && 'text-right', column.className)}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-5 py-8 text-center text-muted lg:px-6">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map(row => (
              <tr key={rowKey(row)} className="border-b border-line last:border-b-0">
                {columns.map(column => (
                  <td key={column.key} className={cx('px-5 py-4 align-middle lg:first:pl-6 lg:last:pr-6', column.alignEnd && 'text-right', column.className)}>
                    {column.cell(row)}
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
