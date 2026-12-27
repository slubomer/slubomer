import type { PromiseState, VerdictState } from '../api/admin'
import type { BadgeTone } from '../components/ui/Badge'

/** Editorial states of a promise (backend `PromiseState`), with the chip shown in the admin area. */
export const promiseStates: Record<PromiseState, { label: string; tone: BadgeTone; hint: string }> = {
  navrh: { label: 'Návrh', tone: 'warning', hint: 'Verejnosť ho zatiaľ nevidí.' },
  schvaleny: { label: 'Schválený', tone: 'brand', hint: 'Zobrazuje sa na verejnom webe.' },
  zamietnuty: { label: 'Zamietnutý', tone: 'danger', hint: 'Skrytý pred verejnosťou, ostáva v archíve.' },
}

export const promiseStateList = (Object.keys(promiseStates) as PromiseState[]).map(key => ({ key, ...promiseStates[key] }))

/**
 * Review states of a verdict version (backend `VerdictState`). "Návrh verdiktu", not just "Návrh":
 * a promise has a draft state too, and an approved promise can have a draft verdict.
 */
export const verdictStates: Record<VerdictState, { label: string; tone: BadgeTone }> = {
  navrh: { label: 'Návrh verdiktu', tone: 'warning' },
  vrateny: { label: 'Vrátený', tone: 'danger' },
  publikovany: { label: 'Zverejnený', tone: 'brand' },
  nahradeny: { label: 'Nahradený', tone: 'neutral' },
}
