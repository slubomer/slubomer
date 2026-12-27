import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../src/api/errors.ts'
import { AdminApp } from '../src/pages/admin/AdminApp.tsx'
import { currentVerdicts } from '../src/pages/admin/verdicts/VerdictDetailPage.tsx'
import { pluralVerdicts } from '../src/pages/admin/verdicts/VerdictListPage.tsx'
import { cleanSearchQuery, matchesVerdictSearch, SEARCH_MAX_LENGTH } from '../src/pages/admin/verdicts/verdictSearch.ts'
import { adminVerdictsHref, adminVerdictsRoute, parseAdminVerdictFilters, toAdminVerdictQuery } from '../src/pages/admin/verdicts/verdictRoutes.ts'
import { toVerifyInput, validateVerify, verifyErrorsFromApi, verifyValuesFrom } from '../src/pages/admin/verdicts/verifyForm.ts'
import { admin, fakeAdminApi, fakeBackend, hashIs, httpError, openAt, politolog, redaktor, verdict, verdictPromises, type Account } from './admin-fakes.ts'
import { assertAbsent } from './assert-dom.ts'

/** The rows `GET /admin/verdicts` returns for the sample promises (all current verdicts). */
async function queueRows() {
  const backend = fakeBackend(politolog(), { loggedIn: true })
  return (await fakeAdminApi(backend, [], verdictPromises()).api.listVerdicts({})).items
}

/** The admin area logged in as `account`, opened at `hash`, with the promises that have verdicts. */
function openAs(account: Account, hash: string, promises = verdictPromises()) {
  const backend = fakeBackend(account, { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, [], promises)
  openAt(hash)
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  return { backend, adminBackend, user: userEvent.setup() }
}

const tableName = 'Verdikty na overenie'
const rowTitles = () =>
  within(screen.getByRole('table', { name: tableName }))
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).queryAllByRole('cell')[0]?.querySelector('a')?.textContent ?? row.textContent)
const listShows = (titles: string[]) => waitFor(() => assert.deepEqual(rowTitles(), titles))

beforeEach(() => openAt(''))
afterEach(cleanup)

// --- addresses, filters and form rules -------------------------------------------------

test('verification addresses and list filters in the URL', () => {
  assert.deepEqual(adminVerdictsRoute('#/admin/overovanie'), { view: 'list' })
  assert.deepEqual(adminVerdictsRoute('#/admin/overovanie?subjekt=ps'), { view: 'list' })
  assert.deepEqual(adminVerdictsRoute('#/admin/overovanie/12'), { view: 'detail', promiseId: 12 })
  for (const hash of ['#/admin/overovanie/abc', '#/admin/overovanie/0', '#/admin/overovanie/12/x']) {
    assert.deepEqual(adminVerdictsRoute(hash), { view: 'unknown' }, hash)
  }

  // By default only what is not verified yet, oldest first; defaults stay out of the URL.
  const defaults = parseAdminVerdictFilters('#/admin/overovanie')
  assert.deepEqual(defaults, { q: '', verified: 'nie', value: '', state: '', subject: '', sort: 'oldest', page: 1, size: 20 })
  assert.equal(adminVerdictsHref(defaults), '#/admin/overovanie')
  assert.deepEqual(toAdminVerdictQuery(defaults), { verified: false, value: undefined, state: undefined, subject: undefined, sort: 'oldest', page: 1, page_size: 20 })

  const hash = '#/admin/overovanie?q=dane&overenie=vsetky&subjekt=ps&vysledok=porusene&stav=navrh&zoradenie=istota&strana=2'
  const filters = parseAdminVerdictFilters(hash)
  assert.deepEqual(filters, { q: 'dane', verified: 'vsetky', value: 'porusene', state: 'navrh', subject: 'ps', sort: 'confidence', page: 2, size: 20 })
  assert.equal(adminVerdictsHref(filters), hash)
  // A text search loads everything that passes the other filters (in pages of 200) and pages the matches itself.
  assert.deepEqual(toAdminVerdictQuery(filters), { verified: undefined, value: 'porusene', state: 'navrh', subject: 'ps', sort: 'confidence', page: 1, page_size: 200 })
  assert.deepEqual(toAdminVerdictQuery({ ...filters, q: '' }).page_size, 20)
  assert.equal(toAdminVerdictQuery(parseAdminVerdictFilters('#/admin/overovanie?overenie=ano')).verified, true)

  // Unknown values are ignored; an old version (nahradeny) can't be listed.
  assert.deepEqual(parseAdminVerdictFilters('#/admin/overovanie?overenie=x&vysledok=zle&stav=nahradeny&zoradenie=x&strana=-1'), defaults)
  assert.equal(toAdminVerdictQuery(parseAdminVerdictFilters('#/admin/overovanie?na_stranke=vsetky')).page_size, 200)
})

