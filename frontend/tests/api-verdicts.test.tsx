import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeVerdictCounts, overviewFromApi, promiseVerdictKey, publicVerdict, subjectStatsFromApi, toVerdictKey } from '../src/api/verdicts.ts'
import type { SubjectStatsOut } from '../src/api/types.ts'
import { verdictKeys, verdicts } from '../src/constants/verdicts.ts'

test('the 4 public API values map 1:1 onto the verdict config', () => {
  for (const key of verdictKeys) {
    assert.equal(toVerdictKey(key), key)
    assert.ok(verdicts[toVerdictKey(key)!].label)
  }
})

test('values that must not be shown map to null', () => {
  assert.equal(toVerdictKey('nedostatok_informacii'), null)
  assert.equal(toVerdictKey(null), null)
  assert.equal(toVerdictKey(undefined), null)
  assert.equal(toVerdictKey('neznamy_stav'), null)
  assert.equal(promiseVerdictKey({ verdict: null }), null)
  assert.equal(publicVerdict({ value: 'nedostatok_informacii', explanation: '', published_at: null }), null)
})

test('the older 3-status backend is still understood', () => {
  assert.equal(toVerdictKey('splneny'), 'splnene')
  assert.equal(toVerdictKey('nesplneny'), 'nesplnene')
  assert.equal(toVerdictKey('v_procese'), 'ciastocne')
})

test('publicVerdict keeps the API fields and adds the config key', () => {
  const verdict = publicVerdict({ value: 'porusene', explanation: 'Poslanci strany hlasovali proti.', published_at: '2026-11-01T10:00:00Z', ai_generated: true, verified: false })
  assert.equal(verdict?.key, 'porusene')
  assert.equal(verdict?.explanation, 'Poslanci strany hlasovali proti.')
  assert.equal(verdict?.ai_generated, true)
})

test('verdict counts are normalized to exactly the 4 public keys', () => {
  assert.deepEqual(normalizeVerdictCounts({ splnene: 2, ciastocne: 1, porusene: 0, nesplnene: 7 }), { splnene: 2, ciastocne: 1, porusene: 0, nesplnene: 7 })
  // old backend keys are merged in, internal values dropped
  assert.deepEqual(normalizeVerdictCounts({ splneny: 1, nesplneny: 2, v_procese: 3, nedostatok_informacii: 9 }), { splnene: 1, ciastocne: 3, porusene: 0, nesplnene: 2 })
  assert.deepEqual(normalizeVerdictCounts(undefined), { splnene: 0, ciastocne: 0, porusene: 0, nesplnene: 0 })
})

test('stats from the API feed the charts directly', () => {
  const rows: SubjectStatsOut[] = [
    { subject: { slug: 'smer', name: 'SMER – slovenská sociálna demokracia', short_name: 'SMER' }, total: 5, by_verdict: { splnene: 1, ciastocne: 1, porusene: 1, nesplnene: 2 }, unrated: 0 },
    { subject: { slug: 'kdh', name: 'Kresťanskodemokratické hnutie', short_name: null }, total: 2, by_verdict: { splnene: 2 }, unrated: 0 },
  ]
  assert.deepEqual(subjectStatsFromApi(rows), [
    { subject: 'SMER', fullName: 'SMER – slovenská sociálna demokracia', total: 5, splnene: 1, ciastocne: 1, porusene: 1, nesplnene: 2 },
    { subject: 'Kresťanskodemokratické hnutie', fullName: 'Kresťanskodemokratické hnutie', total: 2, splnene: 2, ciastocne: 0, porusene: 0, nesplnene: 0 },
  ])
  assert.deepEqual(overviewFromApi({ total: 7, unrated: 1, by_verdict: { splnene: 3 } }), {
    total: 7,
    unrated: 1,
    byVerdict: { splnene: 3, ciastocne: 0, porusene: 0, nesplnene: 0 },
  })
})
