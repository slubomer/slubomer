/*
 * The A–Z index of Slovník pojmov. Letters follow the Slovak alphabet as dictionaries group it:
 * Č, CH, Š and Ž have their own place; Á, Ä, Ď, Ľ, Ô… stay with their base letter.
 * Anything that doesn't start with a letter (a digit, a quote) goes under "#".
 */
export const GLOSSARY_LETTERS = [
  'A', 'B', 'C', 'Č', 'D', 'E', 'F', 'G', 'H', 'CH', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'Š', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'Ž', '#',
] as const

export type GlossaryLetter = (typeof GLOSSARY_LETTERS)[number]

const OWN_PLACE = new Set(['Č', 'Š', 'Ž'])
const collator = new Intl.Collator('sk', { sensitivity: 'base', numeric: true })

/** The index letter a term is listed under. */
export function termInitial(name: string): GlossaryLetter {
  const upper = name.trim().toLocaleUpperCase('sk')
  if (upper.startsWith('CH')) return 'CH'
  const first = upper.charAt(0)
  if (OWN_PLACE.has(first)) return first as GlossaryLetter
  const base = first.normalize('NFD').charAt(0)
  return /^[A-Z]$/.test(base) ? (base as GlossaryLetter) : '#'
}

export type GlossaryLetterGroup<T> = { letter: GlossaryLetter; terms: T[] }

/** The terms by index letter, in alphabet order, each group sorted the Slovak way. Empty letters are left out. */
export function groupByInitial<T extends { name: string }>(terms: readonly T[]): GlossaryLetterGroup<T>[] {
  const byLetter = new Map<GlossaryLetter, T[]>()
  for (const term of terms) {
    const letter = termInitial(term.name)
    byLetter.set(letter, [...(byLetter.get(letter) ?? []), term])
  }
  return GLOSSARY_LETTERS.filter(letter => byLetter.has(letter)).map(letter => ({
    letter,
    terms: byLetter.get(letter)!.sort((a, b) => collator.compare(a.name, b.name)),
  }))
}

/** The id of a letter's section in the list, for the index buttons. */
export function letterSectionId(letter: GlossaryLetter): string {
  return `slovnik-pismeno-${letter === '#' ? 'ine' : letter.toLowerCase()}`
}
