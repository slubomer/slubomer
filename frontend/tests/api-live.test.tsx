/**
 * Optional check against a running backend. Skipped unless API_LIVE_URL is set:
 *   bash:        API_LIVE_URL=http://localhost:8000 npm test
 *   PowerShell:  $env:API_LIVE_URL='http://localhost:8000'; npm test
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApiClient } from '../src/api/client.ts'
import { checkHealth, createSlubomerApi } from '../src/api/endpoints.ts'
import { isApiError } from '../src/api/errors.ts'
import { normalizeVerdictCounts, subjectStatsFromApi } from '../src/api/verdicts.ts'
import { verdictKeys } from '../src/constants/verdicts.ts'

const origin = process.env.API_LIVE_URL?.replace(/\/+$/, '')
const skip = origin ? false : 'set API_LIVE_URL to run against a local backend'
const api = createSlubomerApi(createApiClient({ baseUrl: `${origin}/api/v1`, timeoutMs: 5000 }))

test('live: backend is healthy', { skip }, async () => {
  assert.deepEqual(await checkHealth(origin), { status: 'ok' })
})

test('live: catalog, stats and glossary have the expected shape', { skip }, async () => {
  const [subjects, categories, overview, bySubject, glossary] = await Promise.all([
    api.listSubjects(),
    api.listCategories(),
    api.getOverviewStats(),
    api.getSubjectStats(),
    api.listGlossaryTerms(),
  ])
  assert.ok(Array.isArray(subjects) && Array.isArray(categories) && Array.isArray(glossary))
  for (const subject of subjects) assert.equal(typeof subject.slug, 'string')
  assert.equal(typeof overview.total, 'number')
  assert.deepEqual(Object.keys(normalizeVerdictCounts(overview.by_verdict)), [...verdictKeys])
  assert.equal(subjectStatsFromApi(bySubject).length, bySubject.length)
  if (glossary[0]) assert.equal((await api.getGlossaryTerm(glossary[0].slug)).slug, glossary[0].slug)
})

test('live: promise list is a page; missing promise is a Slovak 404', { skip }, async () => {
  const page = await api.listPromises({ page: 1, page_size: 5 })
  assert.equal(page.page, 1)
  assert.equal(page.page_size, 5)
  assert.ok(Array.isArray(page.items))
  if (page.items[0]) assert.equal((await api.getPromise(page.items[0].slug)).slug, page.items[0].slug)

  await assert.rejects(api.getPromise('tento-slub-neexistuje'), (error: unknown) => isApiError(error) && error.isNotFound && error.message === 'Sľub sa nenašiel')
  await assert.rejects(api.listPromises({ page: 0 }), (error: unknown) => isApiError(error) && error.status === 422)
})
