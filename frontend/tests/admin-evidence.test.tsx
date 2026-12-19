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
    promiseDetail,
    redaktor,
    samplePromises,
    type Account,
} from './admin-fakes.ts'

function openEvidence(
    account: Account = redaktor(),
    promises = samplePromises(),
    documentRows?: DocumentOut[],
) {
    const backend = fakeBackend(
        account,
        { loggedIn: true },
    )

    const adminBackend = fakeAdminApi(
        backend,
        [],
        promises,
    )

    if (documentRows !== undefined) {
        adminBackend.api.listDocuments =
            async () => structuredClone(documentRows)
    }

    openAt('#/admin/sluby/1')

    render(
        <AdminApp
            api={backend.api}
            adminApi={adminBackend.api}
        />,
    )

    return {
        adminBackend,
        user: userEvent.setup(),
    }
}

beforeEach(() => openAt(''))

afterEach(cleanup)

test('editor adds evidence with a document, quote and page', async () => {
    const { user, adminBackend } = openEvidence()

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    await user.type(
        await screen.findByLabelText('Vyhľadať dokument'),
        'SMER',
    )

    const documentSelect =
        screen.getByLabelText('Dokument')

    assert.equal(
        within(documentSelect).queryByRole('option', {
            name: /Volebný program PS/,
        }),
        null,
    )

    await user.selectOptions(
        documentSelect,
        '10',
    )

    await user.selectOptions(
        screen.getByLabelText('Úloha dôkazu'),
        'podklad',
    )

    await user.type(
        screen.getByLabelText('Citácia'),
        '  Citácia z dokumentu.  ',
    )

    await user.type(
        screen.getByLabelText(/Číslo strany/),
        '12',
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Uložiť dôkaz',
        }),
    )

    assert.ok(
        await screen.findByText(
            'Dôkaz bol úspešne pridaný.',
        ),
    )

    const region = await screen.findByRole('region', {
        name: 'Dôkazy (1)',
    })

    assert.ok(
        within(region).getByText(
            '„Citácia z dokumentu.“',
        ),
    )

    assert.ok(
        within(region).getByText(/strana 12/),
    )

    const evidence =
        adminBackend.promises[0].evidence[0]

    assert.equal(evidence.document.id, 10)
    assert.equal(evidence.role, 'podklad')
    assert.equal(evidence.quote, 'Citácia z dokumentu.')
    assert.equal(evidence.page, 12)

    assert.ok(
        adminBackend.calls.includes('add evidence 1'),
    )
})

test('administrator can add evidence without a page', async () => {
    const { user, adminBackend } = openEvidence(
        admin({ totp_enabled: true }),
    )

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    await user.selectOptions(
        await screen.findByLabelText('Dokument'),
        '11',
    )

    await user.selectOptions(
        screen.getByLabelText('Úloha dôkazu'),
        'zdroj',
    )

    await user.type(
        screen.getByLabelText('Citácia'),
        'Dokument bez stránkovania.',
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Uložiť dôkaz',
        }),
    )

    await screen.findByRole('region', {
        name: 'Dôkazy (1)',
    })

    const evidence =
        adminBackend.promises[0].evidence[0]

    assert.equal(evidence.role, 'zdroj')
    assert.equal(evidence.document.id, 11)
    assert.equal(evidence.page, null)
})

test('political scientist reads evidence and voting information but cannot add evidence', async () => {
    openEvidence(
        politolog(),
        [
            promiseDetail({
                evidence: [
                    {
                        id: 21,
                        role: 'podklad',
                        quote: null,
                        page: null,
                        ai_generated: false,
                        document: {
                            ...documents[0],
                            kind: 'hlasovanie',
                            title: 'Hlasovanie NR SR',
                        },
                        vote: {
                            faza: 'finalne',
                            vysledok: 'Návrh prešiel',
                            strana_za: 30,
                            clenov_strany: 40,
                            celkom_za: 80,
                            pritomnych: 120,
                        },
                    },
                ],
            }),
        ],
    )

    const region = await screen.findByRole('region', {
        name: 'Dôkazy (1)',
    })

    assert.ok(
        within(region).getByRole('link', {
            name: /Hlasovanie NR SR/,
        }),
    )

    assert.ok(
        within(region).getByText(
            /Za strana 30 z 40, spolu za 80 z 120 prítomných/,
        ),
    )

    assert.equal(
        within(region).queryByRole('button', {
            name: 'Pridať dôkaz',
        }),
        null,
    )
})

