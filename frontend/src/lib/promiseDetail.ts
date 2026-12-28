import type { DocumentKind, GlossaryTermOut } from '../api/types'

/** Slovak names of document kinds (backend `DocumentKind`). */
export const documentKindLabels: Record<DocumentKind, string> = {
  program: 'Volebný program',
  zakon: 'Zákon',
  uznesenie: 'Uznesenie vlády',
  rozpocet: 'Štátny rozpočet',
  zmluva: 'Zmluva',
  tender: 'Verejné obstarávanie',
  hlasovanie: 'Hlasovanie v NR SR',
  web: 'Webový zdroj',
  ine: 'Iný dokument',
}

/** `2026-11-07T12:00:00Z` → `7. 11. 2026`; empty for missing or invalid dates. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('sk-SK', { day: 'numeric', month: 'numeric', year: 'numeric' })
}

const escapeRegExp = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')

/**
 * The pattern that finds a glossary term in a text (see `termsInTexts`), or null when its stems
 * are broken – a broken stem from the API must not break the page.
 */
export function termPattern(term: Pick<GlossaryTermOut, 'name' | 'stems'>): RegExp | null {
  try {
    return term.stems.length > 0
      ? new RegExp(`(?<!\\p{L})(?:${term.stems.join('|')})\\p{L}*`, 'iu')
      : new RegExp(`(?<![\\p{L}\\d])${escapeRegExp(term.name.replace(/\s*\(.*?\)/g, ''))}(?![\\p{L}\\d])`, 'u')
  } catch {
    return null
  }
}

/**
 * Glossary terms that appear in the given texts, in order of first appearance.
 * Each term's `stems` are word starts (regex sources) that also match inflected forms,
 * as in the Figma prototype (e.g. "rozpoč" → rozpočet, rozpočte…). A term without stems
 * is an abbreviation: only the exact name counts, so "VO" doesn't match the word "vo".
 * A note in brackets is not part of it: "SP (stavebné povolenie)" → "SP".
 */
export function termsInTexts(terms: GlossaryTermOut[], ...texts: (string | null | undefined)[]): GlossaryTermOut[] {
  const text = texts.filter(Boolean).join(' \n ')
  const found: { term: GlossaryTermOut; index: number }[] = []
  for (const term of terms) {
    const pattern = termPattern(term)
    if (!pattern) continue
    const match = pattern.exec(text)
    if (match) found.push({ term, index: match.index })
  }
  return found.sort((a, b) => a.index - b.index).map(entry => entry.term)
}
