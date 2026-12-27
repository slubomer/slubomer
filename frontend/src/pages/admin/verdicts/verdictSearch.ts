import type { VerdictQueueItem } from '../../../api/admin'
import { verdictStates } from '../../../constants/promiseStates'
import { formatDateTime } from '../../../lib/dates'
import { verdictValueLabel } from './VerdictLabels'

/*
 * Text search in the verdict list. `GET /admin/verdicts` has no text parameter, so the list
 * loads every verdict that passes the other filters and searches them here.
 *
 * The query is only data: it is never sent to the backend, never built into a RegExp (plain
 * `includes`), and React prints it as text. In the URL it goes through URLSearchParams, so
 * `&`, `#` or `=` in it can't add or change other filters.
 */

/** The longest query (field and URL): a crafted link can't make the browser match thousands of words. */
export const SEARCH_MAX_LENGTH = 200

/** The query as the list uses it: trimmed and cut to `SEARCH_MAX_LENGTH`. */
export function cleanSearchQuery(text: string): string {
  return text.trim().slice(0, SEARCH_MAX_LENGTH).trim()
}

/** Lower case without diacritics, so "ciastocne" finds "Čiastočne splnený". */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Everything a row shows (and the raw values behind it), as one searchable text. */
export function verdictSearchText(item: VerdictQueueItem): string {
  const percent = item.confidence !== null ? `${Math.round(item.confidence * 100)} %` : ''
  return foldText(
    [
      item.promise.title,
      item.promise.slug,
      item.promise.subject.name,
      item.promise.subject.short_name ?? '',
      verdictValueLabel(item.value),
      item.value,
      verdictStates[item.state].label,
      item.explanation,
      `verzia ${item.version}`,
      item.verified ? 'Overený politológom' : 'Neoverený',
      item.ai_generated ? `AI Hodnotenie AI ${percent}` : 'Redakcia',
      item.published_at ? `Áno Zverejnený ${formatDateTime(item.published_at)}` : 'Nie Nezverejnený',
    ].join(' '),
  )
}

/** Does the row contain every word of the query (in any attribute, any order)? */
export function matchesVerdictSearch(item: VerdictQueueItem, query: string): boolean {
  const words = foldText(cleanSearchQuery(query)).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = verdictSearchText(item)
  return words.every(word => text.includes(word))
}
