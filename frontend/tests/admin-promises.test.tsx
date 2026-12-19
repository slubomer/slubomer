import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../src/api/errors.ts'
import { DataTable } from '../src/components/ui/DataTable.tsx'
import { ScrollArea } from '../src/components/ui/ScrollArea.tsx'
import { AdminApp } from '../src/pages/admin/AdminApp.tsx'
import { describeChanges } from '../src/pages/admin/promises/ChangeHistory.tsx'
import { commentError } from '../src/pages/admin/promises/PromiseComments.tsx'
import { formValuesFrom, needsReason, promiseFormErrorsFromApi, toUpdateInput, validatePromiseForm } from '../src/pages/admin/promises/promiseForm.ts'
import {
  adminPromisesHref,
  adminPromisesRoute,
  parseAdminPromiseFilters,
  toAdminPromiseQuery,
} from '../src/pages/admin/promises/promiseRoutes.ts'
import type {
  TeamMember,
  PromiseImportResult,
} from '../src/api/admin.ts'
import { admin, categories, documents, fakeAdminApi, fakeBackend, hashIs, httpError, member, openAt, politolog, promiseDetail, redaktor, samplePromises, type Account } from './admin-fakes.ts'
import { assertAbsent, assertFocused } from './assert-dom.ts'

/** The admin area logged in as `account`, opened at `hash`, with the sample promises (or `promises`). */
function openAs(account: Account, hash: string, promises = samplePromises(), team: TeamMember[] = []) {
  const backend = fakeBackend(account, { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, team, promises)
  openAt(hash)
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  return { backend, adminBackend, user: userEvent.setup() }
}

const table = () => screen.findByRole('table', { name: 'Sľuby v redakcii' })
const rowTitles = () =>
    within(screen.getByRole('table', { name: 'Sľuby v redakcii' }))
        .getAllByRole('row')
        .slice(1)
        .map(row => within(row).queryAllByRole('cell')[0]?.querySelector('a')?.textContent ?? row.textContent)
const listShows = (titles: string[]) => waitFor(() => assert.deepEqual(rowTitles(), titles))

beforeEach(() => openAt(''))
afterEach(cleanup)

// --- addresses, filters and form rules -------------------------------------------------

test('promise addresses and list filters in the URL', () => {
  assert.deepEqual(adminPromisesRoute('#/admin/sluby'), { view: 'list' })
  assert.deepEqual(adminPromisesRoute('#/admin/sluby?stav=navrh'), { view: 'list' })
  assert.deepEqual(adminPromisesRoute('#/admin/sluby/novy'), { view: 'new' })
  assert.deepEqual(adminPromisesRoute('#/admin/sluby/12'), { view: 'detail', id: 12 })
  assert.deepEqual(adminPromisesRoute('#/admin/sluby/12/upravit'), { view: 'edit', id: 12 })
  for (const hash of ['#/admin/sluby/abc', '#/admin/sluby/0', '#/admin/sluby/12/zmazat', '#/admin/sluby/12/upravit/x', '#/admin/sluby/novy/1']) {
    assert.deepEqual(adminPromisesRoute(hash), { view: 'unknown' }, hash)
  }

  const filters = parseAdminPromiseFilters('#/admin/sluby?q=dane&subjekt=ps&kategoria=dane&stav=navrh&strana=3')
  assert.deepEqual(filters, { q: 'dane', subject: 'ps', category: 'dane', state: 'navrh', withoutCategory: false, page: 3, size: 20 })
  assert.equal(adminPromisesHref(filters), '#/admin/sluby?q=dane&subjekt=ps&kategoria=dane&stav=navrh&strana=3')
  // Unknown values are ignored; defaults stay out of the URL.
  assert.deepEqual(parseAdminPromiseFilters('#/admin/sluby?stav=zmazany&strana=-2'), parseAdminPromiseFilters('#/admin/sluby'))
  assert.equal(adminPromisesHref({ page: 1 }), '#/admin/sluby')
  // "Bez kategórie" and a category exclude each other.
  const without = parseAdminPromiseFilters('#/admin/sluby?bez_kategorie=1&kategoria=dane')
  assert.equal(adminPromisesHref(without), '#/admin/sluby?bez_kategorie=1')
  assert.deepEqual(toAdminPromiseQuery(without), { q: undefined, subject: undefined, category: undefined, without_category: true, state: undefined, page: 1, page_size: 20 })

  // Page size: 10, 20 (default, left out of the URL), 50 or all; "all" has no page number.
  assert.equal(parseAdminPromiseFilters('#/admin/sluby?na_stranke=50').size, 50)
  assert.equal(parseAdminPromiseFilters('#/admin/sluby?na_stranke=1000').size, 20)
  assert.equal(adminPromisesHref({ size: 10, page: 2 }), '#/admin/sluby?na_stranke=10&strana=2')
  assert.equal(adminPromisesHref({ size: 20 }), '#/admin/sluby')
  const all = parseAdminPromiseFilters('#/admin/sluby?na_stranke=vsetky&strana=3')
  assert.deepEqual([all.size, all.page], ['all', 1])
  assert.equal(adminPromisesHref(all), '#/admin/sluby?na_stranke=vsetky')
  assert.equal(toAdminPromiseQuery(all).page_size, 200)
})

test('form rules: required fields, a reason only for changing a filled-in quote or page, PATCH sends only changes', () => {
  const empty = formValuesFrom()
  assert.deepEqual(Object.keys(validatePromiseForm(empty)).sort(), ['description', 'subject', 'title'])
  assert.equal(validatePromiseForm({ ...empty, subject: 'ps', title: 'A', description: 'B', page: '0' }).page, 'Strana musí byť celé číslo od 1.')

  const withSource = promiseDetail({ quote: 'Pôvodná citácia.', page: 12, document: documents[0] })
  const values = formValuesFrom(withSource)
  assert.equal(needsReason(values, withSource), false)
  assert.equal(needsReason({ ...values, quote: 'Nová citácia.' }, withSource), true)
  assert.equal(needsReason({ ...values, page: '13' }, withSource), true)
  assert.equal(needsReason({ ...values, page: '' }, withSource), true, 'clearing a filled-in page changes it too')
  // Adding a missing quote or page needs no reason.
  const noSource = promiseDetail()
  assert.equal(needsReason({ ...formValuesFrom(noSource), quote: 'Nová', page: '3' }, noSource), false)
  assert.ok(validatePromiseForm({ ...values, quote: 'Nová citácia.' }, withSource).reason)

  assert.deepEqual(toUpdateInput(values, withSource), {})
  assert.deepEqual(toUpdateInput({ ...values, category: 'dane', type: 'zakon' }, withSource), { category: 'dane', type: 'zakon' })
  assert.deepEqual(toUpdateInput({ ...values, category: '', page: '14', reason: ' Preklep v čísle strany. ' }, withSource), {
    category: null,
    page: 14,
    reason: 'Preklep v čísle strany.',
  })

  // Backend errors: pydantic list → fields, the service's own text → the message.
  const list = promiseFormErrorsFromApi(
      new ApiError('Údaje nie sú platné.', { kind: 'http', status: 422, detail: [{ loc: ['body', 'page'] }, { loc: ['body', 'document_id'] }] }),
  )
  assert.deepEqual(list.fields, { page: 'Skontroluj túto hodnotu.', documentId: 'Skontroluj túto hodnotu.' })
  assert.equal(list.message, 'Niektoré údaje nie sú platné. Oprav označené polia.')
  const reason = promiseFormErrorsFromApi(httpError(422, "Zmena poľa 'quote' potrebuje zdôvodnenie (reason)"))
  assert.equal(reason.message, "Zmena poľa 'quote' potrebuje zdôvodnenie (reason)")
  assert.ok(reason.fields.reason)
})

test('history entries read as Slovak field changes', () => {
  const lookups = { categories, documents }
  const entry = {
    id: 1,
    actor: { id: 3, name: 'Peter' },
    action: 'update',
    entity: 'promise',
    entity_id: 1,
    before: { category_id: 1, page: 12, search_text: 'x', subject_id: 1 },
    after: { category_id: 2, page: 14, search_text: 'y', subject_id: 2 },
    reason: 'Preklep',
    created_at: '2026-12-12T10:00:00Z',
  }
  assert.deepEqual(
      describeChanges(entry, lookups).map(change => [change.label, change.before, change.after]),
      [
        ['Subjekt', null, null],
        ['Kategória', 'Zdravotníctvo', 'Dane'],
        ['Strana', '12', '14'],
      ],
  )
  assert.deepEqual(describeChanges({ ...entry, action: 'create' }, lookups), [])
})

test('DataTable cards on phones keep the table semantics', () => {
  render(
      <DataTable
          caption="Sľuby"
          columns={[
            { key: 'title', header: 'Sľub', primary: true, cell: (row: { id: number; title: string }) => row.title },
            { key: 'id', header: 'Číslo', cell: row => row.id },
          ]}
          rows={[{ id: 7, title: 'Digitálny úrad' }]}
          rowKey={row => row.id}
          stackOnMobile
      />,
  )
  const grid = screen.getByRole('table', { name: 'Sľuby' })
  assert.deepEqual(
      within(grid)
          .getAllByRole('columnheader')
          .map(cell => cell.textContent),
      ['Sľub', 'Číslo'],
  )
  const [title, number] = within(grid).getAllByRole('cell')
  // The card label is only visual (the header already names the cell); the title has none.
  assert.equal(title.textContent, 'Digitálny úrad')
  assert.equal(number.querySelector('[aria-hidden="true"]')?.textContent, 'Číslo')
})

test('ScrollArea shows three records and scrolls the rest', () => {
  // jsdom has no layout: each record is 80 px tall with 20 px between them.
  const original = Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const index = Number(this.getAttribute('data-index') ?? -1)
    const top = index < 0 ? 0 : index * 100
    return { top, bottom: index < 0 ? 0 : top + 80, left: 0, right: 0, width: 0, height: 80, x: 0, y: top, toJSON: () => ({}) } as DOMRect
  }
  try {
    const list = (count: number) => (
        <ScrollArea label="História zmien">
          <ol>
            {Array.from({ length: count }, (_, index) => (
                <li key={index} data-index={index}>
                  Záznam {index + 1}
                </li>
            ))}
          </ol>
        </ScrollArea>
    )
    render(list(3))
    assertAbsent(screen.queryByRole('region', { name: 'História zmien' }), 'A scroll region for three records')

    cleanup()
    render(list(5))
    const region = screen.getByRole('region', { name: 'História zmien' })
    // The bottom of the third record (280 px) and a peek of the fourth.
    assert.equal(region.style.maxHeight, '308px')
    assert.equal(region.getAttribute('tabindex'), '0')
  } finally {
    Element.prototype.getBoundingClientRect = original
  }
})

