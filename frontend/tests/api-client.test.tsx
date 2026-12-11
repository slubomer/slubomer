import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildUrl, createApiClient } from '../src/api/client.ts'
import { API_PREFIX, resolveApiBaseUrl } from '../src/api/config.ts'
import { checkHealth, createSlubomerApi } from '../src/api/endpoints.ts'
import { ApiError, errorMessages, isAbortError, isApiError } from '../src/api/errors.ts'

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>

function fakeFetch(handler: Handler) {
  const calls: { url: string; init: RequestInit }[] = []
  const fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input)
    calls.push({ url, init })
    return handler(url, init)
  }) as typeof globalThis.fetch
  return { fetch, calls }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Never answers; rejects like the real fetch when the request is (or already was) aborted. */
const hanging: Handler = (_url, init) =>
  new Promise((_resolve, reject) => {
    const abort = () => reject(new DOMException('The operation was aborted.', 'AbortError'))
    if (init.signal?.aborted) return abort()
    init.signal?.addEventListener('abort', abort)
  })

async function rejectsWith(promise: Promise<unknown>, check: (error: ApiError) => void) {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(isApiError(error), `expected ApiError, got ${String(error)}`)
    check(error)
    return true
  })
}

// --- configuration -------------------------------------------------------------

test('base URL comes from VITE_API_URL and always ends with /api/v1', () => {
  assert.equal(resolveApiBaseUrl(undefined), API_PREFIX)
  assert.equal(resolveApiBaseUrl(''), '/api/v1')
  assert.equal(resolveApiBaseUrl('https://api.example.sk'), 'https://api.example.sk/api/v1')
  assert.equal(resolveApiBaseUrl(' https://api.example.sk/ '), 'https://api.example.sk/api/v1')
})

test('buildUrl joins paths and skips empty query values', () => {
  assert.equal(buildUrl('/api/v1/', 'promises'), '/api/v1/promises')
  assert.equal(
    buildUrl('/api/v1', '/promises', { q: 'škola a dane', page: 2, verified: false, subject: undefined, category: null, type: '' }),
    '/api/v1/promises?q=%C5%A1kola+a+dane&page=2&verified=false',
  )
})

// --- successful requests --------------------------------------------------------

test('GET sends JSON Accept header without cookies and returns the parsed body', async () => {
  const { fetch, calls } = fakeFetch(() => json([{ slug: 'smer', name: 'SMER', short_name: null, promise_count: 3 }]))
  const api = createSlubomerApi(createApiClient({ baseUrl: 'http://backend/api/v1', fetch }))

  const subjects = await api.listSubjects()

  assert.equal(subjects[0].slug, 'smer')
  assert.equal(calls[0].url, 'http://backend/api/v1/subjects')
  assert.equal(calls[0].init.method, 'GET')
  assert.equal(calls[0].init.credentials, 'omit')
  assert.deepEqual(calls[0].init.headers, { Accept: 'application/json' })
})

test('every public endpoint calls the right path', async () => {
  const { fetch, calls } = fakeFetch(() => json({}))
  const api = createSlubomerApi(createApiClient({ baseUrl: '/api/v1', fetch }))

  await api.listPromises({ q: 'dane', subject: 'smer', verdict: 'porusene', verified: true, sort: 'title', page: 3, page_size: 50 })
  await api.getPromise('zvysime platy/učiteľov')
  await api.listSubjects()
  await api.listCategories()
  await api.getOverviewStats()
  await api.getSubjectStats()
  await api.listGlossaryTerms()
  await api.getGlossaryTerm('verejne-obstaravanie')
  await checkHealth('http://backend', { fetch })

  assert.deepEqual(
    calls.map(call => call.url),
    [
      '/api/v1/promises?q=dane&subject=smer&verdict=porusene&verified=true&sort=title&page=3&page_size=50',
      '/api/v1/promises/zvysime%20platy%2Fu%C4%8Dite%C4%BEov',
      '/api/v1/subjects',
      '/api/v1/categories',
      '/api/v1/stats/overview',
      '/api/v1/stats/subjects',
      '/api/v1/glossary',
      '/api/v1/glossary/verejne-obstaravanie',
      'http://backend/health',
    ],
  )
})

test('an empty 2xx body resolves to undefined', async () => {
  const { fetch } = fakeFetch(() => new Response(null, { status: 204 }))
  assert.equal(await createApiClient({ fetch }).get('/x'), undefined)
})

// --- HTTP errors ----------------------------------------------------------------

test('404 uses the Slovak detail from FastAPI', async () => {
  const { fetch } = fakeFetch(() => json({ detail: 'Sľub sa nenašiel' }, 404))
  await rejectsWith(createSlubomerApi(createApiClient({ fetch })).getPromise('neexistuje'), error => {
    assert.equal(error.kind, 'http')
    assert.equal(error.status, 404)
    assert.equal(error.message, 'Sľub sa nenašiel')
    assert.equal(error.detail, 'Sľub sa nenašiel')
    assert.ok(error.isNotFound)
    assert.equal(error.isRetryable, false)
  })
})