test('the text search looks at every column, without case or diacritics, all words in any order', async () => {
  const [row] = await queueRows()
  for (const query of ['nemocnica', 'NEMOCNICA okres', 'smer-sd', 'sociálna', 'splneny', 'zverejnený', 'áno', 'ai 55', 'zakon prijali', 'verzia 1', 'neovereny']) {
    assert.equal(matchesVerdictSearch(row, query), true, query)
  }
  for (const query of ['nezverejnený', 'porušený', 'nemocnica dane', 'overený politológom']) {
    assert.equal(matchesVerdictSearch(row, query), false, query)
  }
  assert.equal(matchesVerdictSearch(row, '   '), true, 'An empty query matches everything')
})

test('the search text is only data: literal, length-capped, and it cannot change other filters', async () => {
  const [row] = await queueRows()
  // Special characters are matched literally (no RegExp, no SQL-like wildcards).
  for (const query of ['.*', '.+', '(', '[a-z]', '%_%', '_', '\\', "' OR 1=1 --", '<script>']) {
    assert.equal(matchesVerdictSearch(row, query), false, query)
  }
  // "&", "#" and "=" stay inside q: they can't add or override another filter.
  const tricky = 'dane&stav=navrh#/admin/sprava'
  const filters = parseAdminVerdictFilters(adminVerdictsHref({ q: tricky }))
  assert.equal(filters.q, tricky)
  assert.equal(filters.state, '')
  assert.ok(adminVerdictsHref({ q: tricky }).startsWith('#/admin/overovanie?q='))
  // A crafted link with a huge query is cut to the limit.
  assert.equal(parseAdminVerdictFilters(`#/admin/overovanie?q=${'a'.repeat(5000)}`).q.length, SEARCH_MAX_LENGTH)
  assert.equal(cleanSearchQuery(`  ${'b'.repeat(300)}  `).length, SEARCH_MAX_LENGTH)
})

test('Slovak plural of verdicts', () => {
  assert.deepEqual([0, 1, 2, 4, 5, 21].map(pluralVerdicts), ['0 verdiktov', '1 verdikt', '2 verdikty', '4 verdikty', '5 verdiktov', '21 verdiktov'])
})

test('verification rules: a reason always, changes only when they differ, "nedostatok informácií" never', () => {
  const published = verdict()
  const values = verifyValuesFrom(published)
  assert.deepEqual(values, { value: 'splnene', explanation: 'Zákon prijali a platí.', reason: '' })
  assert.deepEqual(Object.keys(validateVerify(values, published)), ['reason'])
  assert.deepEqual(validateVerify({ ...values, reason: 'Overené.' }, published), {})

  // Confirming sends only the reason; a correction sends what changed (trimmed).
  assert.deepEqual(toVerifyInput({ ...values, reason: ' Overené v zbierke. ' }, published), { reason: 'Overené v zbierke.' })
  assert.deepEqual(toVerifyInput({ value: 'ciastocne', explanation: ' Platí len časť. ', reason: 'Oprava' }, published), {
    reason: 'Oprava',
    value: 'ciastocne',
    explanation: 'Platí len časť.',
  })

  // The AI-only value can't be verified as it is: a public value has to be chosen.
  const unknown = verdict({ value: 'nedostatok_informacii' })
  assert.equal(verifyValuesFrom(unknown).value, '')
  assert.ok(validateVerify({ ...verifyValuesFrom(unknown), reason: 'Overené.' }, unknown).value)
  assert.ok(validateVerify({ ...values, explanation: '   ', reason: 'Overené.' }, published).explanation)

  // An already verified verdict can only be corrected.
  const verified = verdict({ verified: true })
  assert.ok(validateVerify({ ...values, reason: 'Znova.' }, verified).form)
  assert.deepEqual(validateVerify({ ...values, value: 'porusene', reason: 'Oprava.' }, verified), {})

  // Backend errors: pydantic's list marks fields, the service's text goes above the buttons.
  const list = verifyErrorsFromApi(new ApiError('Údaje nie sú platné.', { kind: 'http', status: 422, detail: [{ loc: ['body', 'reason'] }] }))
  assert.equal(list.reason, 'Skontroluj túto hodnotu.')
  assert.equal(verifyErrorsFromApi(httpError(422, 'Verdikt potrebuje aspoň jeden dôkaz')).form, 'Verdikt potrebuje aspoň jeden dôkaz')
  assert.equal(verifyErrorsFromApi(httpError(403, 'Overiť verdikt môže len politológ (overovateľ)')).form, 'Na túto akciu nemáš oprávnenie.')

  // Drafts first, old versions never.
  assert.deepEqual(
    currentVerdicts([verdict({ id: 1, state: 'publikovany' }), verdict({ id: 2, state: 'nahradeny' }), verdict({ id: 3, state: 'navrh' })]).map(item => item.id),
    [3, 1],
  )
})