// --- the list ----------------------------------------------------------------------------

test('the editor sees every promise including drafts, with state, and may add one', async () => {
  openAs(redaktor(), '#/admin/sluby')
  await screen.findByRole('heading', { level: 1, name: 'Správa sľubov' })
  await table()
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  assert.ok(screen.getByText('Nájdené: 3 sľuby'))
  const approved = screen.getByRole('row', { name: /Digitálny úrad/ })
  assert.ok(within(approved).getByText('Schválený'))
  assert.ok(within(approved).getByText('Bez kategórie'))
  assert.ok(within(screen.getByRole('row', { name: /Nižšie dane/ })).getByText('Návrh od AI'))
  assert.equal(screen.getByRole('link', { name: 'Pridať sľub' }).getAttribute('href'), '#/admin/sluby/novy')
  assert.equal(screen.getByRole('link', { name: 'Digitálny úrad' }).getAttribute('href'), '#/admin/sluby/3')
})

test('the political scientist reads the list but cannot add promises', async () => {
  openAs(politolog(), '#/admin/sluby')
  await table()
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  assertAbsent(screen.queryByRole('link', { name: 'Pridať sľub' }), '"Pridať sľub"')
})

test('search, filters and "bez kategórie" go to the URL and the editorial API', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby')
  await table()

  await user.type(screen.getByRole('searchbox', { name: 'Hľadať sľub' }), 'dane')
  await hashIs('#/admin/sluby?q=dane')
  await listShows(['Nižšie dane pre živnostníkov'])
  assert.ok(adminBackend.calls.includes('promises?q=dane&page=1&page_size=20'))

  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await hashIs('#/admin/sluby')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Stav' }), 'schvaleny')
  await hashIs('#/admin/sluby?stav=schvaleny')
  await listShows(['Digitálny úrad'])

  await user.selectOptions(screen.getByRole('combobox', { name: 'Stav' }), '')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Subjekt' }), 'smer-sd')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Kategória' }), 'dane')
  await hashIs('#/admin/sluby?subjekt=smer-sd&kategoria=dane')
  await listShows(['Nižšie dane pre živnostníkov'])

  await user.selectOptions(screen.getByRole('combobox', { name: 'Subjekt' }), '')
  await user.click(screen.getByRole('checkbox', { name: 'Len sľuby bez kategórie' }))
  await hashIs('#/admin/sluby?bez_kategorie=1')
  await listShows(['Digitálny úrad'])
  assert.equal((screen.getByRole('combobox', { name: 'Kategória' }) as HTMLSelectElement).disabled, true)
  assert.ok(adminBackend.calls.includes('promises?without_category=true&page=1&page_size=20'))

  await user.selectOptions(screen.getByRole('combobox', { name: 'Stav' }), 'navrh')
  await waitFor(() => assert.ok(screen.getByText('Žiadny sľub nezodpovedá filtrom.')))
})

