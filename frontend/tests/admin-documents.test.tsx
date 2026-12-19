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

import {
    documentHref,
    documentsHref,
    documentsRoute,
} from '../src/pages/admin/documents/documentRoutes.ts'

// --- Test setup -------------------------------------------------

function openDocuments(
    account: Account = redaktor(),
    options: {
        rows?: readonly DocumentOut[]
        failure?: ApiError
        hash?: string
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

    openAt(options.hash ?? documentsHref)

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


// --- Document detail --------------------------------------------

test('document routes distinguish list, detail and invalid addresses', () => {
    assert.deepEqual(
        documentsRoute('#/admin/dokumenty'),
        { view: 'list' },
    )

    assert.deepEqual(
        documentsRoute('#/admin/dokumenty/10'),
        { view: 'detail', id: 10 },
    )

    assert.equal(
        documentHref(10),
        '#/admin/dokumenty/10',
    )

    for (const hash of [
        '#/admin/dokumenty/abc',
        '#/admin/dokumenty/0',
        '#/admin/dokumenty/-1',
        '#/admin/dokumenty/10/test',
        '#/admin/dokumenty/99999999999999999999',
    ]) {
        assert.deepEqual(
            documentsRoute(hash),
            { view: 'unknown' },
        )
    }
})

test('opening a document and returning preserves list filters', async () => {
    const { user, adminBackend } = openDocuments()

    await documentTable()

    await user.type(
        screen.getByRole('searchbox', {
            name: 'Hľadať dokument',
        }),
        'SMER',
    )

    await user.selectOptions(
        screen.getByLabelText('Typ dokumentu'),
        'program',
    )

    assert.ok(
        screen.getByText('Zobrazené: 1 dokument'),
    )

    await user.click(
        screen.getByRole('link', {
            name: documents[0].title,
        }),
    )

    assert.ok(
        await screen.findByRole('heading', {
            level: 1,
            name: documents[0].title,
        }),
    )

    assert.equal(
        window.location.hash,
        documentHref(documents[0].id),
    )

    await user.click(
        screen.getByRole('link', {
            name: 'Späť na zoznam dokumentov',
        }),
    )

    await documentTable()

    assert.equal(
        (
            screen.getByRole('searchbox', {
                name: 'Hľadať dokument',
            }) as HTMLInputElement
        ).value,
        'SMER',
    )

    assert.equal(
        (
            screen.getByLabelText(
                'Typ dokumentu',
            ) as HTMLSelectElement
        ).value,
        'program',
    )

    assert.ok(
        screen.getByText('Zobrazené: 1 dokument'),
    )

    assert.deepEqual(
        adminBackend.calls,
        ['documents', 'documents', 'documents'],
    )
})

test('the political scientist can open a document directly', async () => {
    const { adminBackend } = openDocuments(
        politolog(),
        {
            hash: documentHref(documents[0].id),
        },
    )

    await screen.findByRole('heading', {
        level: 1,
        name: documents[0].title,
    })

    const details = screen.getByRole('region', {
        name: 'Informácie o dokumente',
    })

    assert.ok(
        within(details).getByText('Volebný program'),
    )

    assert.ok(
        within(details).getByText('10'),
    )

    assert.ok(
        within(details).getByText('1. 8. 2023'),
    )

    const link = within(details).getByRole('link', {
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

    assert.deepEqual(
        adminBackend.calls,
        ['documents'],
    )
})

test('a document without a source URL shows an explanation', async () => {
    openDocuments(
        redaktor(),
        {
            hash: documentHref(documents[1].id),
        },
    )

    await screen.findByRole('heading', {
        level: 1,
        name: documents[1].title,
    })

    const details = screen.getByRole('region', {
        name: 'Informácie o dokumente',
    })

    assert.ok(
        within(details).getByText(
            'Dokument nemá uvedenú URL adresu.',
        ),
    )

    assert.equal(
        within(details).queryByRole('link'),
        null,
    )
})

test('unsafe source URLs are not clickable in a document detail', async () => {
    const unsafe: DocumentOut = {
        id: 40,
        kind: 'web',
        title: 'Neplatný zdroj',
        url: 'javascript:alert(1)',
        published_at: null,
    }

    openDocuments(
        redaktor(),
        {
            rows: [unsafe],
            hash: documentHref(unsafe.id),
        },
    )

    await screen.findByRole('heading', {
        level: 1,
        name: unsafe.title,
    })

    const details = screen.getByRole('region', {
        name: 'Informácie o dokumente',
    })

    assert.ok(
        within(details).getByText(
            'Dokument nemá platnú URL adresu.',
        ),
    )

    assert.equal(
        within(details).queryByRole('link'),
        null,
    )

    assert.ok(
        within(details).getByText('Neuvedený'),
    )
})

test('a missing document offers a return to the registry', async () => {
    const { user, adminBackend } = openDocuments(
        redaktor(),
        {
            hash: documentHref(9999),
        },
    )

    assert.ok(
        await screen.findByText(
            'Dokument sa nenašiel',
        ),
    )

    assert.deepEqual(
        adminBackend.calls,
        ['documents'],
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Na zoznam dokumentov',
        }),
    )

    assert.ok(await documentTable())

    assert.equal(
        window.location.hash,
        documentsHref,
    )
})

test('an invalid document address does not call the backend', async () => {
    const { adminBackend } = openDocuments(
        redaktor(),
        {
            hash: '#/admin/dokumenty/abc',
        },
    )

    assert.ok(
        await screen.findByText(
            'Dokument sa nenašiel',
        ),
    )

    assert.deepEqual(
        adminBackend.calls,
        [],
    )
})

test('a failed document detail request can be retried', async () => {
    const { user, adminBackend } = openDocuments(
        redaktor(),
        {
            hash: documentHref(documents[0].id),

            failure: new ApiError(
                'Server je nedostupný.',
                { kind: 'network' },
            ),
        },
    )

    await screen.findByText(
        'Dokument sa nepodarilo načítať',
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Skúsiť znova',
        }),
    )

    assert.ok(
        await screen.findByRole('heading', {
            level: 1,
            name: documents[0].title,
        }),
    )

    assert.deepEqual(
        adminBackend.calls,
        ['documents', 'documents'],
    )
})


