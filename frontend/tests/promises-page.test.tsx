import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError, errorMessages } from '../src/api/errors.ts'
import type { CategoryWithCount, Page, PromiseListItem, PromiseListParams, SubjectWithCount } from '../src/api/types.ts'
import type { VerdictKey } from '../src/constants/verdicts.ts'
import { PromiseCard } from '../src/components/ui/PromiseCard.tsx'
import { categoryImageUrl } from '../src/lib/categoryImage.ts'
import { PAGE_SIZE, PromisesPage, type PromisesApi } from '../src/pages/PromisesPage.tsx'
import { assertAbsent, assertFocused } from './assert-dom.ts'

const subjects: SubjectWithCount[] = [
  { slug: 'smer', name: 'SMER – slovenská sociálna demokracia', short_name: 'SMER', promise_count: 12 },
  { slug: 'kdh', name: 'Kresťanskodemokratické hnutie', short_name: null, promise_count: 11 },
]
const categories: CategoryWithCount[] = [
  { slug: 'skolstvo', label: 'Školstvo', tagline: 'Školy a vzdelávanie', promise_count: 12 },
  { slug: 'doprava', label: 'Doprava', tagline: null, promise_count: 11 },
]
const verdictCycle: VerdictKey[] = ['splnene', 'ciastocne', 'porusene', 'nesplnene']

/** 23 promises: alternating subjects/categories, verdicts in a cycle. */
const all: PromiseListItem[] = Array.from({ length: 23 }, (_, i) => ({
  slug: `slub-${i + 1}`,
  title: `${i % 3 === 0 ? 'Dane' : 'Školy'} – sľub ${i + 1}`,
  type: i % 2 ? 'zakon' : 'konkretny',
  subject: subjects[i % 2],
  category: categories[i % 2],
  verdict: { value: verdictCycle[i % 4], explanation: '', published_at: null },
}))

/** Fake API that filters and pages like the backend, and records every list request. */
function fakeApi(overrides: Partial<PromisesApi> = {}) {
  const requests: PromiseListParams[] = []
  const api: PromisesApi = {
    listPromises: async (params = {}) => {
      requests.push(params)
      const items = all.filter(
        p =>
          (!params.q || p.title.toLowerCase().includes(params.q.toLowerCase())) &&
          (!params.subject || p.subject.slug === params.subject) &&
          (!params.category || p.category?.slug === params.category) &&
          (!params.verdict || p.verdict?.value === params.verdict) &&
          (!params.type || p.type === params.type),
      )
      const page = params.page ?? 1
      const size = params.page_size ?? 20
      return { items: items.slice((page - 1) * size, page * size), total: items.length, page, page_size: size } satisfies Page<PromiseListItem>
    },
    listSubjects: async () => subjects,
    listCategories: async () => categories,
    ...overrides,
  }
  return { api, requests }
}

const lastRequest = (requests: PromiseListParams[]) => requests[requests.length - 1]

function setHash(hash: string) {
  window.history.replaceState(null, '', `/${hash}`)
}

/** matchMedia stub: true = desktop layout (dropdowns), false/absent = phone (bottom sheet). */
function setDesktop(desktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({ matches: desktop && query.includes('min-width'), media: query, addEventListener() {}, removeEventListener() {} }),
  })
}

beforeEach(() => setHash(''))
afterEach(() => {
  cleanup()
  Reflect.deleteProperty(window, 'matchMedia')
  setHash('')
})

const statusLine = () => screen.getAllByRole('status').find(el => /sľub/.test(el.textContent ?? ''))!.textContent

test('loads the first page from the API and shows the count', async () => {
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} />)

  assert.ok(screen.getByText('Načítavam sľuby…'))
  assert.ok(await screen.findByRole('link', { name: 'Dane – sľub 1' }))
  assert.equal(screen.getAllByRole('article').length, PAGE_SIZE)
  assert.equal(statusLine(), '23 sľubov · strana 1 z 3')
  assert.ok(screen.getByText('Zobrazené 1–10 z 23'))
  assert.deepEqual(lastRequest(requests), { q: undefined, subject: undefined, category: undefined, verdict: undefined, type: undefined, page: 1, page_size: 10 })
  // Cards use the shared PromiseCard: verdict as text, link to the detail.
  const card = screen.getByRole('link', { name: 'Dane – sľub 1' })
  assert.equal(card.getAttribute('href'), '#/sluby/slub-1')
  assert.match(card.closest('article')!.textContent ?? '', /Výsledok: Splnený/)
})