test('paging through a long list', async () => {
  const many = Array.from({ length: 30 }, (_, index) => promiseDetail({ id: index + 1, slug: `slub-${index + 1}`, title: `Sľub číslo ${index + 1}` }))
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby', many)
  await table()
  await waitFor(() => assert.equal(rowTitles().length, 20))
  assert.ok(screen.getByText('Nájdené: 30 sľubov'))
  assert.ok(screen.getByRole('button', { name: 'Strana 2' }))
  assertAbsent(screen.queryByRole('button', { name: 'Strana 3' }), 'Page 3')
  await user.click(screen.getByRole('button', { name: 'Strana 2' }))
  await hashIs('#/admin/sluby?strana=2')
  await waitFor(() => assert.equal(rowTitles().length, 10))
  assert.equal(rowTitles()[0], 'Sľub číslo 21')
  assert.ok(adminBackend.calls.includes('promises?page=2&page_size=20'))

  // A new page size starts again from page 1.
  await user.selectOptions(screen.getByRole('combobox', { name: 'Na stránke' }), '10')
  await hashIs('#/admin/sluby?na_stranke=10')
  await waitFor(() => assert.equal(rowTitles().length, 10))
  assert.ok(screen.getByRole('button', { name: 'Strana 3' }))
  // "Zrušiť filtre" keeps the page size.
  await user.selectOptions(screen.getByRole('combobox', { name: 'Stav' }), 'navrh')
  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await hashIs('#/admin/sluby?na_stranke=10')
})

test('"Všetky" shows the whole list on one page, loading it 200 rows at a time', async () => {
  const many = Array.from({ length: 450 }, (_, index) => promiseDetail({ id: index + 1, slug: `slub-${index + 1}`, title: `Sľub číslo ${index + 1}` }))
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby', many)
  await table()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Na stránke' }), 'all')
  await hashIs('#/admin/sluby?na_stranke=vsetky')
  await waitFor(() => assert.equal(rowTitles().length, 450), { timeout: 5000 })
  assert.deepEqual(
      adminBackend.calls.filter(call => call.includes('page_size=200')),
      ['promises?page=1&page_size=200', 'promises?page=2&page_size=200', 'promises?page=3&page_size=200'],
  )
  assertAbsent(screen.queryByRole('navigation', { name: 'Stránkovanie' }), 'The paginator')
  assert.ok(screen.getByText('Nájdené: 450 sľubov'))
})

// --- the detail --------------------------------------------------------------------------

test('the detail shows the data and source; approving needs a quote, page and document', async () => {
  openAs(redaktor(), '#/admin/sluby/1')
  await screen.findByRole('heading', { level: 1, name: 'Nemocnica v každom okrese' })
  const source = screen.getByRole('region', { name: 'Zdroj sľubu' })
  assert.equal(within(source).getAllByText('Chýba').length, 3)
  const approve = screen.getByRole('button', { name: 'Schváliť' }) as HTMLButtonElement
  assert.equal(approve.disabled, true)
  assert.ok(screen.getByText('Pred schválením doplň: doslovná citácia, strana, dokument.'))
  assert.ok(within(screen.getByRole('region', { name: 'Dôkazy (0)' })).getByText('Zatiaľ bez dôkazov.'))
  assert.ok(await within(screen.getByRole('region', { name: 'História zmien' })).findByText('Zatiaľ bez zmien.'))
})

test('"Späť na zoznam sľubov" returns to the list with its filters', async () => {
  const { user } = openAs(politolog(), '#/admin/sluby?stav=navrh&subjekt=smer-sd')
  await table()
  await user.click(await screen.findByRole('link', { name: 'Nižšie dane pre živnostníkov' }))
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  assert.equal(screen.getByRole('link', { name: 'Späť na zoznam sľubov' }).getAttribute('href'), '#/admin/sluby?stav=navrh&subjekt=smer-sd')
})

test('approving after a confirmation publishes the promise and adds it to the history', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/2')
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  await user.click(screen.getByRole('button', { name: 'Schváliť' }))
  const dialog = await screen.findByRole('dialog', { name: 'Schváliť sľub?' })
  // Focus starts on "Zrušiť", never on the action itself.
  assertFocused(within(dialog).getByRole('button', { name: 'Zrušiť' }), '"Zrušiť"')
  await user.click(within(dialog).getByRole('button', { name: 'Schváliť' }))

  await screen.findByText('Sľub je schválený a zobrazuje sa na verejnom webe.')
  assert.ok(adminBackend.calls.includes('approve 2'))
  await waitFor(() => assertAbsent(screen.queryByRole('button', { name: 'Schváliť' }), '"Schváliť" after approving'))
  const history = screen.getByRole('region', { name: 'História zmien' })
  await within(history).findByText('Sľub schválený')
  assert.ok(within(history).getByText('Návrh'))
  assert.ok(screen.getByRole('link', { name: /Zobraziť na verejnom webe/ }))
})

test('rejecting needs a reason, which goes to the history', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/3')
  await screen.findByRole('heading', { level: 1, name: 'Digitálny úrad' })
  await user.click(screen.getByRole('button', { name: 'Zamietnuť' }))
  const dialog = await screen.findByRole('dialog', { name: 'Zamietnuť sľub?' })
  const reason = within(dialog).getByRole('textbox', { name: 'Dôvod zamietnutia' })
  assertFocused(reason, 'The reason')

  await user.click(within(dialog).getByRole('button', { name: 'Zamietnuť' }))
  assert.ok(within(dialog).getByText('Napíš dôvod zamietnutia (aspoň 3 znaky).'))
  assert.equal(adminBackend.calls.filter(call => call.startsWith('reject')).length, 0)

  await user.type(reason, 'Duplicita sľubu č. 1')
  await user.click(within(dialog).getByRole('button', { name: 'Zamietnuť' }))
  await screen.findByText('Sľub je zamietnutý a verejnosť ho nevidí.')
  await within(screen.getByRole('region', { name: 'História zmien' })).findByText('Duplicita sľubu č. 1')
  assert.equal(adminBackend.audit[0].reason, 'Duplicita sľubu č. 1')
  // A rejected promise can be restored by approving it again.
  assert.ok(screen.getByRole('button', { name: 'Obnoviť a schváliť' }))
})

