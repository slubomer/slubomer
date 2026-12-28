/*
 * "Slovné základy" of a glossary term. The backend stores them as regex sources and the public
 * promise page joins them into a RegExp (`termsInTexts` in lib/promiseDetail.ts). The backend does
 * not check them, so this screen never lets an editor type a pattern:
 * - an editor writes word starts, one phrase per line ("rozpoč", "dlhov brzd");
 * - the screen builds the pattern the import builds (`stems_for` in glossary_import_service.py):
 *   the words of a phrase joined by `\p{L}*\s+` ("dlhov\p{L}*\s+brzd" → "dlhovej brzde");
 * - a word may only hold letters, digits and a hyphen, so nothing in it can act as regex syntax,
 *   and the first word needs 3 characters, so a stem can't match nearly every word.
 * The older seed data joins words with `\p{L}* ` (one space); those are shown as words too.
 * A line left as it was keeps its stored pattern exactly. A stored pattern in any other form
 * (made outside this screen) is shown as it is and kept unchanged; it can only be replaced.
 */

/** What the import puts between the word starts of one phrase. */
export const WORD_GLUE = '\\p{L}*\\s+'

export const STEMS_MAX = 10
export const STEM_LINE_MAX = 100
const FIRST_WORD_MIN = 3

const WORD = /^[\p{L}\d-]+$/u
/** `WORD_GLUE`, or the seed data's `\p{L}* `. */
const STORED_GLUE = /\\p\{L\}\*(?:\\s\+| )/

/** A stored pattern as word starts ("dlhov brzd"), or null when it isn't in that simple form. */
export function stemToText(pattern: string): string | null {
  const words = pattern.split(STORED_GLUE)
  return words.length > 0 && words.every(word => WORD.test(word)) ? words.join(' ') : null
}

/** The textarea text for stored stems: one line each (word starts, or the pattern as it is). */
export function stemsToText(stems: readonly string[]): string {
  return stems.map(stem => stemToText(stem) ?? stem).join('\n')
}

/** Word starts → the stored pattern. Only letters, digits and hyphens get here: nothing to escape. */
export function textToStem(line: string): string {
  return line.trim().toLowerCase().split(/\s+/).join(WORD_GLUE)
}

/** Why one line can't be a stem, or undefined when it can. */
export function stemLineError(line: string): string | undefined {
  const value = line.trim()
  if (value.length > STEM_LINE_MAX) return `Jeden riadok môže mať najviac ${STEM_LINE_MAX} znakov.`
  const words = value.split(/\s+/)
  if (!words.every(word => WORD.test(word))) return `„${value}“: len písmená, číslice a spojovník, slová oddeľ medzerou.`
  if ([...words[0]].length < FIRST_WORD_MIN) return `„${value}“: prvé slovo musí mať aspoň ${FIRST_WORD_MIN} znaky, inak by sa zvýrazňovalo priveľa slov.`
  return undefined
}

/**
 * The textarea → the stems to save, or the first problem. A line shown for a stored stem and left
 * as it was keeps that stem exactly; empty lines and repeats are dropped.
 */
export function parseStems(text: string, stored: readonly string[] = []): { stems: string[] } | { error: string } {
  const unchanged = new Map(stored.map(stem => [stemToText(stem) ?? stem, stem]))
  const stems: string[] = []
  for (const line of text.split('\n').map(item => item.trim()).filter(Boolean)) {
    const kept = unchanged.get(line)
    if (kept !== undefined) {
      if (!stems.includes(kept)) stems.push(kept)
      continue
    }
    const error = stemLineError(line)
    if (error) return { error }
    const stem = textToStem(line)
    if (!stems.includes(stem)) stems.push(stem)
  }
  if (stems.length > STEMS_MAX) return { error: `Najviac ${STEMS_MAX} slovných základov.` }
  return { stems }
}