test('search waits for a pause in typing, then updates the URL without a new history entry', async () => {
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} searchDelayMs={30} />)
  await screen.findByRole('link', { name: 'Dane – sľub 1' })
  const historyLength = window.history.length

  await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Hľadať sľub' }), 'dane')
  await waitFor(() => assert.equal(window.location.hash, '#/sluby?q=dane'))
  await waitFor(() => assert.equal(statusLine(), '8 sľubov'))
  assert.equal(lastRequest(requests).q, 'dane')
  // One request for the whole word, not one per letter.
  assert.equal(requests.filter(r => r.q).length, 1)
  assert.equal(window.history.length, historyLength)
})

test('filters from the bottom sheet combine, show the choice and reset the page', async () => {
  setHash('#/sluby?page=2')
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} />)
  await screen.findByRole('link', { name: 'Školy – sľub 11' })
  const user = userEvent.setup()

  await user.click(screen.getByRole('button', { name: 'Kto sľúbil' }))
  const sheet = await screen.findByRole('dialog', { name: 'Kto sľúbil?' })
  await user.click(within(sheet).getByRole('radio', { name: /^SMER/ }))
  assertAbsent(screen.queryByRole('dialog'), 'The sheet')
  await waitFor(() => assert.equal(window.location.hash, '#/sluby?subject=smer'))

  await user.click(screen.getByRole('button', { name: 'Výsledok' }))
  const verdicts = await screen.findByRole('dialog', { name: 'Ako sa plní?' })
  // Each verdict option has text and a description, not only a color dot.
  assert.ok(within(verdicts).getByRole('radio', { name: /Porušený/ }))
  await user.click(within(verdicts).getByRole('radio', { name: /Porušený/ }))

  await waitFor(() => assert.equal(window.location.hash, '#/sluby?subject=smer&verdict=porusene'))
  await waitFor(() => assert.equal(statusLine(), '6 sľubov'))
  assert.deepEqual({ ...lastRequest(requests) }, { q: undefined, subject: 'smer', category: undefined, verdict: 'porusene', type: undefined, page: 1, page_size: 10 })
  assert.ok(screen.getByRole('button', { name: 'Kto sľúbil: SMER' }))
  assert.ok(screen.getByRole('button', { name: 'Výsledok: Porušený' }))
})

test('"Zrušiť filtre" clears the search and every filter', async () => {
  setHash('#/sluby?q=dane&category=doprava&type=zakon')
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} />)

  assert.equal((await screen.findByRole('searchbox')).getAttribute('value') ?? (screen.getByRole('searchbox') as HTMLInputElement).value, 'dane')
  await waitFor(() => assert.equal(lastRequest(requests).category, 'doprava'))
  await userEvent.setup().click(await screen.findByRole('button', { name: 'Zrušiť filtre' }))

  await waitFor(() => assert.equal(window.location.hash, '#/sluby'))
  assert.equal((screen.getByRole('searchbox') as HTMLInputElement).value, '')
  await waitFor(() => assert.equal(statusLine(), '23 sľubov · strana 1 z 3'))
  // The button is shown only while something is filtered.
  assertAbsent(screen.queryByRole('button', { name: 'Zrušiť filtre' }), 'The clear button without filters')
})