test("the backend's refusal stays in the dialog", async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/2')
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  await user.click(screen.getByRole('button', { name: 'Schváliť' }))
  const dialog = await screen.findByRole('dialog', { name: 'Schváliť sľub?' })
  adminBackend.failNext(httpError(409, "Sľub už je v stave 'schvaleny'"))
  await user.click(within(dialog).getByRole('button', { name: 'Schváliť' }))
  assert.equal((await within(dialog).findByRole('alert')).textContent, "Sľub už je v stave 'schvaleny'")
})

test('the political scientist reads the detail without the editor actions', async () => {
  openAs(politolog(), '#/admin/sluby/2')
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  for (const name of ['Upraviť', 'Schváliť', 'Zamietnuť']) {
    assertAbsent(screen.queryByRole('button', { name }) ?? screen.queryByRole('link', { name }), `"${name}"`)
  }
  assert.ok(screen.getByText(/Sľuby pridáva, upravuje a schvaľuje redaktor/))
  assert.ok(screen.getByText('„Znížime daň z príjmu živnostníkov na 15 %.“'))
})

test('a promise that does not exist', async () => {
  openAs(redaktor(), '#/admin/sluby/99')
  await screen.findByText('Sľub sa nenašiel')
  cleanup()
  const { user } = openAs(redaktor(), '#/admin/sluby/abc')
  await screen.findByText('Sľub sa nenašiel')
  await user.click(screen.getByRole('button', { name: 'Na zoznam sľubov' }))
  // The list as it was last opened (earlier tests may have left filters on it).
  await waitFor(() => assert.match(window.location.hash, /^#\/admin\/sluby(\?|$)/))
  await table()
})

// --- the forms ---------------------------------------------------------------------------

test('adding a promise: checks the fields, then saves a draft and opens its detail', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/novy')
  await screen.findByRole('heading', { level: 1, name: 'Nový sľub' })
  const save = await screen.findByRole('button', { name: 'Pridať sľub' })

  await user.click(save)
  assert.ok(screen.getByText('Vyber politický subjekt.'))
  assert.ok(screen.getByText('Napíš názov sľubu.'))
  assertFocused(screen.getByRole('combobox', { name: 'Politický subjekt' }), 'The first field with an error')
  assert.equal(adminBackend.calls.includes('create'), false)

  await user.selectOptions(screen.getByRole('combobox', { name: 'Politický subjekt' }), 'ps')
  await user.type(screen.getByRole('textbox', { name: /^Názov/ }), 'Lacnejšie škôlky')
  await user.type(screen.getByRole('textbox', { name: /^Popis/ }), 'Škôlka zadarmo pre každé dieťa.')
  await user.selectOptions(screen.getByRole('combobox', { name: /^Kategória/ }), 'dane')
  await user.selectOptions(screen.getByRole('combobox', { name: /^Typ sľubu/ }), 'zakon')
  await user.selectOptions(screen.getByRole('combobox', { name: /^Dokument/ }), '11')
  await user.type(screen.getByRole('textbox', { name: /^Strana/ }), '7')
  await user.click(save)

  await hashIs('#/admin/sluby/4')
  await screen.findByRole('heading', { level: 1, name: 'Lacnejšie škôlky' })
  assert.ok(screen.getByText('Sľub je pridaný ako návrh.'))
  const created = adminBackend.promises.find(promise => promise.id === 4)
  assert.equal(created?.subject.slug, 'ps')
  assert.equal(created?.category?.slug, 'dane')
  assert.equal(created?.type, 'zakon')
  assert.equal(created?.document?.id, 11)
  assert.equal(created?.page, 7)
  assert.equal(created?.state, 'navrh')
})

test('editing category and type sends only those fields', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/1/upravit')
  await screen.findByRole('heading', { level: 1, name: 'Upraviť sľub' })
  await user.selectOptions(await screen.findByRole('combobox', { name: /^Kategória/ }), '')
  await user.selectOptions(screen.getByRole('combobox', { name: /^Typ sľubu/ }), 'stavba')
  assertAbsent(screen.queryByRole('textbox', { name: /Zdôvodnenie/ }), 'The reason field')
  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))

  await hashIs('#/admin/sluby/1')
  await screen.findByText('Zmeny sú uložené.')
  assert.deepEqual(adminBackend.audit[0].after, { category: null, type: 'stavba' })
  const history = await within(screen.getByRole('region', { name: 'História zmien' })).findByText('Sľub upravený')
  assert.ok(history)
})

test('changing a filled-in quote asks for a reason', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/2/upravit')
  const quote = await screen.findByRole('textbox', { name: /^Doslovná citácia/ })
  await user.clear(quote)
  await user.type(quote, 'Znížime daň z príjmu živnostníkov na 10 %.')
  const reason = screen.getByRole('textbox', { name: /Zdôvodnenie zmeny citácie alebo strany/ })

  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))
  assert.ok(screen.getByText('Napíš, prečo meníš citáciu alebo stranu (aspoň 3 znaky).'))
  assertFocused(reason, 'The reason field')
  assert.equal(adminBackend.calls.includes('update 2'), false)

  await user.type(reason, 'Oprava podľa originálu programu.')
  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))
  await hashIs('#/admin/sluby/2')
  assert.equal(adminBackend.audit[0].reason, 'Oprava podľa originálu programu.')
  assert.ok(await screen.findByText('Oprava podľa originálu programu.'))
})

test('a save refused by the backend shows its message', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/sluby/1/upravit')
  const title = await screen.findByRole('textbox', { name: /^Názov/ })
  await user.type(title, ' v Prešove')
  adminBackend.failNext(httpError(422, "Neznámy subjekt 'xyz'"))
  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))
  const alert = await screen.findByRole('alert')
  assert.equal(alert.textContent, "Neznámy subjekt 'xyz'")
  await waitFor(() => {
    assertFocused(alert.parentElement, 'The error message')
  })
  assert.equal(window.location.hash, '#/admin/sluby/1/upravit')
})

test('the forms are only for the editor (and the admin)', async () => {
  openAs(politolog(), '#/admin/sluby/novy')
  await screen.findByText('Sem nemáš prístup')
  assertAbsent(screen.queryByRole('button', { name: 'Pridať sľub' }), 'The form')
  cleanup()
  openAs(admin({ totp_enabled: true }), '#/admin/sluby/1/upravit')
  assert.ok(await screen.findByRole('button', { name: 'Uložiť zmeny' }))
})

// --- comments of political scientists ------------------------------------------------------

/** Promise 2 with a comment by another political scientist (id 99) and one by Jana (id 2). */
function withComments() {
  const promises = samplePromises()
  promises[1].comments = [
    { id: 1, author_id: 99, author_role: 'politológ', text: 'Cudzí komentár.', created_at: '2026-12-01T10:00:00Z', updated_at: null },
    { id: 2, author_id: 2, author_role: 'politológ', text: 'Môj starší komentár.', created_at: '2026-12-02T10:00:00Z', updated_at: null },
  ]
  return promises
}