// --- the list ----------------------------------------------------------------------------

test('the list shows what waits for verification and filters by subject, result, state and verification', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/overovanie')
  await screen.findByRole('heading', { level: 1, name: 'Na overenie' })
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  assert.ok(adminBackend.calls.includes('verdicts?verified=false&sort=oldest&page=1&page_size=20'))
  assert.equal(screen.getByRole('status').textContent, 'Nájdené: 3 verdikty')
  // The filters are named and ordered like the table columns, the sort order last.
  const columnNames = within(screen.getByRole('table', { name: tableName })).getAllByRole('columnheader').map(header => header.textContent)
  const filterNames = screen.getAllByRole('combobox').map(select => select.getAttribute('aria-label') ?? document.querySelector(`label[for="${select.id}"]`)?.textContent)
  assert.deepEqual(filterNames.slice(0, 4), ['Subjekt', 'Verdikt', 'Stav verdiktu', 'Hodnotenie'])
  assert.deepEqual(filterNames.slice(0, 4), columnNames.filter(name => filterNames.includes(name)))
  assert.equal(filterNames[4], 'Zoradiť')

  // AI verdicts and the political scientist's work read differently; draft verdicts say so.
  const draft = screen.getByRole('row', { name: /Nižšie dane/ })
  assert.ok(within(draft).getByText('Nedostatok informácií'))
  assert.ok(within(draft).getByText('Návrh verdiktu'))
  // Visibly just "AI 30 %" next to the sparkles; screen readers hear it in full.
  assert.match(draft.textContent ?? '', /Hodnotenie AI, istota 30 %/)
  // The "Zverejnený" column: "Nie", or "Áno" with the date on hover.
  assert.ok(within(draft).getByText('Nie'))
  assert.equal(within(screen.getByRole('row', { name: /Nemocnica/ })).getByTitle(/^Zverejnený \S/).textContent, 'Áno')

  await user.selectOptions(screen.getByRole('combobox', { name: 'Subjekt' }), 'ps')
  await hashIs('#/admin/overovanie?subjekt=ps')
  await listShows(['Digitálny úrad'])

  await user.selectOptions(screen.getByRole('combobox', { name: 'Hodnotenie' }), 'ano')
  await hashIs('#/admin/overovanie?overenie=ano&subjekt=ps')
  await listShows(['Digitálny úrad'])
  assert.ok(within(screen.getByRole('row', { name: /Digitálny úrad/ })).getByText('Overený politológom'))

  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await hashIs('#/admin/overovanie')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Stav verdiktu' }), 'publikovany')
  await listShows(['Nemocnica v každom okrese'])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Stav verdiktu' }), '')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Verdikt' }), 'ciastocne')
  await listShows(['Digitálny úrad'])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Verdikt' }), 'porusene')
  await screen.findByText('Žiadny verdikt nezodpovedá filtrom.')

  // The least certain AI verdicts first.
  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Zoradiť' }), 'confidence')
  await hashIs('#/admin/overovanie?zoradenie=istota')
  await listShows(['Nižšie dane pre živnostníkov', 'Nemocnica v každom okrese', 'Digitálny úrad'])
})

test('the search box finds verdicts by any column and keeps the other filters', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/overovanie')
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])

  await user.type(screen.getByRole('searchbox', { name: 'Hľadať verdikt' }), 'nedostatok')
  await hashIs('#/admin/overovanie?q=nedostatok')
  await listShows(['Nižšie dane pre živnostníkov'])
  assert.equal(screen.getByRole('status').textContent, 'Nájdené: 1 verdikt')
  assert.ok(adminBackend.calls.includes('verdicts?verified=false&sort=oldest&page=1&page_size=200'))

  // Together with a filter; nothing found says so; "Zrušiť filtre" empties the box too.
  await user.selectOptions(screen.getByRole('combobox', { name: 'Subjekt' }), 'ps')
  await hashIs('#/admin/overovanie?q=nedostatok&subjekt=ps')
  await screen.findByText('Žiadny verdikt nezodpovedá filtrom.')
  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await hashIs('#/admin/overovanie')
  assert.equal((screen.getByRole('searchbox', { name: 'Hľadať verdikt' }) as HTMLInputElement).value, '')
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
})

