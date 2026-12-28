import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { GlossaryTermAdmin, GlossaryTermInput } from '../src/api/admin.ts'
import { ApiError } from '../src/api/errors.ts'
import { termPattern, termsInTexts } from '../src/lib/promiseDetail.ts'
import { cleanSearchQuery, matchesAllWords, SEARCH_MAX_LENGTH } from '../src/lib/search.ts'
import { AdminApp } from '../src/pages/admin/AdminApp.tsx'
import { canEditCategories, canEditGlossary } from '../src/pages/admin/adminAccess.ts'
import { categoryErrorsFromApi, toCategoryUpdate, validateCategoryForm } from '../src/pages/admin/categories/categoryForm.ts'
import { glossaryErrorsFromApi, glossaryValuesFrom, toGlossaryInput, toGlossaryUpdate, validateGlossaryForm } from '../src/pages/admin/glossary/glossaryForm.ts'
import { groupByInitial, termInitial } from '../src/lib/glossaryAlphabet.ts'
import { adminGlossaryHref, adminGlossaryRoute, parseAdminGlossaryFilters, rememberAdminGlossaryList, searchGlossary } from '../src/pages/admin/glossary/glossaryRoutes.ts'
import { parseStems, stemsToText, stemToText, textToStem } from '../src/pages/admin/glossary/glossaryStems.ts'
import { admin, categories, fakeAdminApi, fakeBackend, hashIs, httpError, openAt, politolog, redaktor, sampleGlossary, type Account } from './admin-fakes.ts'
import { assertAbsent } from './assert-dom.ts'

function openAs(account: Account, hash: string, glossary = sampleGlossary()) {
  const backend = fakeBackend(account, { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, [], undefined, glossary)
  openAt(hash)
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  return { backend, adminBackend, user: userEvent.setup() }
}

/** Records what the screen sends to `PATCH /admin/glossary/{id}`. */
function spyOnTermUpdates(adminBackend: ReturnType<typeof fakeAdminApi>) {
  const sent: Partial<GlossaryTermInput>[] = []
  const update = adminBackend.api.updateGlossaryTerm
  adminBackend.api.updateGlossaryTerm = (id, input) => {
    sent.push(input)
    return update(id, input)
  }
  return sent
}

const dialog = (name: string) => screen.findByRole('dialog', { name })
const field = (name: RegExp | string, root: HTMLElement = document.body) => within(root).getByRole('textbox', { name })
const tableRows = (name: string) => within(screen.getByRole('table', { name })).getAllByRole('row').slice(1)
const rowNames = (name: string) => tableRows(name).map(row => row.querySelector('td')?.textContent)
const termNames = () => Array.from(document.querySelectorAll('[data-term-key]'), link => link.textContent)
const letter = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Abeceda' })).getByRole('button', { name })

function manyTerms(count: number): GlossaryTermAdmin[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    slug: `pojem-${i + 1}`,
    name: `Pojem ${String(i + 1).padStart(2, '0')}`,
    short: 'Vysvetlenie.',
    long: null,
    example: null,
    wiki_url: null,
    source_name: null,
    stems: [],
  }))
}

beforeEach(() => {
  openAt('')
  // "Späť na slovník" remembers the last list in memory; each test starts from the plain list.
  rememberAdminGlossaryList('#/admin/slovnik')
})
afterEach(cleanup)

// --- rules ----------------------------------------------------------------------------

test('who may change categories and the glossary', () => {
  assert.equal(canEditCategories(redaktor()), true)
  assert.equal(canEditCategories(admin({ totp_enabled: true })), true)
  assert.equal(canEditCategories(politolog()), false, 'the political scientist only reads categories')
  for (const account of [redaktor(), politolog(), admin({ totp_enabled: true })]) assert.equal(canEditGlossary(account), true, account.role)
})

