/**
 * Maps verdict values from the API onto the frontend verdict config
 * (`src/constants/verdicts.ts`).
 */
import { isVerdictKey, verdictKeys, type VerdictKey } from '../constants/verdicts'
import type { SubjectStats } from '../types/promise'
import type { ApiVerdictValue, OverviewStats, PromiseListItem, SubjectStatsOut, VerdictCounts, VerdictShort } from './types'

/**
 * Older backend (3 statuses, still on `main` before the 4-status backend is merged).
 * TODO: remove once every backend returns the 4 statuses.
 */
export const LEGACY_VERDICT_KEYS: Partial<Record<string, VerdictKey>> = {
  splneny: 'splnene',
  nesplneny: 'nesplnene',
  v_procese: 'ciastocne',
}

/**
 * Public verdict key for an API value, or `null` when it must not be shown:
 * no verdict yet, the AI-only `nedostatok_informacii`, or an unknown value.
 */
export function toVerdictKey(value: ApiVerdictValue | string | null | undefined): VerdictKey | null {
  if (!value) return null
  if (isVerdictKey(value)) return value
  return LEGACY_VERDICT_KEYS[value] ?? null
}

/** Public verdict key of a promise (`null` = not rated / not public). */
export function promiseVerdictKey(promise: Pick<PromiseListItem, 'verdict'>): VerdictKey | null {
  return toVerdictKey(promise.verdict?.value)
}

/** Verdict with a public key, or `null` – handy for VerdictBadge. */
export function publicVerdict(verdict: VerdictShort | null | undefined): (VerdictShort & { key: VerdictKey }) | null {
  const key = toVerdictKey(verdict?.value)
  return verdict && key ? { ...verdict, key } : null
}

/** Normalizes `by_verdict` to exactly the 4 public keys (legacy keys merged, others dropped). */
export function normalizeVerdictCounts(counts: VerdictCounts | null | undefined): Record<VerdictKey, number> {
  const result = Object.fromEntries(verdictKeys.map(key => [key, 0])) as Record<VerdictKey, number>
  for (const [value, count] of Object.entries(counts ?? {})) {
    const key = toVerdictKey(value)
    if (key && typeof count === 'number') result[key] += count
  }
  return result
}

/** `GET /stats/subjects` → data for VerdictDonutChart / VerdictBarChart. */
export function subjectStatsFromApi(rows: SubjectStatsOut[]): SubjectStats[] {
  return rows.map(row => ({
    subject: row.subject.short_name ?? row.subject.name,
    fullName: row.subject.name,
    total: row.total,
    ...normalizeVerdictCounts(row.by_verdict),
  }))
}

/** `GET /stats/overview` with normalized verdict counts. */
export function overviewFromApi(stats: OverviewStats): { total: number; unrated: number; byVerdict: Record<VerdictKey, number> } {
  return { total: stats.total, unrated: stats.unrated, byVerdict: normalizeVerdictCounts(stats.by_verdict) }
}
