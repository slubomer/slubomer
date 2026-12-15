
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
    createAdminApi,
    type PromiseImportFile,
    type PromiseImportResult,
} from '../src/api/admin.ts'
import { createSessionClient } from '../src/api/client.ts'
import {
    parsePromiseImport,
    promiseImportIssuesFromApi,
} from '../src/pages/admin/promises/promiseImport.ts'
import { ApiError } from '../src/api/errors.ts'

// --- API client ---------------------------------------------------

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

// --- JSON import validation ---------------------------------------

const validPromise = {
    strana: 'Test',
    nazov: 'Testovací sľub',
    telo: 'Text testovacieho sľubu.',
}

test('accepts a valid promise import file', () => {
    const input = {
        sluby: [validPromise],
    }

    assert.deepEqual(
        parsePromiseImport(JSON.stringify(input)),
        { ok: true, data: input },
    )
})

test('preserves metadata, verdicts and evidence', () => {
    const input = {
        meta: {
            generovane_ai: true,
            schema_verzia: '1.0',
        },
        sluby: [
            {
                ...validPromise,
                stav: 'ciastocne',
                zdovodnenie: 'Testovacie odôvodnenie.',
                vyhodnotenie: [
                    {
                        typ: 'zakon',
                        zdroj: 'https://example.com',
                    },
                ],
            },
        ],
    }

    assert.deepEqual(
        parsePromiseImport(JSON.stringify(input)),
        { ok: true, data: input },
    )
})

test('rejects invalid JSON syntax', () => {
    assert.deepEqual(
        parsePromiseImport('{invalid json}'),
        {
            ok: false,
            error: 'Súbor neobsahuje platný JSON.',
        },
    )
})

test('rejects invalid root objects and metadata', () => {
    for (const input of [null, [], 42, 'text']) {
        assert.equal(
            parsePromiseImport(JSON.stringify(input)).ok,
            false,
        )
    }

    assert.equal(
        parsePromiseImport('{"meta": [], "sluby": []}').ok,
        false,
    )
})

test('rejects missing or empty promise arrays', () => {
    for (const input of [{}, { sluby: null }, { sluby: [] }]) {
        assert.equal(
            parsePromiseImport(JSON.stringify(input)).ok,
            false,
        )
    }
})

test('rejects invalid promise entries and required fields', () => {
    const invalidPromises = [
        null,
        42,
        {},
        { ...validPromise, strana: '' },
        { ...validPromise, nazov: '   ' },
        { ...validPromise, telo: 123 },
    ]

    for (const item of invalidPromises) {
        const result = parsePromiseImport(
            JSON.stringify({ sluby: [item] }),
        )

        assert.equal(result.ok, false)
    }
})

test('validates maximum lengths of party and title', () => {
    const valid = {
        ...validPromise,
        strana: 'a'.repeat(200),
        nazov: 'b'.repeat(300),
    }

    assert.equal(
        parsePromiseImport(
            JSON.stringify({ sluby: [valid] }),
        ).ok,
        true,
    )

    for (const item of [
        { ...validPromise, strana: 'a'.repeat(201) },
        { ...validPromise, nazov: 'b'.repeat(301) },
    ]) {
        assert.equal(
            parsePromiseImport(
                JSON.stringify({ sluby: [item] }),
            ).ok,
            false,
        )
    }
})

test('reports the position of an invalid promise', () => {
    const result = parsePromiseImport(
        JSON.stringify({
            sluby: [
                validPromise,
                { ...validPromise, nazov: '' },
            ],
        }),
    )

    assert.deepEqual(result, {
        ok: false,
        error: 'Sľub č. 2: pole "nazov" musí obsahovať text.',
    })
})

test('accepts UTF-8 files with a byte order mark', () => {
    const input = { sluby: [validPromise] }

    assert.deepEqual(
        parsePromiseImport('\uFEFF' + JSON.stringify(input)),
        { ok: true, data: input },
    )
})


// --- Backend import validation errors ----------------------------

test('import validation errors identify the promise and field', () => {
    const error = new ApiError('Invalid data', {
        kind: 'http',
        status: 422,
        detail: [
            {
                loc: ['body', 'sluby', 1, 'strana_programu'],
                msg: 'Input should be greater than or equal to 1',
                type: 'greater_than_equal',
                ctx: { ge: 1 },
            },
            {
                loc: ['body', 'sluby', 3, 'confidence'],
                msg: 'Input should be less than or equal to 1',
                type: 'less_than_equal',
                ctx: { le: 1 },
            },
        ],
    })

    assert.deepEqual(
        promiseImportIssuesFromApi(error),
        [
            {
                location: 'Sľub č. 2 – strana_programu',
                message: 'Hodnota musí byť aspoň 1.',
            },
            {
                location: 'Sľub č. 4 – confidence',
                message: 'Hodnota môže byť najviac 1.',
            },
        ],
    )
})

test('import errors support nested evidence fields', () => {
    const error = new ApiError('Invalid data', {
        kind: 'http',
        status: 422,
        detail: [
            {
                loc: [
                    'body',
                    'sluby',
                    4,
                    'vyhodnotenie',
                    0,
                    'zdroj',
                ],
                msg: 'Input should be a valid URL',
                type: 'url_parsing',
            },
        ],
    })

    assert.deepEqual(
        promiseImportIssuesFromApi(error),
        [
            {
                location:
                    'Sľub č. 5 – vyhodnotenie – položka č. 1 – zdroj',
                message: 'Zadaj platnú URL adresu.',
            },
        ],
    )
})

test('import errors preserve custom backend validation messages', () => {
    const error = new ApiError('Invalid data', {
        kind: 'http',
        status: 422,
        detail: [
            {
                loc: ['body', 'sluby', 0],
                type: 'value_error',
                msg: "Value error, pri poli 'stav' treba aj 'zdovodnenie'",
            },
            {
                loc: ['body', 'meta', 'generovane_ai'],
                type: 'bool_parsing',
                msg: 'Input should be a valid boolean',
            },
            {
                loc: ['body'],
                type: 'unknown_type',
                msg: 'Unknown validation error',
            },
        ],
    })

    assert.deepEqual(
        promiseImportIssuesFromApi(error),
        [
            {
                location: 'Sľub č. 1',
                message: "pri poli 'stav' treba aj 'zdovodnenie'",
            },
            {
                location: 'meta – generovane_ai',
                message: 'Zadaj hodnotu true alebo false.',
            },
            {
                location: 'Importný súbor',
                message: 'Unknown validation error',
            },
        ],
    )
})

test('import validation handles missing or malformed error details', () => {
    const errors = [
        null,
        new Error('Unexpected error'),
        new ApiError('Forbidden', {
            kind: 'http',
            status: 403,
        }),
        new ApiError('Server error', {
            kind: 'http',
            status: 500,
        }),
        new ApiError('Timeout', {
            kind: 'timeout',
        }),
        new ApiError('Invalid file', {
            kind: 'http',
            status: 422,
            detail: 'Neplatný súbor.',
        }),
        new ApiError('Invalid file', {
            kind: 'http',
            status: 422,
            detail: [null, {}, 5, { msg: 12 }],
        }),
    ]

    for (const error of errors) {
        assert.deepEqual(
            promiseImportIssuesFromApi(error),
            [],
        )
    }
})