test('addresses inside Slovník pojmov', () => {
  assert.deepEqual(adminGlossaryRoute('#/admin/slovnik'), { view: 'list' })
  assert.deepEqual(adminGlossaryRoute('#/admin/slovnik?q=dph'), { view: 'list' })
  assert.deepEqual(adminGlossaryRoute('#/admin/slovnik/novy'), { view: 'new' })
  assert.deepEqual(adminGlossaryRoute('#/admin/slovnik/12'), { view: 'edit', id: 12 })
  for (const hash of ['#/admin/slovnik/abc', '#/admin/slovnik/0', '#/admin/slovnik/1/x', '#/admin/slovnik/novy/x']) {
    assert.deepEqual(adminGlossaryRoute(hash), { view: 'unknown' }, hash)
  }

  assert.deepEqual(parseAdminGlossaryFilters('#/admin/slovnik?q=%20rozpo%C4%8Det%20&strana=3'), { q: 'rozpočet', long: '', example: '', link: '', stems: '' })
  assert.deepEqual(parseAdminGlossaryFilters('#/admin/slovnik?rozsirene=ano&odkaz=nie&priklad=x&rozpoznavanie=NIE'), { q: '', long: 'ano', example: '', link: 'nie', stems: '' }, 'only ano/nie count')
  assert.equal(adminGlossaryHref({ q: 'dph', example: 'nie', stems: 'ano' }), '#/admin/slovnik?q=dph&priklad=nie&rozpoznavanie=ano')
  assert.equal(adminGlossaryHref({ q: 'a&b=c#d' }), '#/admin/slovnik?q=a%26b%3Dc%23d', 'the search is encoded, it can’t add parameters')
  assert.equal(adminGlossaryHref({ q: '  ' }), '#/admin/slovnik')
  assert.equal(cleanSearchQuery('x'.repeat(500)).length, SEARCH_MAX_LENGTH)
})

test('the A–Z index groups terms the way a Slovak dictionary does', () => {
  const initials = (names: string[]) => names.map(termInitial)
  assert.deepEqual(initials(['Ústava', 'Ľudské práva', 'Ďalší', 'Ôsmy', 'Äno', 'Íčko']), ['U', 'L', 'D', 'O', 'A', 'I'], 'acute, caron on D/L and others stay with the base letter')
  assert.deepEqual(initials(['Čistá mzda', 'Chudoba', 'chata', 'Štátny rozpočet', 'žiadosť', 'Cena']), ['Č', 'CH', 'CH', 'Š', 'Ž', 'C'])
  assert.deepEqual(initials(['2 % dane', '„Zelená“ dohoda', ' DPH']), ['#', '#', 'D'])

  const groups = groupByInitial(['Hypotéka', 'Chudoba', 'cena', 'Čistá mzda', 'Cieľ', 'Zákon', 'Žaloba', 'Ústava', 'Úrad', 'Daň', 'Dôchodok', 'Ďalší'].map(name => ({ name })))
  assert.deepEqual(
    groups.map(group => [group.letter, group.terms.map(term => term.name)]),
    [
      ['C', ['cena', 'Cieľ']],
      ['Č', ['Čistá mzda']],
      ['D', ['Ďalší', 'Daň', 'Dôchodok']],
      ['H', ['Hypotéka']],
      ['CH', ['Chudoba']],
      ['U', ['Úrad', 'Ústava']],
      ['Z', ['Zákon']],
      ['Ž', ['Žaloba']],
    ],
  )
})

test('the search finds every word in any field, ignoring case and diacritics; its text is never a pattern', () => {
  const terms = sampleGlossary()
  const names = (q: string) => searchGlossary(terms, q).map(term => term.name)
  assert.deepEqual(names(''), ['Dlhová brzda', 'DPH', 'Štátny rozpočet'])
  assert.deepEqual(names('statny ROZPOCET'), ['Štátny rozpočet'])
  assert.deepEqual(names('parlament'), ['Štátny rozpočet'], 'the long explanation')
  assert.deepEqual(names('wikipedia'), ['Štátny rozpočet'], 'the source')
  assert.deepEqual(names('dlhov brzd'), ['Dlhová brzda'], 'the stems as the editor writes them')
  assert.deepEqual(names('daň nákupe'), ['DPH'])
  assert.deepEqual(names('.*'), [])
  assert.deepEqual(names('(a+)+$'), [])
  assert.equal(matchesAllWords('a [b] c', '[b]'), true)
})