test('"Na stránke" changes the page size, keeps it in the URL and survives "Zrušiť filtre"', async () => {
  setHash('#/sluby?type=zakon&page=2')
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} />)
  await waitFor(() => assert.equal(lastRequest(requests).type, 'zakon'))
  const user = userEvent.setup()

  await user.selectOptions(screen.getByRole('combobox', { name: 'Na stránke' }), '20')
  await waitFor(() => assert.equal(window.location.hash, '#/sluby?type=zakon&size=20'))
  await waitFor(() => assert.equal(lastRequest(requests).page_size, 20))
  assert.equal(lastRequest(requests).page, 1) // a new size starts from page 1

  await user.click(screen.getByRole('button', { name: 'Zrušiť filtre' }))
  await waitFor(() => assert.equal(window.location.hash, '#/sluby?size=20'))
  assert.equal((screen.getByRole('combobox', { name: 'Na stránke' }) as HTMLSelectElement).value, '20')
})

test('"Zrušiť filtre" appears only once a filter or the search is active', async () => {
  render(<PromisesPage api={fakeApi().api} />)
  await screen.findByRole('link', { name: 'Dane – sľub 1' })
  assertAbsent(screen.queryByRole('button', { name: 'Zrušiť filtre' }), 'The clear button without filters')

  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Typ sľubu' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('radio', { name: 'Zákon' }))
  assert.ok(await screen.findByRole('button', { name: 'Zrušiť filtre' }))
})

test('"Verejná správa" uses the Samospráva photo', () => {
  render(<PromiseCard title="Sľub" subject="A" category={{ label: 'Verejná správa' }} imageUrl={categoryImageUrl('sprava')} />)
  assert.equal(document.querySelector('img')?.getAttribute('src'), '/assets/samosprava.jpg')
  cleanup()
  assert.equal(categoryImageUrl('doprava'), '/assets/doprava.jpg')
})

test('cards show the photo of their category', async () => {
  render(<PromisesPage api={fakeApi().api} />)
  const card = (await screen.findByRole('link', { name: 'Dane – sľub 1' })).closest('article')!
  assert.equal(card.querySelector('img')?.getAttribute('src'), '/assets/skolstvo.jpg')
})

test('pagination moves between pages and adds history entries', async () => {
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} />)
  await screen.findByRole('link', { name: 'Dane – sľub 1' })
  const user = userEvent.setup()
  const nav = screen.getByRole('navigation', { name: 'Stránkovanie' })

  assert.equal((within(nav).getByRole('button', { name: 'Predchádzajúca strana' }) as HTMLButtonElement).disabled, true)
  assert.equal(within(nav).getByRole('button', { name: 'Strana 1' }).getAttribute('aria-current'), 'page')

  await user.click(within(nav).getByRole('button', { name: 'Strana 3' }))
  await waitFor(() => assert.equal(window.location.hash, '#/sluby?page=3'))
  await screen.findByRole('link', { name: 'Školy – sľub 23' })
  assert.equal(lastRequest(requests).page, 3)
  assert.ok(screen.getByText('Zobrazené 21–23 z 23'))
  assert.equal((screen.getByRole('button', { name: 'Ďalšia strana' }) as HTMLButtonElement).disabled, true)

  await user.click(screen.getByRole('button', { name: 'Predchádzajúca strana' }))
  await waitFor(() => assert.equal(window.location.hash, '#/sluby?page=2'))
})

