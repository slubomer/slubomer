import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isVerdictKey, verdictKeys, verdictList, verdicts } from '../src/constants/verdicts.ts'

test('defines exactly the four public verdicts with Slovak labels in backend order', () => {
  assert.deepEqual([...verdictKeys], ['splnene', 'ciastocne', 'porusene', 'nesplnene'])
  assert.deepEqual(verdictList.map(v => v.label), ['Splnený', 'Čiastočne splnený', 'Porušený', 'Nesplnený'])
})

test('every verdict has text, color and icon (never color only)', () => {
  for (const key of verdictKeys) {
    const v = verdicts[key]
    assert.equal(v.key, key)
    assert.ok(v.label.length > 0)
    assert.ok(v.description.length > 0)
    assert.match(v.textClass, /^text-/)
    assert.match(v.softBgClass, /^bg-.*-soft$/)
    assert.match(v.solidBgClass, /^bg-/)
    assert.match(v.chartColor, /^var\(--color-/)
    assert.ok(v.icon)
  }
  // Each verdict has its own color and icon.
  assert.equal(new Set(verdictList.map(v => v.softBgClass)).size, verdictKeys.length)
  assert.equal(new Set(verdictList.map(v => v.chartColor)).size, verdictKeys.length)
  assert.equal(new Set(verdictList.map(v => v.icon)).size, verdictKeys.length)
})

test('isVerdictKey accepts public values only', () => {
  for (const key of verdictKeys) assert.ok(isVerdictKey(key))
  assert.equal(isVerdictKey('nedostatok_informacii'), false)
  assert.equal(isVerdictKey('v_procese'), false)
  assert.equal(isVerdictKey(undefined), false)
})
