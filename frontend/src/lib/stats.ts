import { promiseVerdictKey } from '../api/verdicts'
import { verdictKeys, type VerdictKey } from '../constants/verdicts'
import type { PromiseListItem, SubjectStats } from '../types/promise'

function emptyCounts(): Record<VerdictKey, number> {
  return Object.fromEntries(verdictKeys.map(key => [key, 0])) as Record<VerdictKey, number>
}

/** Counts published verdicts per political subject, sorted by subject name (Slovak collation). */
export function statsBySubject(promises: PromiseListItem[]): SubjectStats[] {
  const bySubject = new Map<string, SubjectStats>()
  for (const promise of promises) {
    const name = promise.subject.name
    const stats = bySubject.get(name) ?? { subject: name, total: 0, ...emptyCounts() }
    stats.total += 1
    const key = promiseVerdictKey(promise)
    if (key) stats[key] += 1
    bySubject.set(name, stats)
  }
  return [...bySubject.values()].sort((a, b) => a.subject.localeCompare(b.subject, 'sk'))
}

/** Sum of each verdict across all subjects. */
export function verdictTotals(stats: SubjectStats[]): Record<VerdictKey, number> {
  const totals = emptyCounts()
  for (const row of stats) for (const key of verdictKeys) totals[key] += row[key]
  return totals
}

export function fulfilledPercent(stats: Pick<SubjectStats, 'splnene' | 'total'>): number {
  return stats.total ? Math.round((stats.splnene / stats.total) * 100) : 0
}

/** Slovak plural of "sľub": 1 sľub, 2–4 sľuby, 5+ sľubov. */
export function pluralPromises(count: number): string {
  const word = count === 1 ? 'sľub' : count >= 2 && count <= 4 ? 'sľuby' : 'sľubov'
  return `${count} ${word}`
}