test('stems are written as word starts and stored as the pattern the import makes', () => {
  assert.equal(textToStem('  Dlhov   Brzd '), 'dlhov\\p{L}*\\s+brzd')
  assert.equal(stemToText('dlhov\\p{L}*\\s+brzd'), 'dlhov brzd')
  assert.equal(stemToText('rozpoč'), 'rozpoč')
  assert.equal(stemToText('(a+)+$'), null, 'a pattern from elsewhere is not shown as words')
  assert.equal(stemsToText(['rozpoč', 'dlhov\\p{L}*\\s+brzd']), 'rozpoč\ndlhov brzd')

  assert.deepEqual(parseStems('rozpoč\n\n dlhov brzd \nrozpoč'), { stems: ['rozpoč', 'dlhov\\p{L}*\\s+brzd'] }, 'empty lines and repeats are dropped')
  assert.deepEqual(parseStems(''), { stems: [] })
  assert.deepEqual(parseStems('ekonomicko-sociáln'), { stems: ['ekonomicko-sociáln'] })

  // Anything that would act as regex syntax is refused, so no stem can match everything or hang the page.
  for (const line of ['.*', 'rozp.*', '(a+)+$', 'a|b', 'rozpoč\\s', '[a-z]+', 'ro?zpo']) {
    assert.ok('error' in parseStems(line), line)
  }
  assert.match((parseStems('vo') as { error: string }).error, /aspoň 3 znaky/)
  assert.match((parseStems(Array.from({ length: 11 }, (_, i) => `slovo${i}`).join('\n')) as { error: string }).error, /Najviac 10/)

  // A stored pattern made elsewhere stays as it is, but can't be typed in anew.
  assert.deepEqual(parseStems('(a+)+$\nrozpoč', ['(a+)+$']), { stems: ['(a+)+$', 'rozpoč'] })
  assert.ok('error' in parseStems('(a+)+$'), 'not without being stored already')
  // The seed data joins words with one space; shown as words, kept exactly while unchanged.
  assert.equal(stemToText('štátn\\p{L}* rozpoč'), 'štátn rozpoč')
  assert.deepEqual(parseStems('štátn rozpoč', ['štátn\\p{L}* rozpoč']), { stems: ['štátn\\p{L}* rozpoč'] })
  assert.deepEqual(parseStems('štátn rozpočt', ['štátn\\p{L}* rozpoč']), { stems: ['štátn\\p{L}*\\s+rozpočt'] }, 'an edited line gets the new form')
})

test('a stem made here finds the inflected forms on the public promise page', () => {
  const stems = (parseStems('dlhov brzd\nrozpoč') as { stems: string[] }).stems
  const pattern = termPattern({ name: 'Dlhová brzda', stems })
  assert.equal(pattern?.exec('Vláda poruší dlhovej brzde limity.')?.[0], 'dlhovej brzde')
  assert.equal(pattern?.exec('Schválený rozpočte')?.[0], 'rozpočte')
  assert.equal(pattern?.exec('Nerozpočtové'), null, 'only from the start of a word')
  // Without stems only the exact name counts (abbreviations).
  assert.equal(termPattern({ name: 'DPH', stems: [] })?.exec('Znížime DPH na potraviny.')?.[0], 'DPH')
  assert.equal(termPattern({ name: 'VO', stems: [] })?.exec('vo voľbách'), null)
  // A broken stem from the API skips the term, the page still works.
  assert.equal(termPattern({ name: 'X', stems: ['('] }), null)
  assert.deepEqual(termsInTexts([{ ...sampleGlossary()[0], stems: ['('] }, sampleGlossary()[2]], 'rozpočet').map(term => term.name), ['Štátny rozpočet'])
})