test('markup typed into the search is shown as text and never sent to the backend', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/overovanie')
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  const box = screen.getByRole('searchbox', { name: 'Hľadať verdikt' }) as HTMLInputElement
  assert.equal(box.maxLength, SEARCH_MAX_LENGTH)

  const payload = '<img src=x onerror=alert(1)>'
  await user.type(box, payload)
  await screen.findByText('Žiadny verdikt nezodpovedá filtrom.')
  assert.equal(box.value, payload)
  assert.equal(document.querySelector('img[src="x"]'), null, 'No element is created from the text')
  assert.ok(adminBackend.calls.filter(call => call.startsWith('verdicts')).every(call => !call.includes('q=') && !call.includes('img')))
})

test('nothing left to verify says so', async () => {
  openAs(politolog(), '#/admin/overovanie', verdictPromises().slice(0, 1).map(promise => ({ ...promise, verdicts: [verdict({ verified: true })] })))
  await screen.findByText('Všetky verdikty sú overené. Nič nečaká na overenie.')
})

// --- verification --------------------------------------------------------------------------

test('the political scientist verifies a verdict with a reason and the list updates', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/overovanie')
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  await user.click(screen.getByRole('link', { name: 'Nemocnica v každom okrese' }))
  await hashIs('#/admin/overovanie/1')
  await screen.findByRole('heading', { level: 1, name: 'Nemocnica v každom okrese' })

  // The promise, its source, the verdict with its reasoning and evidence, and every version.
  const current = screen.getByRole('region', { name: 'Verdikt na posúdenie' })
  assert.ok(within(current).getByText('Zákon prijali a platí.'))
  assert.ok(within(current).getByText(/Hodnotenie AI · istota 55 %/))
  assert.ok(within(screen.getByRole('region', { name: 'Dôkazy: 1' })).getByText('Zákon č. 123/2026 Z. z.'))
  assert.ok(within(screen.getByRole('region', { name: 'Hodnotený sľub' })).getByText('„Zachováme nemocnicu v každom okrese.“'))
  const history = screen.getByRole('region', { name: 'História verzií verdiktu' })
  assert.equal(within(history).getAllByRole('listitem').length, 2)
  assert.ok(within(history).getByText('Nahradený'))

  await user.click(within(current).getByRole('button', { name: 'Overiť verdikt' }))
  const dialog = await screen.findByRole('dialog', { name: 'Overiť verdikt' })
  assert.ok(within(dialog).getByText(/hneď sa zobrazí na verejnom webe/))
  assert.equal((within(dialog).getByRole('combobox', { name: 'Verdikt' }) as HTMLSelectElement).value, 'splnene')

  // The reason is required.
  await user.click(within(dialog).getByRole('button', { name: 'Overiť verdikt' }))
  assert.ok(within(dialog).getByText('Napíš, prečo verdikt potvrdzuješ alebo meníš (aspoň 3 znaky).'))
  assert.equal(adminBackend.calls.filter(call => call.startsWith('verify')).length, 0)

  await user.type(within(dialog).getByRole('textbox', { name: 'Zdôvodnenie overenia' }), 'Zákon som overila v Slov-Lexe.')
  await user.click(within(dialog).getByRole('button', { name: 'Overiť verdikt' }))

  // Back on the same list, loaded again: the verified verdict no longer waits.
  await hashIs('#/admin/overovanie')
  await screen.findByText('Verdikt k sľubu „Nemocnica v každom okrese“ je overený politológom.')
  await listShows(['Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  assert.ok(adminBackend.calls.includes('verify 101'))
  const [latest] = adminBackend.promises[0].verdicts
  assert.deepEqual([latest.verified, latest.ai_generated, latest.review_reason], [true, true, 'Zákon som overila v Slov-Lexe.'])
})

test('correcting a verdict: the backend refusal stays in the dialog, a valid correction goes through', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/overovanie/2')
  await screen.findByRole('heading', { level: 1, name: 'Nižšie dane pre živnostníkov' })
  // A draft promise: the public sees nothing yet.
  assert.ok(screen.getByText(/Sľub ešte nie je schválený/))
  await user.click(screen.getByRole('button', { name: 'Overiť verdikt' }))
  const dialog = await screen.findByRole('dialog', { name: 'Overiť verdikt' })
  assertAbsent(within(dialog).queryByText(/hneď sa zobrazí na verejnom webe/), 'The public-web note for a draft promise')

  // "Nedostatok informácií" can't be confirmed: a value has to be chosen.
  const value = within(dialog).getByRole('combobox', { name: 'Verdikt' }) as HTMLSelectElement
  assert.equal(value.value, '')
  await user.type(within(dialog).getByRole('textbox', { name: 'Zdôvodnenie overenia' }), 'Kontrola politológa')
  await user.click(within(dialog).getByRole('button', { name: 'Overiť verdikt' }))
  assert.ok(within(dialog).getByText('Vyber verdikt. „Nedostatok informácií“ sa nezverejňuje.'))

  // Without evidence "splnené" is refused by the backend; its text stays in the dialog.
  await user.selectOptions(value, 'splnene')
  await user.click(within(dialog).getByRole('button', { name: 'Opraviť a overiť' }))
  assert.equal((await within(dialog).findByRole('alert')).textContent, 'Verdikt potrebuje aspoň jeden dôkaz')

  // "Nesplnené" needs no evidence.
  await user.selectOptions(value, 'nesplnene')
  const explanation = within(dialog).getByRole('textbox', { name: 'Odôvodnenie verdiktu' })
  await user.clear(explanation)
  await user.type(explanation, 'Zákon nikto nepredložil.')
  await user.click(within(dialog).getByRole('button', { name: 'Opraviť a overiť' }))
  await screen.findByText('Verdikt k sľubu „Nižšie dane pre živnostníkov“ je opravený a overený politológom.')
  const [latest] = adminBackend.promises[1].verdicts
  assert.deepEqual([latest.value, latest.explanation, latest.ai_generated, latest.state], ['nesplnene', 'Zákon nikto nepredložil.', false, 'publikovany'])
})