const comments = () => screen.getByRole('region', { name: 'Komentáre politológov' })

/** The author line of each comment, in order: name and account type. */
const authorLines = () =>
    within(comments())
        .getAllByRole('listitem')
        .map(item => item.querySelector('p')?.textContent)

test('each comment shows who wrote it: name and account type', async () => {
  const promises = withComments()
  promises[1].comments.push(
      { id: 3, author_id: 1, author_role: 'redakcia', text: 'Doplnené redakciou.', created_at: '2026-12-03T10:00:00Z', updated_at: null },
      { id: 4, author_id: 77, author_role: 'politológ', text: 'Autor sa nedá zistiť.', created_at: '2026-12-04T10:00:00Z', updated_at: null },
      { id: 5, author_id: null, author_role: 'politológ', text: 'Autor má zmazaný účet.', created_at: '2026-12-05T10:00:00Z', updated_at: null },
  )
  const team = [member(politolog({ id: 99, name: 'Marek Horváth' })), member(politolog()), member(admin({ totp_enabled: true }))]
  const { adminBackend } = openAs(redaktor(), '#/admin/sluby/2', promises, team)
  await within(await screen.findByRole('region', { name: 'Komentáre politológov' })).findByText('Marek Horváth')
  await waitFor(() =>
      assert.deepEqual(authorLines(), [
        'Marek HorváthPolitológ',
        'JanaPolitológ',
        'AdminAdministrátor',
        // Not found in the audit log: the account type stands in for the name.
        'Politológ',
        // A deleted account: no name, the account type is still known.
        'Zmazaný účetPolitológ',
      ]),
  )
  // One lookup per author, none for the deleted account.
  assert.deepEqual(adminBackend.calls.filter(call => call.startsWith('audit by')).sort(), ['audit by 1', 'audit by 2', 'audit by 77', 'audit by 99'])
})

test('the political scientist adds a comment; an empty one is not sent', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/sluby/2')
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  assert.ok(screen.getByText(/Ty k nim píšeš komentáre/))
  const field = within(comments()).getByRole('textbox', { name: /^Nový komentár/ })

  await user.type(field, '   ')
  await user.click(within(comments()).getByRole('button', { name: 'Pridať komentár' }))
  assert.ok(within(comments()).getByText('Napíš text komentára.'))
  assertFocused(field, 'The comment field')
  assert.equal(adminBackend.calls.includes('comment 2'), false)

  await user.clear(field)
  await user.type(field, 'Hranica obratu sedí s programom.')
  await user.click(within(comments()).getByRole('button', { name: 'Pridať komentár' }))
  await within(comments()).findByText('Komentár je pridaný. Sľub je teraz dovysvetlený.')
  await within(comments()).findByText('Hranica obratu sedí s programom.')
  // Jana's own comment: her name, "(ty)" and the account type.
  assert.ok(within(comments()).getByText('Jana'))
  assert.ok(within(comments()).getByText('(ty)'))
  assert.ok(within(comments()).getByText('Politológ'))
  assert.equal((field as HTMLTextAreaElement).value, '')
  assert.equal(adminBackend.promises[1].comments[0].author_role, 'politológ')
})

test('the political scientist edits and deletes only their own comments', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/sluby/2', withComments())
  await within(await screen.findByRole('region', { name: 'Komentáre politológov' })).findByText('Cudzí komentár.')
  // Only Jana's comment has the buttons.
  assert.equal(within(comments()).getAllByRole('button', { name: /^Upraviť komentár/ }).length, 1)
  assert.equal(within(comments()).getAllByRole('button', { name: /^Zmazať komentár/ }).length, 1)

  await user.click(within(comments()).getByRole('button', { name: /^Upraviť komentár/ }))
  const edit = within(comments()).getByRole('textbox', { name: 'Upraviť komentár' })
  assertFocused(edit, 'The edit field')
  await user.clear(edit)
  await user.type(edit, 'Môj opravený komentár.')
  await user.click(within(comments()).getByRole('button', { name: 'Uložiť komentár' }))
  await within(comments()).findByText('Komentár je upravený.')
  await within(comments()).findByText('Môj opravený komentár.')
  assert.ok(adminBackend.calls.includes('edit comment 2'))

  await user.click(within(comments()).getByRole('button', { name: /^Zmazať komentár/ }))
  const dialog = await screen.findByRole('dialog', { name: 'Zmazať komentár?' })
  await user.click(within(dialog).getByRole('button', { name: 'Zmazať' }))
  await within(comments()).findByText('Komentár je zmazaný.')
  await waitFor(() => assertAbsent(within(comments()).queryByText('Môj opravený komentár.'), 'The deleted comment'))
  assert.deepEqual(
      adminBackend.promises[1].comments.map(comment => comment.id),
      [1],
  )
})

test("the editor reads comments but cannot write; the admin may change anyone's", async () => {
  openAs(redaktor(), '#/admin/sluby/2', withComments())
  await within(await screen.findByRole('region', { name: 'Komentáre politológov' })).findByText('Cudzí komentár.')
  assertAbsent(within(comments()).queryByRole('textbox', { name: /Nový komentár/ }), 'The comment form')
  assertAbsent(within(comments()).queryByRole('button', { name: /^Upraviť komentár/ }), 'Editing comments')
  cleanup()

  openAs(admin({ totp_enabled: true }), '#/admin/sluby/2', withComments())
  await within(await screen.findByRole('region', { name: 'Komentáre politológov' })).findByText('Cudzí komentár.')
  assert.equal(within(comments()).getAllByRole('button', { name: /^Upraviť komentár/ }).length, 2)
  assert.ok(within(comments()).getByText(/s označením „redakcia“/))
})

// --- F-15: the "dovysvetlený" flag and comment validation --------------------------------

const explainedBadge = () => screen.queryByText('Dovysvetlený', { selector: 'span' })

test('a political scientist\'s first comment makes the promise "dovysvetlený"; deleting it takes that back', async () => {
  const { user } = openAs(politolog(), '#/admin/sluby/2')
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  assertAbsent(explainedBadge(), 'The "Dovysvetlený" badge')
  assert.ok(within(comments()).getByText(/Sľub zatiaľ nie je dovysvetlený/))
  // Commenting is not verifying.
  assert.ok(within(comments()).getByText(/Verdikt tým nie je overený ani zmenený/))

  await user.type(within(comments()).getByRole('textbox', { name: /^Nový komentár/ }), 'Vysvetlenie pre verejnosť.')
  await user.click(within(comments()).getByRole('button', { name: 'Pridať komentár' }))
  await within(comments()).findByText('Komentár je pridaný. Sľub je teraz dovysvetlený.')
  await waitFor(() => assert.ok(explainedBadge()))
  assert.ok(within(comments()).getByText('Sľub je dovysvetlený – má komentár politológa.'))

  await user.click(within(comments()).getByRole('button', { name: /^Zmazať komentár/ }))
  await user.click(within(await screen.findByRole('dialog', { name: 'Zmazať komentár?' })).getByRole('button', { name: 'Zmazať' }))
  await within(comments()).findByText('Komentár je zmazaný. Sľub už nie je dovysvetlený.')
  await waitFor(() => assertAbsent(explainedBadge(), 'The "Dovysvetlený" badge after deleting'))
})