test('glossary form rules and what is sent', () => {
  const [brzda, , rozpocet] = sampleGlossary()
  const empty = glossaryValuesFrom()
  assert.deepEqual(Object.keys(validateGlossaryForm(empty)), ['name', 'short'])
  assert.deepEqual(validateGlossaryForm({ ...empty, name: 'A', short: 'B', wikiUrl: 'javascript:alert(1)' }), { wikiUrl: 'Zadaj celú webovú adresu, napr. https://sk.wikipedia.org/wiki/…' })
  assert.deepEqual(Object.keys(validateGlossaryForm({ ...empty, name: 'A', short: 'x'.repeat(301), example: 'x'.repeat(301), stems: '.*' })), ['short', 'example', 'stems'])

  assert.deepEqual(toGlossaryInput({ ...empty, name: ' Kvórum ', short: ' Najmenší počet. ', stems: 'kvór' }), {
    name: 'Kvórum',
    short: 'Najmenší počet.',
    long: null,
    example: null,
    source_name: null,
    wiki_url: null,
    stems: ['kvór'],
  })

  // Unchanged values send nothing; an emptied optional field is sent as null.
  assert.deepEqual(toGlossaryUpdate(glossaryValuesFrom(brzda), brzda), {}, 'the stored stem round-trips through the textarea')
  assert.deepEqual(toGlossaryUpdate({ ...glossaryValuesFrom(rozpocet), example: '', short: 'Nové.' }, rozpocet), { short: 'Nové.', example: null })
  assert.deepEqual(toGlossaryUpdate({ ...glossaryValuesFrom(brzda), stems: '' }, brzda), { stems: [] })

  assert.deepEqual(glossaryErrorsFromApi(httpError(409, "Pojem 'dph' už v slovníku je")).fields, { name: 'Taký pojem už v slovníku je.' })
  const invalid = glossaryErrorsFromApi(new ApiError('Údaje nie sú platné.', { kind: 'http', status: 422, detail: [{ loc: ['body', 'wiki_url'] }] }))
  assert.deepEqual(invalid.fields, { wikiUrl: 'Skontroluj túto hodnotu.' })
})

test('category form rules', () => {
  const [health] = categories
  assert.deepEqual(validateCategoryForm({ label: ' ', tagline: '' }), { label: 'Napíš názov kategórie.' })
  assert.deepEqual(Object.keys(validateCategoryForm({ label: 'x'.repeat(101), tagline: 'y'.repeat(201) })), ['label', 'tagline'])
  assert.deepEqual(toCategoryUpdate({ label: 'Zdravotníctvo', tagline: 'Nemocnice a lekári' }, health), {})
  assert.deepEqual(toCategoryUpdate({ label: ' Zdravie ', tagline: '' }, health), { label: 'Zdravie', tagline: null })
  assert.deepEqual(categoryErrorsFromApi(httpError(409, "Kategória 'dane' už existuje")).fields, { label: 'Kategória s takým názvom už existuje.' })
})

// --- categories -------------------------------------------------------------------------

test('the editor adds a category; a taken name is shown at the field', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/kategorie')
  await screen.findByRole('heading', { level: 1, name: 'Kategórie' })
  await waitFor(() => assert.deepEqual(rowNames('Kategórie sľubov'), ['Dane', 'Zdravotníctvo']))
  assert.ok(screen.getByText('2 kategórie'))

  await user.click(screen.getByRole('button', { name: 'Pridať kategóriu' }))
  const form = await dialog('Nová kategória')
  assert.equal(document.activeElement, field('Názov', form), 'focus starts in the name')
  await user.click(within(form).getByRole('button', { name: 'Pridať kategóriu' }))
  assert.ok(within(form).getByText('Napíš názov kategórie.'))
  assert.ok(!adminBackend.calls.includes('create-category'), 'nothing is sent before the form is valid')

  await user.type(field('Názov', form), 'dane')
  await user.click(within(form).getByRole('button', { name: 'Pridať kategóriu' }))
  await within(form).findByText('Kategória s takým názvom už existuje.')
  assert.ok(within(form).getByRole('alert'))

  await user.clear(field('Názov', form))
  await user.type(field('Názov', form), 'Školstvo')
  await user.type(field(/Popis/, form), 'Škôlky, školy a univerzity')
  await user.click(within(form).getByRole('button', { name: 'Pridať kategóriu' }))
  await screen.findByText('Kategória Školstvo je pridaná.')
  assertAbsent(screen.queryByRole('dialog'), 'the dialog')
  await waitFor(() => assert.deepEqual(rowNames('Kategórie sľubov'), ['Dane', 'Školstvo', 'Zdravotníctvo']))
  assert.deepEqual(adminBackend.categories.at(-1), { id: 3, slug: 'skolstvo', label: 'Školstvo', tagline: 'Škôlky, školy a univerzity' })
})