test('a link with filters restores the whole list state (also after Back from a detail)', async () => {
  setHash('#/sluby?q=dane&subject=kdh&verdict=nesplnene&type=zakon')
  const { api, requests } = fakeApi()
  render(<PromisesPage api={api} />)

  await waitFor(() => assert.equal(lastRequest(requests).subject, 'kdh'))
  assert.deepEqual({ ...lastRequest(requests) }, { q: 'dane', subject: 'kdh', category: undefined, verdict: 'nesplnene', type: 'zakon', page: 1, page_size: 10 })
  assert.equal((screen.getByRole('searchbox') as HTMLInputElement).value, 'dane')
  assert.ok(await screen.findByRole('button', { name: 'Kto sľúbil: Kresťanskodemokratické hnutie' }))
  assert.ok(screen.getByRole('button', { name: 'Typ sľubu: Zákon' }))

  // Going back to a list URL (e.g. from the promise detail) re-reads it.
  act(() => {
    setHash('#/sluby?verdict=splnene')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  await waitFor(() => assert.equal(lastRequest(requests).verdict, 'splnene'))
  assert.equal((screen.getByRole('searchbox') as HTMLInputElement).value, '')
})

test('empty results: with filters offer to clear them, without filters say nothing is published', async () => {
  setHash('#/sluby?q=nič-také')
  render(<PromisesPage api={fakeApi().api} />)
  const empty = await screen.findByText('Nič sme nenašli')
  assert.ok(within(empty.closest('[role=status]')!).getByRole('button', { name: 'Zrušiť filtre' }))
  cleanup()

  setHash('')
  render(<PromisesPage api={fakeApi({ listPromises: async () => ({ items: [], total: 0, page: 1, page_size: 10 }) }).api} />)
  assert.ok(await screen.findByText('Zatiaľ tu nie sú zverejnené žiadne sľuby.'))
  const noResults = screen.getByText('Zatiaľ tu nie sú zverejnené žiadne sľuby.').closest('[role=status]')!
  assertAbsent(within(noResults as HTMLElement).queryByRole('button'), 'A clear button without filters')
})

test('error state with "Skúsiť znova"', async () => {
  let fail = true
  const { api } = fakeApi()
  const base = api.listPromises
  api.listPromises = async (params, options) => {
    if (fail) {
      fail = false
      throw new ApiError(errorMessages.network, { kind: 'network' })
    }
    return base(params, options)
  }
  render(<PromisesPage api={api} />)

  const alert = await screen.findByRole('alert')
  assert.match(alert.textContent ?? '', /Nepodarilo sa spojiť so serverom/)
  await userEvent.setup().click(within(alert).getByRole('button', { name: 'Skúsiť znova' }))
  assert.ok(await screen.findByRole('link', { name: 'Dane – sľub 1' }))
})

test('bottom sheet: arrow keys move between options, Escape closes and returns focus', async () => {
  render(<PromisesPage api={fakeApi().api} />)
  await screen.findByRole('link', { name: 'Dane – sľub 1' })
  const user = userEvent.setup()
  const chip = screen.getByRole('button', { name: 'Téma' })

  await user.click(chip)
  const sheet = await screen.findByRole('dialog', { name: 'Aká téma?' })
  assertFocused(within(sheet).getByRole('radio', { name: 'Všetky témy' }), 'The selected option')
  await user.keyboard('{ArrowDown}')
  assertFocused(within(sheet).getByRole('radio', { name: /Školstvo/ }), 'The next option')
  await user.keyboard('{Escape}')
  assertAbsent(screen.queryByRole('dialog'), 'The sheet')
  assertFocused(chip, 'The chip that opened the sheet')
  assert.equal(window.location.hash, '') // nothing chosen
})

test('desktop: dropdown instead of a sheet, chosen with the keyboard', async () => {
  setDesktop(true)
  render(<PromisesPage api={fakeApi().api} />)
  await screen.findByRole('link', { name: 'Dane – sľub 1' })
  const user = userEvent.setup()

  await user.click(screen.getByRole('button', { name: 'Typ sľubu' }))
  assertAbsent(screen.queryByRole('dialog'), 'A sheet on desktop')
  const group = screen.getByRole('radiogroup', { name: 'Aký typ sľubu?' })
  assertFocused(within(group).getByRole('radio', { name: 'Všetky typy' }), 'The selected option')
  await user.keyboard('{End}{Enter}')

  await waitFor(() => assert.equal(window.location.hash, '#/sluby?type=vagny'))
  assertFocused(screen.getByRole('button', { name: 'Typ sľubu: Vágny' }), 'The chip')

  await user.click(screen.getByRole('button', { name: 'Typ sľubu: Vágny' }))
  await user.keyboard('{Escape}')
  assertAbsent(screen.queryByRole('radiogroup'), 'The dropdown')
})

test('PromiseCard falls back to the placeholder when the category photo is missing', async () => {
  const { container } = render(<PromiseCard title="Sľub" subject="A" imageUrl="/assets/neexistuje.jpg" />)
  const image = container.querySelector('img')!
  assert.equal(image.getAttribute('src'), '/assets/neexistuje.jpg')
  fireEvent.error(image)
  await waitFor(() => assert.equal(container.querySelector('img'), null))
})