test("an admin's comment does not make the promise \"dovysvetlený\"", async () => {
  const { user } = openAs(admin({ totp_enabled: true }), '#/admin/sluby/2')
  const field = await screen.findByRole('textbox', { name: /^Nový komentár/ })
  assert.ok(within(comments()).getByText(/Komentár administrátora sľub nedovysvetľuje/))
  await user.type(field, 'Poznámka redakcie.')
  await user.click(within(comments()).getByRole('button', { name: 'Pridať komentár' }))
  await within(comments()).findByText('Komentár je pridaný.')
  await within(comments()).findByText('Poznámka redakcie.')
  assertAbsent(explainedBadge(), 'The "Dovysvetlený" badge')
  assert.ok(within(comments()).getByText(/Sľub zatiaľ nie je dovysvetlený/))
})

test('comment text: a character counter, the 5000 limit and the same rules as the backend', async () => {
  assert.equal(commentError('   '), 'Napíš text komentára.')
  assert.equal(commentError('x'.repeat(5000)), null)
  assert.match(commentError('x'.repeat(5001)) ?? '', /^Komentár môže mať najviac 5\s000 znakov\.$/)

  const { adminBackend, user } = openAs(politolog(), '#/admin/sluby/2')
  const field = await screen.findByRole('textbox', { name: /^Nový komentár/ })
  await user.type(field, 'Ahoj')
  const counter = within(comments()).getByText(/^4 \/ 5\s000 znakov$/)
  // The count is part of the field's description.
  assert.ok(field.getAttribute('aria-describedby')?.split(' ').includes(counter.id))

  fireEvent.change(field, { target: { value: 'x'.repeat(5000) } })
  assert.ok(within(comments()).getByText(/^5\s000 \/ 5\s000 znakov$/))
  assert.ok(within(comments()).getByText(/^Dosiahnutý limit 5\s000 znakov\.$/))

  // Longer text (the browser limit is bypassed here) is not sent.
  fireEvent.change(field, { target: { value: 'x'.repeat(5001) } })
  await user.click(within(comments()).getByRole('button', { name: 'Pridať komentár' }))
  assert.ok(within(comments()).getByText(/^Komentár môže mať najviac 5\s000 znakov\.$/))
  assert.equal(adminBackend.calls.includes('comment 2'), false)
})


// --- Promise import page -----------------------------------------

test('promise import route has its own address', () => {
  assert.deepEqual(
      adminPromisesRoute('#/admin/sluby/import'),
      { view: 'import' },
  )

  assert.deepEqual(
      adminPromisesRoute('#/admin/sluby/import/1'),
      { view: 'unknown' },
  )
})

test('the editor can open the import page and return to the promise list', async () => {
  const { user } = openAs(redaktor(), '#/admin/sluby')

  const importLink = await screen.findByRole('link', {
    name: 'Importovať sľuby',
  })

  assert.equal(
      importLink.getAttribute('href'),
      '#/admin/sluby/import',
  )

  await user.click(importLink)

  assert.ok(
      await screen.findByRole('heading', {
        name: 'Import sľubov',
      }),
  )

  await user.click(
      screen.getByRole('link', {
        name: 'Späť na zoznam sľubov',
      }),
  )

  assert.ok(
      await screen.findByRole('heading', {
        name: 'Správa sľubov',
      }),
  )
})

test('the admin can open the promise import page', async () => {
  openAs(
      admin({ totp_enabled: true }),
      '#/admin/sluby/import',
  )

  assert.ok(
      await screen.findByRole('heading', {
        name: 'Import sľubov',
      }),
  )
})

test('the political scientist cannot access promise import', async () => {
  openAs(politolog(), '#/admin/sluby')

  await screen.findByRole('table', {
    name: 'Sľuby v redakcii',
  })

  assert.equal(
      screen.queryByRole('link', {
        name: 'Importovať sľuby',
      }),
      null,
  )

  cleanup()

  const { adminBackend } = openAs(
      politolog(),
      '#/admin/sluby/import',
  )

  await screen.findByText('Sem nemáš prístup')

  assert.equal(
      screen.queryByRole('heading', {
        name: 'Import sľubov',
      }),
      null,
  )
  assert.deepEqual(adminBackend.calls, [])
})


// --- Promise import file selection -------------------------------

const importTestPromise = {
  strana: 'Test',
  nazov: 'Testovací sľub',
  telo: 'Text testovacieho sľubu.',
}

function createImportTestFile(
    content: string,
    name = 'sluby.json',
) {
  return new window.File([content], name, {
    type: 'application/json',
  })
}

test('selecting a valid JSON file shows its name and promise count', async () => {
  const { user, adminBackend } = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  const file = createImportTestFile(
      JSON.stringify({
        sluby: [
          importTestPromise,
          {
            ...importTestPromise,
            nazov: 'Druhý testovací sľub',
          },
        ],
      }),
  )

  await user.upload(input, file)

  assert.ok(
      await screen.findByText(
          'Základná kontrola JSON úspešná.',
      ),
  )

  assert.ok(screen.getByText('sluby.json'))
  assert.ok(screen.getByText('Počet sľubov v súbore'))
  assert.ok(screen.getByText('2'))

  // Selecting a file does not send anything to the backend.
  assert.deepEqual(adminBackend.calls, [])
})

test('selecting an invalid JSON file shows a validation error', async () => {
  const { user, adminBackend } = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  await user.upload(
      input,
      createImportTestFile('{invalid json}', 'chybny.json'),
  )

  assert.ok(
      await screen.findByText(
          'Súbor neobsahuje platný JSON.',
      ),
  )

  assert.equal(
      screen.queryByText('Počet sľubov v súbore'),
      null,
  )

  assert.deepEqual(adminBackend.calls, [])
})

test('removing a selected file clears its preview', async () => {
  const { user } = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  ) as HTMLInputElement

  const file = createImportTestFile(
      JSON.stringify({ sluby: [importTestPromise] }),
  )

  await user.upload(input, file)

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Odstrániť súbor',
      }),
  )

  assert.equal(screen.queryByText('sluby.json'), null)
  assert.equal(input.value, '')
  assert.equal(input.files?.length, 0)

  assert.equal(
      screen.queryByText('Počet sľubov v súbore'),
      null,
  )

  // The same file can be selected again.
  await user.upload(input, file)

  assert.ok(
      await screen.findByText(
          'Základná kontrola JSON úspešná.',
      ),
  )
})