test('the editor renames a category; the address stays and only the change is sent', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/kategorie')
  await screen.findByRole('table', { name: 'Kategórie sľubov' })
  const sent: unknown[] = []
  const update = adminBackend.api.updateCategory
  adminBackend.api.updateCategory = (id, input) => {
    sent.push([id, input])
    return update(id, input)
  }

  await user.click(await screen.findByRole('button', { name: 'Upraviť kategóriu Zdravotníctvo' }))
  const form = await dialog('Upraviť kategóriu')
  assert.equal((field('Názov', form) as HTMLInputElement).value, 'Zdravotníctvo')
  assert.equal((field(/Popis/, form) as HTMLTextAreaElement).value, 'Nemocnice a lekári')

  // Nothing changed: the dialog closes without a request.
  await user.click(within(form).getByRole('button', { name: 'Uložiť kategóriu' }))
  await waitFor(() => assertAbsent(screen.queryByRole('dialog'), 'the dialog'))
  assert.deepEqual(sent, [])

  await user.click(screen.getByRole('button', { name: 'Upraviť kategóriu Zdravotníctvo' }))
  const again = await dialog('Upraviť kategóriu')
  await user.clear(field('Názov', again))
  await user.type(field('Názov', again), 'Zdravie')
  await user.click(within(again).getByRole('button', { name: 'Uložiť kategóriu' }))
  await screen.findByText('Kategória Zdravie je uložená.')
  assert.deepEqual(sent, [[1, { label: 'Zdravie' }]])
  const row = tableRows('Kategórie sľubov').find(item => item.textContent?.includes('Zdravie'))
  assert.ok(row?.textContent?.includes('zdravotnictvo'), 'the slug is unchanged')
})

test('the political scientist only reads the categories', async () => {
  const { adminBackend } = openAs(politolog(), '#/admin/kategorie')
  await screen.findByRole('table', { name: 'Kategórie sľubov' })
  assert.ok(screen.getByText('Kategórie pridáva a upravuje redaktor. Ty ich môžeš len prezerať.'))
  assertAbsent(screen.queryByRole('button', { name: 'Pridať kategóriu' }), 'the add button')
  assertAbsent(screen.queryByRole('button', { name: /Upraviť kategóriu/ }), 'the edit buttons')
  assertAbsent(screen.queryByRole('columnheader', { name: 'Akcie' }), 'the actions column')
  assert.deepEqual(adminBackend.calls, ['categories'])
})

test('an address below Kategórie is not found', async () => {
  openAs(redaktor(), '#/admin/kategorie/5')
  await screen.findByText('Stránka sa nenašla')
})

// --- glossary ---------------------------------------------------------------------------

