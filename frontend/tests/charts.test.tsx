import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { VerdictBarChart } from '../src/components/charts/VerdictBarChart.tsx'
import { subjectSummary, VerdictDonutChart } from '../src/components/charts/VerdictDonutChart.tsx'
import { fulfilledPercent, pluralPromises, statsBySubject, verdictTotals } from '../src/lib/stats.ts'
import { verdictKeys, verdictList } from '../src/constants/verdicts.ts'
import { mockPromises } from '../src/mocks/promises.ts'

const stats = statsBySubject(mockPromises)

test('mock data covers all subjects and all four verdicts', () => {
  assert.deepEqual(stats.map(s => s.subject), ['Subjekt A', 'Subjekt B', 'Subjekt C'])
  assert.equal(stats.reduce((sum, s) => sum + s.total, 0), mockPromises.length)
  const totals = verdictTotals(stats)
  for (const key of verdictKeys) assert.ok(totals[key] > 0, `no mock promise is ${key}`)
  for (const row of stats) assert.equal(verdictKeys.reduce((sum, key) => sum + row[key], 0), row.total)
})

test('stats helpers', () => {
  assert.equal(fulfilledPercent({ splnene: 1, total: 3 }), 33)
  assert.equal(fulfilledPercent({ splnene: 0, total: 0 }), 0)
  assert.equal(pluralPromises(1), '1 sľub')
  assert.equal(pluralPromises(3), '3 sľuby')
  assert.equal(pluralPromises(16), '16 sľubov')
})

test('donut chart exposes the numbers as text, not only as color', () => {
  const out = renderToStaticMarkup(<VerdictDonutChart stats={stats} />)
  assert.match(out, /Plnenie podľa strán/)
  assert.match(out, /<table class="sr-only">/)
  for (const verdict of verdictList) assert.ok(out.includes(verdict.label), verdict.label)
  for (const row of stats) assert.ok(out.includes(`${row.splnene} z ${row.total} splnených`))
  assert.match(subjectSummary(stats[0]), /^Subjekt A: \d+ splnených, \d+ čiastočne splnených, \d+ porušených, \d+ nesplnených$/)
})

test('bar chart shows legend, data table and summary cards', () => {
  const out = renderToStaticMarkup(<VerdictBarChart stats={stats} />)
  assert.match(out, /Splnené vs\. nesplnené/)
  assert.match(out, /NAJLEPŠIE PLNÍ/)
  assert.match(out, /NAJVIAC NESPLNENÝCH/)
  assert.match(out, /<caption>Splnené vs\. nesplnené<\/caption>/)
})

test('charts fall back to EmptyState without data', () => {
  assert.match(renderToStaticMarkup(<VerdictDonutChart stats={[]} />), /Zatiaľ nemáme dáta/)
  assert.match(renderToStaticMarkup(<VerdictBarChart stats={[]} />), /Zatiaľ nemáme dáta/)
})
