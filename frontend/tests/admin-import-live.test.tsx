/**
 * Optional integration test against a disposable local database.
 * This test writes data. Never enable it against a shared
 * or production backend.
 */

import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

import {
    createAdminApi,
    type PromiseImportFile,
    type PromiseImportItem,
} from '../src/api/admin.ts'

import { createAuthApi } from '../src/api/auth.ts'
import { createSessionClient } from '../src/api/client.ts'
import { isApiError } from '../src/api/errors.ts'

import {
    parsePromiseImport,
    promiseImportIssuesFromApi,
} from '../src/pages/admin/promises/promiseImport.ts'

const enabled =
    process.env.IMPORT_LIVE_ALLOW_WRITE === '1'

const skip = enabled
    ? false
    : 'requires an explicitly enabled disposable local database'

test(
    'live: complete promise import workflow',
    { skip, timeout: 180_000 },
    async () => {
        const origin = process.env.IMPORT_LIVE_URL
        const email = process.env.IMPORT_LIVE_EMAIL
        const password = process.env.IMPORT_LIVE_PASSWORD

        assert.ok(origin, 'Set IMPORT_LIVE_URL')
        assert.ok(email, 'Set IMPORT_LIVE_EMAIL')
        assert.ok(password, 'Set IMPORT_LIVE_PASSWORD')

        const url = new URL(origin)

        assert.ok(
            [
                'localhost',
                '127.0.0.1',
                'host.docker.internal',
            ].includes(url.hostname),
            'Only a local backend is allowed',
        )

        assert.equal(url.protocol, 'http:')
        assert.equal(url.port, '8000')

        let cookie = ''

        // Node fetch does not maintain a browser cookie jar.
        // Keep the session cookie in memory for this test only.
        const sessionFetch: typeof fetch = async (
            input,
            options,
        ) => {
            const target = new URL(String(input))

            assert.equal(target.origin, url.origin)

            const headers = new Headers(options?.headers)

            if (cookie) {
                headers.set('Cookie', cookie)
            }

            const response = await fetch(input, {
                ...options,
                headers,
                redirect: 'error',
            })

            if (
                target.pathname === '/api/v1/auth/login' &&
                response.ok
            ) {
                const session = response.headers
                    .get('set-cookie')
                    ?.split(';', 1)[0]

                if (session?.startsWith('slubomer_session=')) {
                    cookie = session
                }
            }

            return response
        }

        const client = createSessionClient({
            baseUrl: `${url.origin}/api/v1`,
            timeoutMs: 15_000,
            fetch: sessionFetch,
        })

        const auth = createAuthApi(client)
        const api = createAdminApi(client)

        // Unique identifiers allow repeated test runs.
        const marker = `F12-${randomUUID()}`
        const invalidMarker = `F12-${randomUUID()}`

        const promise: PromiseImportItem = {
            strana: 'Testovacia strana F12',
            nazov: `Integracny test ${marker}`,
            telo: `Testovaci text ${marker}`,
        }

        const initial: PromiseImportFile = {
            meta: {
                schema_verzia: '1.0',
                generovane_ai: true,
            },
            sluby: [promise],
        }

        try {
            // 1. Anonymous users cannot import.
            await assert.rejects(
                api.importPromises(initial),
                (error: unknown) =>
                    isApiError(error) && error.status === 401,
            )

            // 2. Authenticate as a dedicated test editor.
            const user = await auth.login({
                email,
                password,
            })

            assert.equal(user.role, 'redaktor')
            assert.ok(cookie, 'Session cookie was not received')

            // 3. No matching promise exists before import.
            const before = await api.listPromises({
                q: marker,
            })

            assert.equal(before.total, 0)

            // 4. Basic JSON validation and first import.
            const parsed = parsePromiseImport(
                JSON.stringify(initial),
            )

            if (!parsed.ok) {
                assert.fail(parsed.error)
            }

            const created = await api.importPromises(
                parsed.data,
            )

            assert.deepEqual(created, {
                created: 1,
                updated: 0,
                skipped: 0,
                verdicts: 0,
                evidence: 0,
            })

            // 5. Verify the saved promise.
            const page = await api.listPromises({
                q: marker,
            })

            assert.equal(page.total, 1)

            const id = page.items[0].id
            const firstDetail = await api.getPromise(id)

            assert.equal(
                firstDetail.title,
                promise.nazov,
            )

            assert.equal(
                firstDetail.description,
                promise.telo,
            )

            assert.equal(firstDetail.state, 'navrh')

            // 6. Reimport with additional information.
            const enriched: PromiseImportFile = {
                ...initial,
                sluby: [
                    {
                        ...promise,
                        strana_programu: 7,
                        stav: 'nesplnene',
                        zdovodnenie: 'Testovaci verdikt.',
                        confidence: 0.5,
                        vyhodnotenie: [
                            {
                                typ: 'zakon',
                                zdroj: `https://example.invalid/${marker}`,
                                datum: '2026-01-01',
                            },
                        ],
                    },
                ],
            }

            const updated = await api.importPromises(
                enriched,
            )

            assert.deepEqual(updated, {
                created: 0,
                updated: 1,
                skipped: 0,
                verdicts: 1,
                evidence: 1,
            })

            const detail = await api.getPromise(id)

            assert.equal(detail.page, 7)
            assert.equal(detail.state, 'navrh')
            assert.equal(detail.evidence.length, 1)
            assert.equal(detail.verdicts.length, 1)

            assert.equal(
                detail.verdicts[0].value,
                'nesplnene',
            )

            // 7. Reimport must not create duplicates.
            const repeated = await api.importPromises(
                enriched,
            )

            assert.deepEqual(repeated, {
                created: 0,
                updated: 0,
                skipped: 1,
                verdicts: 0,
                evidence: 0,
            })

            const afterRepeat = await api.listPromises({
                q: marker,
            })

            assert.equal(afterRepeat.total, 1)

            const repeatedDetail = await api.getPromise(id)

            assert.equal(repeatedDetail.evidence.length, 1)
            assert.equal(repeatedDetail.verdicts.length, 1)

            // 8. Invalid file: even its valid first record
            // must not be written to the database.
            const invalid: PromiseImportFile = {
                sluby: [
                    {
                        strana: promise.strana,
                        nazov: `Valid ${invalidMarker}`,
                        telo: `Validny zaznam ${invalidMarker}`,
                    },
                    {
                        strana: promise.strana,
                        nazov: `Invalid ${invalidMarker}`,
                        telo: `Neplatny zaznam ${invalidMarker}`,
                        confidence: 1.5,
                        strana_programu: 0,
                    },
                ],
            }

            await assert.rejects(
                api.importPromises(invalid),
                (error: unknown) => {
                    assert.ok(isApiError(error))
                    assert.equal(error.status, 422)

                    const issues =
                        promiseImportIssuesFromApi(error)

                    assert.ok(
                        issues.some(
                            issue =>
                                issue.location ===
                                'Sľub č. 2 – confidence',
                        ),
                    )

                    assert.ok(
                        issues.some(
                            issue =>
                                issue.location ===
                                'Sľub č. 2 – strana_programu',
                        ),
                    )

                    return true
                },
            )

            const afterInvalid = await api.listPromises({
                q: invalidMarker,
            })

            assert.equal(afterInvalid.total, 0)
        } finally {
            if (cookie) {
                try {
                    await auth.logout()
                } finally {
                    cookie = ''
                }
            }
        }
    },
)