test('evidence requires a document, a quote and a valid optional page', async () => {
    const { user, adminBackend } = openEvidence()

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    const documentSelect =
        await screen.findByLabelText('Dokument')

    const save = screen.getByRole('button', {
        name: 'Uložiť dôkaz',
    })

    await user.click(save)

    assert.ok(
        await screen.findByText(
            'Vyber existujúci dokument.',
        ),
    )

    await user.selectOptions(
        documentSelect,
        '10',
    )

    await user.type(
        screen.getByLabelText('Citácia'),
        '   ',
    )

    await user.click(save)

    assert.ok(
        await screen.findByText(
            'Zadaj citáciu z dokumentu.',
        ),
    )

    await user.type(
        screen.getByLabelText('Citácia'),
        'Platná citácia.',
    )

    await user.type(
        screen.getByLabelText(/Číslo strany/),
        '0',
    )

    await user.click(save)

    assert.ok(
        await screen.findByText(
            'Strana musí byť platné celé číslo od 1.',
        ),
    )

    assert.equal(
        adminBackend.calls.includes('add evidence 1'),
        false,
    )
})

test('cancelling the form does not add evidence', async () => {
    const { user, adminBackend } = openEvidence()

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    await screen.findByLabelText('Dokument')

    await user.click(
        screen.getByRole('button', {
            name: 'Zrušiť',
        }),
    )

    assert.ok(
        screen.getByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    assert.equal(
        adminBackend.calls.includes('add evidence 1'),
        false,
    )
})

test('an empty document registry offers a link to documents', async () => {
    const { user, adminBackend } = openEvidence(
        redaktor(),
        samplePromises(),
        [],
    )

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    assert.ok(
        await screen.findByText(
            /Najprv pridaj dokument/,
        ),
    )

    assert.ok(
        screen.getByRole('link', {
            name: 'Prejsť na dokumenty',
        }),
    )

    assert.equal(
        adminBackend.calls.includes('add evidence 1'),
        false,
    )
})

test('a rejected evidence request can be corrected and retried', async () => {
    const { user, adminBackend } = openEvidence()

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    await user.selectOptions(
        await screen.findByLabelText('Dokument'),
        '10',
    )

    const quote = screen.getByLabelText('Citácia')

    await user.type(quote, 'Citácia.')

    adminBackend.failNext(
        httpError(422, 'Neplatný dôkaz'),
    )

    const save = screen.getByRole('button', {
        name: 'Uložiť dôkaz',
    })

    await user.click(save)

    assert.ok(
        await screen.findByText('Neplatný dôkaz'),
    )

    await user.type(quote, ' Doplnenie.')

    await user.click(save)

    assert.ok(
        await screen.findByRole('region', {
            name: 'Dôkazy (1)',
        }),
    )

    assert.equal(
        adminBackend.calls.filter(
            call => call === 'add evidence 1',
        ).length,
        2,
    )
})

test('an uncertain response prevents repeated evidence submission', async () => {
    const { user, adminBackend } = openEvidence()

    await user.click(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )

    await user.selectOptions(
        await screen.findByLabelText('Dokument'),
        '10',
    )

    await user.type(
        screen.getByLabelText('Citácia'),
        'Citácia.',
    )

    adminBackend.failNext(
        httpError(503, 'Unavailable'),
    )

    const save = screen.getByRole('button', {
        name: 'Uložiť dôkaz',
    })

    await user.click(save)

    assert.ok(
        await screen.findByText(
            /Uloženie sa nepodarilo potvrdiť/,
        ),
    )

    await user.click(save)

    assert.equal(
        adminBackend.calls.filter(
            call => call === 'add evidence 1',
        ).length,
        1,
    )

    await user.click(
        screen.getByRole('button', {
            name: 'Skontrolovať dôkazy',
        }),
    )

    assert.ok(
        await screen.findByRole('button', {
            name: 'Pridať dôkaz',
        }),
    )
})