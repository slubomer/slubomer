/** Lower case without diacritics, so "rozpocet" finds "Rozpočet". */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/**
 * Does `text` contain every word of `query`, in any order, ignoring case and diacritics?
 * Plain `includes`: the query is never turned into a RegExp, so any character is just text.
 */
export function matchesAllWords(text: string, query: string): boolean {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const folded = foldText(text)
  return words.every(word => folded.includes(word))
}

/** Longest search text kept from the address or the field; anything longer is cut, so a crafted link can't make the browser match thousands of words. */
export const SEARCH_MAX_LENGTH = 200

/** A search text as the list uses it: trimmed and at most `SEARCH_MAX_LENGTH` characters. */
export function cleanSearchQuery(text: string | null | undefined): string {
  return (text ?? '').trim().slice(0, SEARCH_MAX_LENGTH).trim()
}