test('an already verified verdict can only be corrected; a conflict reloads the promise', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/overovanie/3')
  await screen.findByRole('heading', { level: 1, name: 'Digitálny úrad' })
  // The new AI draft and the verified public verdict, the draft first.
  const current = screen.getByRole('region', { name: 'Verdikty na posúdenie' })
  assert.deepEqual(
    within(current)
      .getAllByRole('button')
      .map(button => button.textContent),
    ['Overiť verdikt', 'Opraviť verdikt'],
  )

  await user.click(within(current).getByRole('button', { name: 'Opraviť verdikt' }))
  const dialog = await screen.findByRole('dialog', { name: 'Opraviť overený verdikt' })
  await user.type(within(dialog).getByRole('textbox', { name: 'Zdôvodnenie overenia' }), 'Znova overené.')
  await user.click(within(dialog).getByRole('button', { name: 'Overiť verdikt' }))
  assert.equal(within(dialog).getByRole('alert').textContent, 'Verdikt už je overený politológom. Ak ho chceš opraviť, zmeň verdikt alebo odôvodnenie.')
  assert.equal(adminBackend.calls.filter(call => call.startsWith('verify')).length, 0)

  // Someone else verified meanwhile: the message stays and the promise loads again.
  const loads = () => adminBackend.calls.filter(call => call === 'promise 3').length
  const before = loads()
  adminBackend.failNext(httpError(409, 'Overiť sa dá len aktuálny verdikt (publikovaný alebo návrh)'))
  await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Verdikt' }), 'porusene')
  await user.click(within(dialog).getByRole('button', { name: 'Opraviť a overiť' }))
  assert.equal((await within(dialog).findByRole('alert')).textContent, 'Overiť sa dá len aktuálny verdikt (publikovaný alebo návrh)')
  await waitFor(() => assert.equal(loads(), before + 1))
})

test('the editor and the admin see the verdicts but cannot verify them', async () => {
  openAs(redaktor(), '#/admin/overovanie')
  await listShows(['Nemocnica v každom okrese', 'Nižšie dane pre živnostníkov', 'Digitálny úrad'])
  assert.ok(screen.getByText(/Verdikty overuje len politológ/))

  cleanup()
  openAs(admin({ totp_enabled: true }), '#/admin/overovanie/1')
  await screen.findByRole('heading', { level: 1, name: 'Nemocnica v každom okrese' })
  assert.ok(screen.getByText(/Verdikty overuje len politológ/))
  assertAbsent(screen.queryByRole('button', { name: 'Overiť verdikt' }), '"Overiť verdikt" for the admin')
})

test('a promise that does not exist leads back to the verdicts', async () => {
  const { user } = openAs(politolog(), '#/admin/overovanie/99')
  await screen.findByText('Sľub sa nenašiel')
  await user.click(screen.getByRole('button', { name: 'Na verdikty na overenie' }))
  await hashIs('#/admin/overovanie')
})
