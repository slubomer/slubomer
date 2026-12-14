
import './dom.ts'

import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'

import {
    cleanup,
    render,
    screen,
    within,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import { ApiError } from '../src/api/errors.ts'
import type { DocumentOut } from '../src/api/types.ts'

import { AdminApp } from '../src/pages/admin/AdminApp.tsx'

import {
    admin,
    documents,
    fakeAdminApi,
    fakeBackend,
    httpError,
    openAt,
    politolog,
    redaktor,
    type Account,
} from './admin-fakes.ts'

// --- Test setup -------------------------------------------------

function openDocuments(
    account: Account = redaktor(),
    options: {
        rows?: readonly DocumentOut[]
        failure?: ApiError
    } = {},
) {
    const backend = fakeBackend(
        account,
        { loggedIn: true },
    )

    const adminBackend = fakeAdminApi(backend)

    if (options.rows !== undefined) {
        const rows = options.rows
        const originalList = adminBackend.api.listDocuments

        adminBackend.api.listDocuments =
            async callOptions => {
                await originalList(callOptions)
                return structuredClone([...rows])
            }
    }

    if (options.failure) {
        adminBackend.failNext(options.failure)
    }

    openAt('#/admin/dokumenty')

    render(
        <AdminApp
            api={backend.api}
            adminApi={adminBackend.api}
        />,
    )

    return {
        backend,
        adminBackend,
        user: userEvent.setup(),
    }
}

const documentTable = () =>
    screen.findByRole('table', {
        name: 'Dokumenty v redakcii',
    })

beforeEach(() => openAt(''))
afterEach(cleanup)

// --- Document registry ------------------------------------------

test('the document list shows metadata and source links', async () => {
    const { adminBackend } = openDocuments()

    const table = await documentTable()

    assert.deepEqual(
        within(table)
            .getAllByRole('columnheader')
            .map(cell => cell.textContent),
        [
            'Názov dokumentu',
            'Typ dokumentu',
            'Dátum vydania',
            'Zdroj',
        ],
    )

    assert.ok(
        within(table).getByText(documents[0].title),
    )

    assert.ok(
        within(table).getByText(documents[1].title),
    )

    assert.equal(
        within(table)
            .getAllByText('Volebný program')
            .length,
        2,
    )

    assert.ok(
        within(table).getByText('1. 8. 2023'),
    )

    const link = within(table).getByRole('link', {
        name: `Otvoriť zdroj: ${documents[0].title} (nové okno)`,
    })

    assert.equal(
        link.getAttribute('href'),
        documents[0].url,
    )

    assert.equal(
        link.getAttribute('target'),
        '_blank',
    )

    assert.ok(
        within(table).getByText('Bez URL'),
    )

    assert.ok(
        screen.getByText('Zobrazené: 2 dokumenty'),
    )

    assert.deepEqual(
        adminBackend.calls,
        ['documents'],
    )
})

test('the political scientist and administrator can read documents', async () => {
    const accounts = [
        politolog(),
        admin({ totp_enabled: true }),
    ]

    for (const account of accounts) {
        const { adminBackend } =
            openDocuments(account)

        assert.ok(await documentTable())

        assert.deepEqual(
            adminBackend.calls,
            ['documents'],
        )

        cleanup()
    }
})

test('document search and type filters work together locally', async () => {
    const law: DocumentOut = {
        id: 20,
        kind: 'zakon',
        title: 'Zákon o štátnom rozpočte',
        url: 'https://example.invalid/zakon',
        published_at: null,
    }

    const unsafeDocument: DocumentOut = {
        id: 21,
        kind: 'web',
        title: 'Neplatný zdroj',
        url: 'javascript:alert(1)',
        published_at: null,
    }

    const { user, adminBackend } = openDocuments(
        redaktor(),
        {
            rows: [
                ...documents,
                law,
                unsafeDocument,
            ],
        },
    )

    const table = await documentTable()

    assert.equal(
        within(table).getAllByRole('row').length,
        5,
    )

    assert.ok(
        within(table).getByText('Neplatná URL'),
    )

    assert.equal(
        within(table).queryByRole('link', {
            name: /Otvoriť zdroj: Neplatný zdroj/,
        }),
        null,
    )

    const search = screen.getByRole('searchbox', {
        name: 'Hľadať dokument',
    })

    const filter = screen.getByLabelText(
        'Typ dokumentu',
    )

    await user.type(search, 'VOLEBNY')

    assert.equal(
        within(table).getAllByRole('row').length,
        3,
    )

    assert.ok(
        screen.getByText('Zobrazené: 2 dokumenty'),
    )

    await user.selectOptions(filter, 'zakon')

    assert.ok(
        within(table).getByText(
            'Žiadny dokument nezodpovedá vyhľadávaniu alebo filtrom.',
        ),
    )

    await user.clear(search)
    await user.type(search, 'rozpocte')

    assert.ok(
        within(table).getByText(law.title),
    )

    assert.ok(
        within(table).getByText('Neuvedený'),
    )

    assert.ok(
        screen.getByText('Zobrazené: 1 dokument'),
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Zrušiť filtre',
        }),
    )

    assert.equal(
        within(table).getAllByRole('row').length,
        5,
    )

    assert.ok(
        screen.getByText('Zobrazené: 4 dokumenty'),
    )

    // No new API requests during local filtering.
    assert.deepEqual(
        adminBackend.calls,
        ['documents'],
    )
})

test('an empty document registry shows its empty state', async () => {
    openDocuments(redaktor(), {
        rows: [],
    })

    const table = await documentTable()

    assert.ok(
        within(table).getByText(
            'Zatiaľ nie sú evidované žiadne dokumenty.',
        ),
    )

    assert.ok(
        screen.getByText('Zobrazené: 0 dokumentov'),
    )
})

// --- Errors and permissions -------------------------------------

test('a document loading error can be retried', async () => {
    const { user, adminBackend } = openDocuments(
        redaktor(),
        {
            failure: new ApiError(
                'Server je nedostupný.',
                { kind: 'network' },
            ),
        },
    )

    await screen.findByText(
        'Dokumenty sa nepodarilo načítať',
    )

    assert.ok(
        screen.getByText('Server je nedostupný.'),
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Skúsiť znova',
        }),
    )

    assert.ok(await documentTable())

    assert.deepEqual(
        adminBackend.calls,
        ['documents', 'documents'],
    )
})

test('a forbidden document request shows the no-access state', async () => {
    const { adminBackend } = openDocuments(
        redaktor(),
        {
            failure: httpError(403, 'Forbidden'),
        },
    )

    assert.ok(
        await screen.findByText(
            'Sem nemáš prístup',
        ),
    )

    assert.equal(
        screen.queryByRole('table', {
            name: 'Dokumenty v redakcii',
        }),
        null,
    )

    assert.deepEqual(
        adminBackend.calls,
        ['documents'],
    )
})

test('an expired session while loading documents returns to login', async () => {
    const { adminBackend } = openDocuments(
        redaktor(),
        {
            failure: httpError(
                401,
                'Session expired',
            ),
        },
    )

    assert.ok(
        await screen.findByText(
            'Platnosť prihlásenia vypršala. Prihlás sa znova.',
        ),
    )

    assert.equal(
        screen.queryByRole('table', {
            name: 'Dokumenty v redakcii',
        }),
        null,
    )

    assert.deepEqual(
        adminBackend.calls,
        ['documents'],
    )
})