test('the glossary lists every term under its letter; the A–Z index jumps there', async () => {
  const { user } = openAs(politolog(), '#/admin/slovnik', [...sampleGlossary(), ...manyTerms(25).map(term => ({ ...term, id: term.id + 100 }))])
  await screen.findByRole('heading', { level: 1, name: 'Slovník pojmov' })
  await screen.findByText('V slovníku je 28 pojmov')
  assert.equal(termNames().length, 28, 'one page, no paging')
  assertAbsent(screen.queryByRole('navigation', { name: 'Stránkovanie' }), 'the paginator')
  assert.deepEqual(termNames().slice(0, 3), ['Dlhová brzda', 'DPH', 'Pojem 01'])
  assert.equal(termNames().at(-1), 'Štátny rozpočet')
  assertAbsent(screen.queryByText('Len presný názov'), 'the stems column')

  // Each row: the name (its link) and the short explanation, nothing else.
  const dph = screen.getByRole('link', { name: 'DPH' })
  assert.equal(dph.closest('li')?.textContent, `DPH${sampleGlossary()[1].short}`)
  assert.ok(screen.getByRole('heading', { level: 2, name: 'Písmeno D, 2 pojmy' }))

  // The index: letters with terms jump to them, the rest are greyed out.
  assert.equal((letter(/^Písmeno A,/) as HTMLButtonElement).disabled, true)
  assert.equal(letter(/^Písmeno A,/).getAttribute('aria-label'), 'Písmeno A, žiadny pojem')
  assertAbsent(screen.queryByRole('button', { name: /^Iné znaky/ }), 'the # letter without such terms')
  await user.click(letter(/^Písmeno Š,/))
  assert.equal(document.activeElement, screen.getByRole('heading', { level: 2, name: 'Písmeno Š, 1 pojem' }), 'focus moves to the letter')
  assert.equal(letter(/^Písmeno Š,/).getAttribute('aria-current'), 'true')

  await user.type(screen.getByRole('searchbox', { name: 'Hľadať pojem' }), 'pojem 07')
  await hashIs('#/admin/slovnik?q=pojem+07')
  await screen.findByText('Nájdené: 1 pojem z 28')
  assert.deepEqual(termNames(), ['Pojem 07'])
  assert.equal((letter(/^Písmeno D,/) as HTMLButtonElement).disabled, true, 'the index follows the search')

  await user.clear(screen.getByRole('searchbox', { name: 'Hľadať pojem' }))
  await user.type(screen.getByRole('searchbox', { name: 'Hľadať pojem' }), '.*')
  await screen.findByText('Hľadaniu a filtrom nezodpovedá žiadny pojem.')
})

test('the glossary list filters terms by what is filled in; the search keeps the filters', async () => {
  const { user } = openAs(redaktor(), '#/admin/slovnik')
  await screen.findByText('V slovníku je 3 pojmy')
  const select = (name: string) => screen.getByRole('combobox', { name }) as HTMLSelectElement
  assert.deepEqual(
    Array.from(select('Príklad').options, option => option.text),
    ['Všetky', 'Vyplnené (1)', 'Chýba (2)'],
  )
  assert.ok(select('Rozšírené vysvetlenie') && select('Odkaz na zdroj') && select('Slovné základy'))
  assertAbsent(screen.queryByRole('button', { name: 'Zrušiť filtre' }), 'the clear button without filters')

  await user.selectOptions(select('Príklad'), 'nie')
  await hashIs('#/admin/slovnik?priklad=nie')
  await screen.findByText('Nájdené: 2 pojmy z 3')
  assert.deepEqual(termNames(), ['Dlhová brzda', 'DPH'])

  await user.selectOptions(select('Slovné základy'), 'ano')
  await hashIs('#/admin/slovnik?priklad=nie&rozpoznavanie=ano')
  await waitFor(() => assert.deepEqual(termNames(), ['Dlhová brzda']))

  await user.type(screen.getByRole('searchbox', { name: 'Hľadať pojem' }), 'dph')
  await hashIs('#/admin/slovnik?q=dph&priklad=nie&rozpoznavanie=ano')
  await screen.findByText('Hľadaniu a filtrom nezodpovedá žiadny pojem.')

  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await hashIs('#/admin/slovnik')
  await screen.findByText('V slovníku je 3 pojmy')
  await waitFor(() => assert.equal((screen.getByRole('searchbox', { name: 'Hľadať pojem' }) as HTMLInputElement).value, ''))
  assert.equal(select('Príklad').value, '')
})