test('422 validation errors keep the detail list but show a friendly message', async () => {
  const detail = [{ type: 'greater_than_equal', loc: ['query', 'page'], msg: 'Input should be greater than or equal to 1' }]
  const { fetch } = fakeFetch(() => json({ detail }, 422))
  await rejectsWith(createApiClient({ fetch }).get('/promises', { query: { page: 0 } }), error => {
    assert.equal(error.status, 422)
    assert.equal(error.message, errorMessages.badRequest)
    assert.deepEqual(error.detail, detail)
  })
})

test('5xx errors are retryable, even when the body is not JSON', async () => {
  const { fetch } = fakeFetch(() => new Response('<html>Bad Gateway</html>', { status: 502 }))
  await rejectsWith(createApiClient({ fetch }).get('/stats/overview'), error => {
    assert.equal(error.status, 502)
    assert.equal(error.message, errorMessages.unavailable)
    assert.ok(error.isRetryable)
  })

  const { fetch: fetch500 } = fakeFetch(() => json({ detail: 'Internal Server Error' }, 500))
  await rejectsWith(createApiClient({ fetch: fetch500 }).get('/x'), error => {
    assert.equal(error.message, errorMessages.server)
  })
})

test('401, 403 and 429 get their own Slovak messages; the backend detail stays available', async () => {
  const cases = [
    [401, errorMessages.unauthorized],
    [403, errorMessages.forbidden],
    [429, errorMessages.tooManyRequests],
  ] as const
  for (const [status, message] of cases) {
    const { fetch } = fakeFetch(() => json({ detail: 'Prihlás sa' }, status))
    await rejectsWith(createApiClient({ fetch }).get('/x'), error => {
      assert.equal(error.status, status)
      assert.equal(error.message, message)
      assert.equal(error.detailText, 'Prihlás sa')
      assert.equal(error.isUnauthorized, status === 401)
    })
  }
})

test('other 4xx get a generic message', async () => {
  const { fetch } = fakeFetch(() => json({ detail: 'Conflict' }, 409))
  await rejectsWith(createApiClient({ fetch }).get('/x'), error => {
    assert.equal(error.status, 409)
    assert.equal(error.message, errorMessages.other)
  })
})

test('POST sends a JSON body; the auth client sends the session cookie', async () => {
  const { fetch, calls } = fakeFetch(() => json({ ok: true }))
  await createApiClient({ baseUrl: '/api/v1', fetch, credentials: 'include' }).post('/auth/login', { email: 'a@b.sk' })
  assert.equal(calls[0].url, '/api/v1/auth/login')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.credentials, 'include')
  assert.equal(calls[0].init.body, '{"email":"a@b.sk"}')
  assert.equal((calls[0].init.headers as Record<string, string>)['Content-Type'], 'application/json')

  // Without a body: no Content-Type, and the public client keeps cookies off.
  await createApiClient({ baseUrl: '/api/v1', fetch }).post('/auth/logout')
  assert.equal(calls[1].init.body, undefined)
  assert.equal((calls[1].init.headers as Record<string, string>)['Content-Type'], undefined)
  assert.equal(calls[1].init.credentials, 'omit')
})

// --- transport errors -----------------------------------------------------------

test('network failure becomes a retryable "network" error', async () => {
  const { fetch } = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')))
  await rejectsWith(createApiClient({ fetch }).get('/subjects'), error => {
    assert.equal(error.kind, 'network')
    assert.equal(error.status, 0)
    assert.equal(error.message, errorMessages.network)
    assert.ok(error.cause instanceof TypeError)
    assert.ok(error.isRetryable)
  })
})

test('a slow server hits the timeout', async () => {
  const { fetch } = fakeFetch(hanging)
  await rejectsWith(createApiClient({ fetch, timeoutMs: 20 }).get('/subjects'), error => {
    assert.equal(error.kind, 'timeout')
    assert.equal(error.message, errorMessages.timeout)
    assert.ok(error.isRetryable)
  })
})

test('per-request timeout overrides the client default', async () => {
  const { fetch } = fakeFetch(hanging)
  await rejectsWith(createApiClient({ fetch, timeoutMs: 60_000 }).get('/subjects', { timeoutMs: 10 }), error => {
    assert.equal(error.kind, 'timeout')
  })
})

test('the caller can cancel a request with an AbortSignal', async () => {
  const { fetch } = fakeFetch(hanging)
  const controller = new AbortController()
  const pending = createApiClient({ fetch }).get('/subjects', { signal: controller.signal })
  controller.abort()
  await assert.rejects(pending, (error: unknown) => isAbortError(error))

  // An already-cancelled signal does not even start the request.
  const already = new AbortController()
  already.abort()
  const { fetch: unused, calls } = fakeFetch(hanging)
  await assert.rejects(createApiClient({ fetch: unused }).get('/subjects', { signal: already.signal }), (error: unknown) => isAbortError(error))
  assert.equal(calls.length, 0)
})

test('invalid JSON in a 2xx response becomes a "parse" error', async () => {
  const { fetch } = fakeFetch(() => new Response('{not json', { status: 200 }))
  await rejectsWith(createApiClient({ fetch }).get('/subjects'), error => {
    assert.equal(error.kind, 'parse')
    assert.equal(error.status, 200)
    assert.equal(error.message, errorMessages.parse)
  })
})
