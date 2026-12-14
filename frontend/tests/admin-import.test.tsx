import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
    createAdminApi,
    type PromiseImportFile,
    type PromiseImportResult,
} from '../src/api/admin.ts'
import { createSessionClient } from '../src/api/client.ts'

test('promise import sends JSON and returns import statistics', async () => {
    const input: PromiseImportFile = {
        meta: {
            generovane_ai: false,
        },
        sluby: [
            {
                strana: 'Test',
                nazov: 'Testovací sľub',
                telo: 'Text testovacieho sľubu.',
            },
        ],
    }

    const result: PromiseImportResult = {
        created: 1,
        updated: 0,
        skipped: 0,
        verdicts: 0,
        evidence: 0,
    }

    const client = createSessionClient({
        baseUrl: '/api/v1',

        fetch: async (url, options) => {
            assert.equal(
                String(url),
                '/api/v1/admin/promises/import',
            )

            assert.equal(options?.method, 'POST')
            assert.equal(options?.credentials, 'include')

            assert.equal(
                new Headers(options?.headers).get('Content-Type'),
                'application/json',
            )

            assert.deepEqual(
                JSON.parse(String(options?.body)),
                input,
            )

            return new Response(JSON.stringify(result), {
                status: 200,
                headers: {
                    'Content-Type': 'application/json',
                },
            })
        },
    })

    const api = createAdminApi(client)

    assert.deepEqual(
        await api.importPromises(input),
        result,
    )
})