const createHash = '#/admin/dokumenty/novy'

test('editor opens the form and saves a document with metadata', async () => {
    const { user, adminBackend } = openDocuments()

    await user.click(
        await screen.findByRole('link', {
            name: 'Pridať dokument',
        }),
    )

    await user.type(
        await screen.findByLabelText('Názov dokumentu'),
        '  Nový zákon  ',
    )

    await user.selectOptions(
        screen.getByLabelText('Typ dokumentu'),
        'zakon',
    )

    await user.type(
        screen.getByLabelText(/URL zdroja/),
        'https://example.org/zakon',
    )

    await user.type(
        screen.getByLabelText(/Dátum zverejnenia/),
        '2026-12-01',
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Uložiť dokument',
        }),
    )

    assert.ok(
        await screen.findByRole('heading', {
            name: 'Nový zákon',
        }),
    )

    const [row] =
        await adminBackend.api.listDocuments()

    assert.equal(
        row.url,
        'https://example.org/zakon',
    )

    assert.equal(row.kind, 'zakon')
    assert.equal(row.published_at, '2026-12-01')

    assert.equal(
        window.location.hash,
        documentHref(row.id),
    )
})

test('administrator can create a document without optional metadata', async () => {
    const { user, adminBackend } = openDocuments(
        admin({ totp_enabled: true }),
        { hash: createHash },
    )

    await user.type(
        await screen.findByLabelText('Názov dokumentu'),
        'Nová zmluva',
    )

    await user.selectOptions(
        screen.getByLabelText('Typ dokumentu'),
        'zmluva',
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Uložiť dokument',
        }),
    )

    assert.ok(
        await screen.findByRole('heading', {
            name: 'Nová zmluva',
        }),
    )

    const [row] =
        await adminBackend.api.listDocuments()

    assert.equal(row.url, null)
    assert.equal(row.published_at, null)
})

test('political scientist cannot open the creation form directly', async () => {
    const { adminBackend } = openDocuments(
        politolog(),
        { hash: createHash },
    )

    assert.ok(
        await screen.findByText('Sem nemáš prístup'),
    )

    assert.equal(
        screen.queryByLabelText('Názov dokumentu'),
        null,
    )

    assert.deepEqual(adminBackend.calls, [])
})

test('political scientist sees no create link in the registry', async () => {
    openDocuments(politolog())

    await documentTable()

    assert.equal(
        screen.queryByRole('link', {
            name: 'Pridať dokument',
        }),
        null,
    )
})

test('whitespace and unsupported source protocols never reach the API', async () => {
    const { user, adminBackend } = openDocuments(
        redaktor(),
        { hash: createHash },
    )

    const title =
        await screen.findByLabelText('Názov dokumentu')

    await user.type(title, '   ')

    await user.selectOptions(
        screen.getByLabelText('Typ dokumentu'),
        'ine',
    )

    const save = screen.getByRole('button', {
        name: 'Uložiť dokument',
    })

    await user.click(save)

    assert.ok(
        await screen.findByText(/Zadaj názov/),
    )

    await user.type(title, 'Zdroj')

    await user.type(
        screen.getByLabelText(/URL zdroja/),
        'ftp://example.org/doc',
    )

    await user.click(save)

    assert.ok(
        await screen.findByText(/Zadaj platnú HTTP/),
    )

    assert.deepEqual(adminBackend.calls, [])
})

test('an uncertain response prevents a duplicate submission', async () => {
    const { user, adminBackend } = openDocuments(
        redaktor(),
        { hash: createHash },
    )

    await user.type(
        await screen.findByLabelText('Názov dokumentu'),
        'Zákon',
    )

    await user.selectOptions(
        screen.getByLabelText('Typ dokumentu'),
        'zakon',
    )

    adminBackend.failNext(
        httpError(503, 'Unavailable'),
    )

    const save = screen.getByRole('button', {
        name: 'Uložiť dokument',
    })

    await user.click(save)

    assert.ok(
        await screen.findByText(
            /Uloženie sa nepodarilo potvrdiť/,
        ),
    )

    await user.click(save)

    assert.deepEqual(
        adminBackend.calls,
        ['create document'],
    )
})