test('replacing a valid file clears its previous validation result', async () => {
  const { user } = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  await user.upload(
      input,
      createImportTestFile(
          JSON.stringify({ sluby: [importTestPromise] }),
      ),
  )

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  await user.upload(
      input,
      createImportTestFile('{}', 'chybny.json'),
  )

  assert.ok(
      await screen.findByText(
          'JSON musí obsahovať pole "sluby".',
      ),
  )

  assert.equal(
      screen.queryByText('Základná kontrola JSON úspešná.'),
      null,
  )

  assert.equal(
      screen.queryByText('Počet sľubov v súbore'),
      null,
  )
})

test('files without the JSON extension are rejected', async () => {
  const { adminBackend } = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  const file = new window.File(
      ['Example text'],
      'document.txt',
      { type: 'text/plain' },
  )

  // Bypass the browser's accept filter to test our validation.
  fireEvent.change(input, {
    target: { files: [file] },
  })

  assert.ok(
      await screen.findByText(
          'Vyber súbor s príponou .json.',
      ),
  )

  assert.deepEqual(adminBackend.calls, [])
})


// --- Promise import submission -----------------------------------

async function openReadyImport() {
  const context = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  await context.user.upload(
      input,
      createImportTestFile(
          JSON.stringify({
            sluby: [importTestPromise],
          }),
      ),
  )

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  return context
}

test('import requires a valid selected file', async () => {
  const { user, adminBackend } = openAs(
      redaktor(),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  assert.equal(
      screen.queryByRole('button', {
        name: 'Importovať sľuby',
      }),
      null,
  )

  await user.upload(
      input,
      createImportTestFile('{}'),
  )

  await screen.findByText(
      'JSON musí obsahovať pole "sluby".',
  )

  assert.equal(
      screen.queryByRole('button', {
        name: 'Importovať sľuby',
      }),
      null,
  )

  assert.deepEqual(adminBackend.calls, [])
})

test('cancelling the import confirmation sends no request', async () => {
  const { user, adminBackend } = await openReadyImport()

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  assert.deepEqual(adminBackend.calls, [])

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Zrušiť',
      }),
  )

  await waitFor(() => {
    assert.equal(screen.queryByRole('dialog'), null)
  })

  assert.deepEqual(adminBackend.calls, [])
  assert.ok(screen.getByText('sluby.json'))
})


test('confirming the import sends the selected data to the API', async () => {
  const { user, adminBackend } = await openReadyImport()

  const originalImport = adminBackend.api.importPromises

  adminBackend.api.importPromises = async (
      input,
      options,
  ) => {
    assert.deepEqual(input, {
      sluby: [importTestPromise],
    })

    assert.equal(options?.timeoutMs, 120_000)

    return originalImport(input, options)
  }

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  assert.ok(
      await screen.findByText(
          'Import bol úspešne dokončený.',
      ),
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )

  assert.equal(
      screen.queryByRole('button', {
        name: 'Importovať sľuby',
      }),
      null,
  )

  assert.ok(
      screen.getByRole('button', {
        name: 'Importovať ďalší súbor',
      }),
  )
})


test('an import in progress prevents repeated submission', async () => {
  const { user, adminBackend } = await openReadyImport()

  let finish!: (result: PromiseImportResult) => void

  const pending = new Promise<PromiseImportResult>(
      resolve => {
        finish = resolve
      },
  )

  const originalImport = adminBackend.api.importPromises

  adminBackend.api.importPromises = async (
      input,
      options,
  ) => {
    await originalImport(input, options)
    return pending
  }

  const input = screen.getByLabelText(
      'Vybrať JSON súbor',
  ) as HTMLInputElement

  const remove = screen.getByRole('button', {
    name: 'Odstrániť súbor',
  }) as HTMLButtonElement

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  const busyButton = await within(dialog).findByRole(
      'button',
      { name: 'Importujem…' },
  ) as HTMLButtonElement

  assert.equal(busyButton.disabled, true)
  assert.equal(input.disabled, true)
  assert.equal(remove.disabled, true)

  await user.click(busyButton)

  fireEvent.submit(busyButton.closest('form')!)

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )

  await act(async () => {
    finish({
      created: 1,
      updated: 0,
      skipped: 0,
      verdicts: 0,
      evidence: 0,
    })
  })

  assert.ok(
      await screen.findByText(
          'Import bol úspešne dokončený.',
      ),
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})