test('the political scientist adds a term; stems are checked and tried on a sentence', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/slovnik')
  await screen.findByText('V slovníku je 3 pojmy')
  await user.click(screen.getByRole('link', { name: 'Pridať pojem' }))
  await hashIs('#/admin/slovnik/novy')
  await screen.findByRole('heading', { level: 1, name: 'Nový pojem' })

  await user.click(screen.getByRole('button', { name: 'Pridať pojem' }))
  assert.ok(screen.getByText('Napíš pojem.'))
  assert.equal(document.activeElement, field('Pojem'), 'focus goes to the first wrong field')

  await user.type(field('Pojem'), 'Verejné obstarávanie')
  await user.type(field('Krátke vysvetlenie'), 'Ako štát nakupuje tovary a služby.')
  await user.type(field(/Odkaz na viac informácií/), 'https://www.uvo.gov.sk')
  await user.type(field(/Slovné základy/), 'verejn.* obstar')
  await user.click(screen.getByRole('button', { name: 'Pridať pojem' }))
  assert.match(screen.getByText(/len písmená, číslice a spojovník/).textContent ?? '', /verejn\.\* obstar/)
  assert.ok(!adminBackend.calls.includes('create-term'))

  await user.clear(field(/Slovné základy/))
  await user.type(field(/Slovné základy/), 'verejn obstar')
  await user.type(field(/Vyskúšaj na vete/), 'Zrušíme netransparentné verejné obstarávania.')
  await screen.findByText('Zvýrazní sa: „verejné obstarávania“')
  await user.clear(field(/Vyskúšaj na vete/))
  await user.type(field(/Vyskúšaj na vete/), 'Nič také.')
  await screen.findByText('V tejto vete sa pojem nenájde.')

  await user.click(screen.getByRole('button', { name: 'Pridať pojem' }))
  await hashIs('#/admin/slovnik')
  await screen.findByText('Pojem Verejné obstarávanie je pridaný do slovníka.')
  await screen.findByText('V slovníku je 4 pojmy')
  const created = adminBackend.glossary.at(-1)
  assert.equal(created?.slug, 'verejne-obstaravanie')
  assert.deepEqual(created?.stems, ['verejn\\p{L}*\\s+obstar'])
  assert.equal(created?.wiki_url, 'https://www.uvo.gov.sk')
  assert.equal(created?.long, null)
})

test('a taken term name is refused at the field', async () => {
  const { user } = openAs(redaktor(), '#/admin/slovnik/novy')
  await screen.findByRole('heading', { level: 1, name: 'Nový pojem' })
  await user.type(field('Pojem'), 'dph')
  await user.type(field('Krátke vysvetlenie'), 'Daň.')
  await user.click(screen.getByRole('button', { name: 'Pridať pojem' }))
  await screen.findByText('Taký pojem už v slovníku je.')
  assert.match(screen.getByRole('alert').textContent ?? '', /uprav radšej ten/)
})

test('editing a term sends only the changes and returns to the same list', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/slovnik?q=rozpocet')
  const sent = spyOnTermUpdates(adminBackend)
  await user.click(await screen.findByRole('link', { name: 'Štátny rozpočet' }))
  await hashIs('#/admin/slovnik/3')
  await screen.findByRole('heading', { level: 1, name: 'Štátny rozpočet' })
  assert.equal((field(/Rozšírené vysvetlenie/) as HTMLTextAreaElement).value, 'Schvaľuje ho parlament ako zákon.')
  assert.equal((field(/Názov zdroja/) as HTMLInputElement).value, 'Wikipédia: Štátny rozpočet')
  assert.equal((field(/Slovné základy/) as HTMLTextAreaElement).value, 'rozpoč')

  await user.clear(field(/Príklad/))
  await user.clear(field(/Slovné základy/))
  await user.type(field(/Slovné základy/), 'rozpoč\nštátn rozpoč')
  await user.click(screen.getByRole('button', { name: 'Uložiť pojem' }))
  await hashIs('#/admin/slovnik?q=rozpocet')
  await screen.findByText('Pojem Štátny rozpočet je uložený.')
  assert.deepEqual(sent, [{ example: null, stems: ['rozpoč', 'štátn\\p{L}*\\s+rozpoč'] }])
  await waitFor(() => assert.equal(document.activeElement, screen.getByRole('link', { name: 'Štátny rozpočet' }), 'the list comes back to the saved term'))
})

test('an unchanged term can’t be saved; only spaces added send nothing either', async () => {
  const { adminBackend, user } = openAs(redaktor(), '#/admin/slovnik/1')
  const sent = spyOnTermUpdates(adminBackend)
  await screen.findByRole('heading', { level: 1, name: 'Dlhová brzda' })
  assert.equal((field(/Slovné základy/) as HTMLTextAreaElement).value, 'dlhov brzd')
  const save = screen.getByRole('button', { name: 'Uložiť pojem' }) as HTMLButtonElement
  assert.equal(save.disabled, true)
  assertAbsent(screen.queryByRole('link', { name: 'Zrušiť' }), 'a Zrušiť button')

  await user.type(field('Pojem'), 'x')
  assert.equal(save.disabled, false)
  await user.type(field('Pojem'), '{Backspace}')
  assert.equal(save.disabled, true, 'typing it back as it was disables it again')

  await user.type(field('Pojem'), ' ')
  await user.click(save)
  await hashIs('#/admin/slovnik')
  assert.deepEqual(sent, [])
})

