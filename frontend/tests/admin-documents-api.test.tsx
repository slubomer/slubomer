
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
    createAdminApi,
    type DocumentCreateInput,
    type EvidenceCreateInput,
    type PromiseAdminDetail,
} from '../src/api/admin.ts'

import { createSessionClient } from '../src/api/client.ts'
import type { DocumentOut } from '../src/api/types.ts'

// --- Test data --------------------------------------------------

const document: DocumentOut = {
    id: 10,
    kind: 'program',
    title: 'Testovací volebný program',
    url: 'https://example.invalid/program.pdf',
    published_at: '2026-01-01',
}

const documentInput: DocumentCreateInput = {
    kind: document.kind,
    title: document.title,
    url: document.url,
    published_at: document.published_at,
}

const evidenceInput: EvidenceCreateInput = {
    document_id: document.id,
    role: 'podklad',
    quote: 'Testovacia citácia z dokumentu.',
    page: 7,
}

const promise: PromiseAdminDetail = {
    id: 1,
    slug: 'testovaci-slub',
    title: 'Testovací sľub',
    state: 'navrh',
    type: 'konkretny',
    ai_generated: false,
    subject: {
        slug: 'test',
        name: 'Testovací subjekt',
        short_name: null,
    },
    category: null,
    created_at: '2026-01-01T10:00:00Z',
    description: 'Text testovacieho sľubu.',
    quote: null,
    page: null,
    document: null,
    evidence: [
        {
            id: 20,
            role: evidenceInput.role,
            quote: evidenceInput.quote,
            page: evidenceInput.page ?? null,
            vote: null,
            ai_generated: false,
            document,
        },
    ],
    verdicts: [],
    comments: [],
}

// --- HTTP test helper -------------------------------------------

function fakeApi(response: unknown, status = 200) {
    const calls: {
        url: string
        init: RequestInit
    }[] = []

    const fetchImpl: typeof fetch = async (
        input,
        init = {},
    ) => {
        calls.push({
            url: String(input),
            init,
        })

        return new Response(
            JSON.stringify(response),
            {
                status,
                headers: {
                    'Content-Type': 'application/json',
                },
            },
        )
    }

    const client = createSessionClient({
        baseUrl: 'http://backend/api/v1',
        fetch: fetchImpl,
    })

    return {
        api: createAdminApi(client),
        calls,
    }
}

// --- Document API -----------------------------------------------

test('document list uses the editorial API and session', async () => {
    const { api, calls } = fakeApi([document])

    const result = await api.listDocuments()

    assert.deepEqual(result, [document])

    assert.equal(calls.length, 1)

    assert.equal(
        calls[0].url,
        'http://backend/api/v1/admin/documents',
    )

    assert.equal(calls[0].init.method, 'GET')
    assert.equal(calls[0].init.credentials, 'include')
})

test('creating a document sends its metadata as JSON', async () => {
    const { api, calls } = fakeApi(document, 201)

    const result = await api.createDocument(
        documentInput,
    )

    assert.deepEqual(result, document)

    assert.equal(calls.length, 1)

    assert.equal(
        calls[0].url,
        'http://backend/api/v1/admin/documents',
    )

    assert.equal(calls[0].init.method, 'POST')
    assert.equal(calls[0].init.credentials, 'include')

    assert.deepEqual(
        JSON.parse(String(calls[0].init.body)),
        documentInput,
    )
})

// --- Evidence API -----------------------------------------------

test('adding evidence sends its document, quote and page', async () => {
    const { api, calls } = fakeApi(promise, 201)

    const result = await api.addEvidence(
        promise.id,
        evidenceInput,
    )

    assert.deepEqual(result, promise)

    assert.equal(calls.length, 1)

    assert.equal(
        calls[0].url,
        'http://backend/api/v1/admin/promises/1/evidence',
    )

    assert.equal(calls[0].init.method, 'POST')
    assert.equal(calls[0].init.credentials, 'include')

    assert.deepEqual(
        JSON.parse(String(calls[0].init.body)),
        evidenceInput,
    )

    assert.equal(result.evidence.length, 1)
    assert.equal(result.evidence[0].document.id, 10)
})

test('deleting evidence sends the reason as a query parameter', async () => {
    const updatedPromise: PromiseAdminDetail = {
        ...promise,
        evidence: [],
    }

    const { api, calls } = fakeApi(updatedPromise)

    const reason = 'Nesprávna citácia & číslo strany'

    const result = await api.deleteEvidence(
        1,
        20,
        reason,
    )

    assert.deepEqual(result, updatedPromise)

    assert.equal(calls.length, 1)

    const url = new URL(calls[0].url)

    assert.equal(
        url.pathname,
        '/api/v1/admin/promises/1/evidence/20',
    )

    assert.equal(
        url.searchParams.get('reason'),
        reason,
    )

    assert.equal(calls[0].init.method, 'DELETE')
    assert.equal(calls[0].init.credentials, 'include')
    assert.equal(calls[0].init.body, undefined)

    assert.equal(result.evidence.length, 0)
})