test('a refused import preserves the selected file', async () => {
  const { user, adminBackend } = await openReadyImport()

  adminBackend.failNext(
      httpError(422, 'Importný súbor nie je platný.'),
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  assert.ok(
      await screen.findByText(
          'Importný súbor nie je platný.',
      ),
  )

  assert.ok(screen.getByText('sluby.json'))

  assert.equal(
      screen.queryByText(
          'Import bol úspešne dokončený.',
      ),
      null,
  )

  const button = screen.getByRole('button', {
    name: 'Importovať sľuby',
  }) as HTMLButtonElement

  assert.equal(button.disabled, false)
})

test('an uncertain import result warns against immediate retry', async () => {
  const { user, adminBackend } = await openReadyImport()

  adminBackend.failNext(
      new ApiError('Server neodpovedá.', {
        kind: 'timeout',
      }),
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  assert.ok(
      await screen.findByText(
          /Výsledok importu sa nepodarilo potvrdiť/,
      ),
  )

  const button = screen.getByRole('button', {
    name: 'Importovať sľuby',
  }) as HTMLButtonElement

  assert.equal(button.disabled, true)

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})

test('an expired session during import returns to login', async () => {
  const {
    user,
    backend,
    adminBackend,
  } = await openReadyImport()

  backend.expire()

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  assert.ok(
      await screen.findByText(
          'Platnosť prihlásenia vypršala. Prihlás sa znova.',
      ),
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})


// --- Promise import results --------------------------------------

test('successful import displays all returned statistics', async () => {
  const { user, adminBackend } = await openReadyImport()

  const originalImport = adminBackend.api.importPromises

  const result: PromiseImportResult = {
    created: 1,
    updated: 0,
    skipped: 0,
    verdicts: 1,
    evidence: 2,
  }

  adminBackend.api.importPromises = async (
      input,
      options,
  ) => {
    await originalImport(input, options)
    return result
  }

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  const results = await screen.findByRole('region', {
    name: 'Výsledky importu',
  })

  const statistics = [
    ['Vytvorené sľuby', '1'],
    ['Aktualizované sľuby', '0'],
    ['Preskočené sľuby', '0'],
    ['Pridané verdikty', '1'],
    ['Pridané dôkazy', '2'],
  ]

  for (const [label, value] of statistics) {
    const term = within(results).getByText(label)

    assert.equal(
        term.nextElementSibling?.textContent,
        value,
    )
  }

  const link = within(results).getByRole('link', {
    name: 'Zobraziť sľuby',
  })

  assert.equal(
      link.getAttribute('href'),
      '#/admin/sluby',
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )

  await user.click(link)

  assert.ok(
      await screen.findByRole('heading', {
        name: 'Správa sľubov',
      }),
  )
})

test('importing another file clears previous results', async () => {
  const { user, adminBackend } = await openReadyImport()

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  await screen.findByRole('region', {
    name: 'Výsledky importu',
  })

  // The fake importer skips every promise by default.
  assert.ok(
      screen.getByText(
          'Žiadny sľub nebol vytvorený ani aktualizovaný.',
      ),
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať ďalší súbor',
      }),
  )

  assert.equal(
      screen.queryByRole('region', {
        name: 'Výsledky importu',
      }),
      null,
  )

  assert.equal(
      screen.queryByText('sluby.json'),
      null,
  )

  const input = screen.getByLabelText(
      'Vybrať JSON súbor',
  ) as HTMLInputElement

  assert.equal(input.value, '')
  assert.equal(input.files?.length, 0)

  await user.upload(
      input,
      createImportTestFile(
          JSON.stringify({
            sluby: [importTestPromise],
          }),
          'dalsi.json',
      ),
  )

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  assert.ok(screen.getByText('dalsi.json'))

  const button = screen.getByRole('button', {
    name: 'Importovať sľuby',
  }) as HTMLButtonElement

  assert.equal(button.disabled, false)

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})

test('import displays detailed backend validation errors', async () => {
  const { user, adminBackend } = await openReadyImport()

  adminBackend.failNext(
      new ApiError('Požiadavka nie je platná.', {
        kind: 'http',
        status: 422,
        detail: [
          {
            loc: [
              'body',
              'sluby',
              0,
              'strana_programu',
            ],
            type: 'greater_than_equal',
            msg: 'Input should be greater than or equal to 1',
            ctx: { ge: 1 },
          },
          {
            loc: [
              'body',
              'sluby',
              0,
              'confidence',
            ],
            type: 'less_than_equal',
            msg: 'Input should be less than or equal to 1',
            ctx: { le: 1 },
          },
        ],
      }),
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  await screen.findByText(
      'Importný súbor obsahuje neplatné údaje.',
  )

  assert.ok(
      screen.getByText('Sľub č. 1 – strana_programu'),
  )

  assert.ok(
      screen.getByText('Hodnota musí byť aspoň 1.'),
  )

  assert.ok(
      screen.getByText('Sľub č. 1 – confidence'),
  )

  assert.ok(
      screen.getByText('Hodnota môže byť najviac 1.'),
  )

  assert.ok(screen.getByText('sluby.json'))

  assert.equal(
      screen.queryByRole('region', {
        name: 'Výsledky importu',
      }),
      null,
  )

  const input = screen.getByLabelText(
      'Vybrať JSON súbor',
  )

  await user.upload(
      input,
      createImportTestFile(
          JSON.stringify({
            sluby: [importTestPromise],
          }),
          'opraveny.json',
      ),
  )

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  assert.equal(
      screen.queryByText(
          'Importný súbor obsahuje neplatné údaje.',
      ),
      null,
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})


// --- Complete promise import workflow ----------------------------

test('an administrator with 2FA can submit an import', async () => {
  const { user, adminBackend } = openAs(
      admin({ totp_enabled: true }),
      '#/admin/sluby/import',
  )

  const input = await screen.findByLabelText(
      'Vybrať JSON súbor',
  )

  await user.upload(
      input,
      createImportTestFile(
          JSON.stringify({
            sluby: [importTestPromise],
          }),
      ),
  )

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  assert.ok(
      await screen.findByRole('region', {
        name: 'Výsledky importu',
      }),
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})

test('import handles a forbidden backend response', async () => {
  const { user, adminBackend } = await openReadyImport()

  adminBackend.failNext(
      httpError(403, 'Forbidden'),
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  const dialog = await screen.findByRole('dialog')

  await user.click(
      within(dialog).getByRole('button', {
        name: 'Potvrdiť import',
      }),
  )

  assert.ok(
      await screen.findByText(
          'Na túto akciu nemáš oprávnenie.',
      ),
  )

  assert.ok(screen.getByText('sluby.json'))

  assert.equal(
      screen.queryByRole('region', {
        name: 'Výsledky importu',
      }),
      null,
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises'],
  )
})

test('a corrected file can be imported after validation fails', async () => {
  const { user, adminBackend } = await openReadyImport()

  adminBackend.failNext(
      new ApiError('Požiadavka nie je platná.', {
        kind: 'http',
        status: 422,
        detail: [
          {
            loc: ['body', 'sluby', 0, 'confidence'],
            msg: 'Input should be less than or equal to 1',
            type: 'less_than_equal',
            ctx: { le: 1 },
          },
        ],
      }),
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  await user.click(
      within(await screen.findByRole('dialog'))
          .getByRole('button', {
            name: 'Potvrdiť import',
          }),
  )

  await screen.findByText(
      'Importný súbor obsahuje neplatné údaje.',
  )

  const corrected = {
    sluby: [
      {
        ...importTestPromise,
        confidence: 0.8,
      },
    ],
  }

  const originalImport = adminBackend.api.importPromises

  adminBackend.api.importPromises = async (
      input,
      options,
  ) => {
    assert.deepEqual(input, corrected)

    await originalImport(input, options)

    return {
      created: 1,
      updated: 0,
      skipped: 0,
      verdicts: 0,
      evidence: 0,
    }
  }

  await user.upload(
      screen.getByLabelText('Vybrať JSON súbor'),
      createImportTestFile(
          JSON.stringify(corrected),
          'opraveny.json',
      ),
  )

  await screen.findByText(
      'Základná kontrola JSON úspešná.',
  )

  assert.equal(
      screen.queryByText(
          'Importný súbor obsahuje neplatné údaje.',
      ),
      null,
  )

  await user.click(
      screen.getByRole('button', {
        name: 'Importovať sľuby',
      }),
  )

  await user.click(
      within(await screen.findByRole('dialog'))
          .getByRole('button', {
            name: 'Potvrdiť import',
          }),
  )

  const results = await screen.findByRole('region', {
    name: 'Výsledky importu',
  })

  assert.equal(
      within(results)
          .getByText('Vytvorené sľuby')
          .nextElementSibling?.textContent,
      '1',
  )

  assert.deepEqual(
      adminBackend.calls,
      ['import promises', 'import promises'],
  )
})
