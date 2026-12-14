// Formatters are created once: building an Intl.DateTimeFormat is far slower than using one.
const dateTime = new Intl.DateTimeFormat('sk-SK', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Bratislava',
})

/**
 * Date and time of an API timestamp in Slovak, in Slovak time, e.g. "12. 12. 2026 10:15".
 * `empty` is shown when there is no value, a dash when the value is not a date.
 */
export function formatDateTime(value: string | null | undefined, empty = '–'): string {
  if (!value) return empty
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '–' : dateTime.format(date)
}