test('deleting a term needs a reason', async () => {
  const { adminBackend, user } = openAs(politolog(), '#/admin/slovnik/2')
  await screen.findByRole('heading', { level: 1, name: 'DPH' })
  await user.click(screen.getByRole('button', { name: 'Odstrániť pojem' }))
  const confirm = await dialog('Odstrániť pojem?')
  assert.equal(document.activeElement, field('Dôvod odstránenia', confirm))
  await user.type(field('Dôvod odstránenia', confirm), 'x')
  await user.click(within(confirm).getByRole('button', { name: 'Pokračovať' }))
  assert.ok(within(confirm).getByText('Napíš dôvod, aspoň 3 znaky.'))

  // A second, separate confirmation shows the reason; "Späť" keeps it, only "Áno, odstrániť" deletes.
  await user.type(field('Dôvod odstránenia', confirm), 'Duplicita s pojmom daň')
  await user.click(within(confirm).getByRole('button', { name: 'Pokračovať' }))
  let sure = await dialog('Naozaj odstrániť pojem DPH?')
  assert.match(sure.textContent ?? '', /Dôvod: .*xDuplicita s pojmom daň/)
  assert.equal(document.activeElement, within(sure).getByRole('button', { name: 'Späť' }), 'focus starts on the safe choice, not on the delete button')
  await user.keyboard('{Enter}')
  const back = await dialog('Odstrániť pojem?')
  assert.equal((field('Dôvod odstránenia', back) as HTMLTextAreaElement).value, 'xDuplicita s pojmom daň')
  assert.ok(!adminBackend.calls.includes('delete-term:2'), 'nothing is deleted before the second confirmation')

  await user.clear(field('Dôvod odstránenia', back))
  await user.type(field('Dôvod odstránenia', back), 'Duplicita s pojmom daň')
  await user.click(within(back).getByRole('button', { name: 'Pokračovať' }))
  sure = await dialog('Naozaj odstrániť pojem DPH?')
  await user.click(within(sure).getByRole('button', { name: 'Áno, odstrániť' }))
  await hashIs('#/admin/slovnik')
  await screen.findByText('Pojem DPH je odstránený zo slovníka.')
  await screen.findByText('V slovníku je 2 pojmy')
  assert.ok(adminBackend.calls.includes('delete-term:2'))
  assert.deepEqual(adminBackend.glossary.map(term => term.name), ['Dlhová brzda', 'Štátny rozpočet'])
})

test('a stored stem made elsewhere is shown as it is and kept', async () => {
  const glossary = sampleGlossary()
  glossary[0].stems = ['dlh(ov)?\\p{L}*']
  const { adminBackend, user } = openAs(redaktor(), '#/admin/slovnik/1', glossary)
  const sent = spyOnTermUpdates(adminBackend)
  await screen.findByRole('heading', { level: 1, name: 'Dlhová brzda' })
  assert.equal((field(/Slovné základy/) as HTMLTextAreaElement).value, 'dlh(ov)?\\p{L}*')
  await user.type(field(/Slovné základy/), '\nbrzd')
  await user.click(screen.getByRole('button', { name: 'Uložiť pojem' }))
  await hashIs('#/admin/slovnik')
  assert.deepEqual(sent, [{ stems: ['dlh(ov)?\\p{L}*', 'brzd'] }])
})

test('a term that does not exist, and a wrong address', async () => {
  openAs(redaktor(), '#/admin/slovnik/99')
  await screen.findByText('Pojem sa nenašiel')
  cleanup()
  openAs(redaktor(), '#/admin/slovnik/abc')
  await screen.findByText('Stránka sa nenašla')
})
