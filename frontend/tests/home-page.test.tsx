import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError, errorMessages } from '../src/api/errors.ts'
import type { ApiVerdictValue, OverviewStats, Page, PromiseListItem, SubjectStatsOut } from '../src/api/types.ts'
import { verdictList } from '../src/constants/verdicts.ts'
import { HomePage, type HomeApi } from '../src/pages/HomePage.tsx'
import { assertAbsent } from './assert-dom.ts'

afterEach(cleanup)

const overview: OverviewStats = { total: 10, unrated: 1, by_verdict: { splnene: 3, ciastocne: 2, porusene: 1, nesplnene: 3 } }

const subjects: SubjectStatsOut[] = [
  { subject: { slug: 'smer', name: 'SMER – slovenská sociálna demokracia', short_name: 'SMER' }, total: 6, by_verdict: { splnene: 2, ciastocne: 1, porusene: 1, nesplnene: 2 }, unrated: 0 },
  { subject: { slug: 'kdh', name: 'Kresťanskodemokratické hnutie', short_name: null }, total: 3, by_verdict: { splnene: 1, ciastocne: 1, nesplnene: 1 }, unrated: 0 },
  // A subject without public promises is not drawn.
  { subject: { slug: 'nova', name: 'Nová strana', short_name: null }, total: 0, by_verdict: {}, unrated: 0 },
]

const promise = (slug: string, title: string, value: ApiVerdictValue): PromiseListItem => ({
  slug,
  title,
  type: 'zakon',
  subject: subjects[0].subject,
  category: { slug: 'skolstvo', label: 'Školstvo', tagline: null },
  verdict: { value, explanation: 'Vysvetlenie.', published_at: '2026-11-30T10:00:00Z' },
})

const latest: Page<PromiseListItem> = {
  items: [promise('platy-ucitelov', 'Zvýšime platy učiteľov', 'splnene'), promise('obchvat', 'Postavíme obchvat', 'porusene')],
  total: 2,
  page: 1,
  page_size: 3,
}

type Calls = { overview: number; subjects: number; promises: number; signals: AbortSignal[] }

function fakeApi(overrides: Partial<HomeApi> = {}): HomeApi & { calls: Calls } {
  const calls: Calls = { overview: 0, subjects: 0, promises: 0, signals: [] }
  return {
    calls,
    getOverviewStats: async options => {
      calls.overview++
      if (options?.signal) calls.signals.push(options.signal)
      return overview
    },
    getSubjectStats: async () => {
      calls.subjects++
      return subjects
    },
    listPromises: async () => {
      calls.promises++
      return latest
    },
    ...overrides,
  } as HomeApi & { calls: Calls }
}

test('loads /stats/overview and /stats/subjects and shows the total and every verdict as text', async () => {
  const api = fakeApi()
  render(<HomePage api={api} />)

  assert.ok(screen.getByText('Načítavam štatistiky…'))
  const summary = await screen.findByRole('link', { name: /Výsledky v skratke/ })

  assert.match(summary.textContent ?? '', /10 sľubov spolu/)
  for (const verdict of verdictList) {
    const item = within(summary).getByText(verdict.label).closest('li')!
    assert.equal(item.textContent, `${verdict.label}${overview.by_verdict[verdict.key]}`)
  }
  assert.match(summary.textContent ?? '', /Z toho 1 sľub zatiaľ bez verdiktu\./)
  assert.equal(api.calls.overview, 1)
  assert.equal(api.calls.subjects, 1)
})

test('compares subjects in both charts, with numbers for screen readers', async () => {
  render(<HomePage api={fakeApi()} />)

  assert.ok(await screen.findByRole('heading', { name: 'Kto plní sľuby?' }))
  assert.ok(screen.getByRole('heading', { name: 'Plnenie podľa strán' }))
  assert.ok(screen.getByRole('heading', { name: 'Splnené vs. nesplnené' }))

  // Short name in the charts, full name in the data table; empty subjects are left out.
  assert.ok(screen.getAllByText('SMER').length > 0)
  const table = screen.getByRole('table', { name: 'Plnenie podľa strán' })
  assert.ok(within(table).getByRole('rowheader', { name: 'SMER – slovenská sociálna demokracia' }))
  assert.ok(within(table).getByRole('rowheader', { name: 'Kresťanskodemokratické hnutie' }))
  assertAbsent(within(table).queryByText('Nová strana'), 'A subject without public promises')
  assert.ok(screen.getByText('2 z 6 splnených'))
})

test('shows the latest promises with their verdict as text and links to the detail', async () => {
  render(<HomePage api={fakeApi()} />)

  const link = await screen.findByRole('link', { name: 'Zvýšime platy učiteľov' })
  assert.equal(link.getAttribute('href'), '#/sluby/platy-ucitelov')
  const card = link.closest('article')!
  assert.match(card.textContent ?? '', /Výsledok: Splnený/)
  assert.match(screen.getByRole('link', { name: 'Postavíme obchvat' }).closest('article')!.textContent ?? '', /Porušený/)
  assert.equal(screen.getByRole('link', { name: 'Pozrieť všetky sľuby' }).getAttribute('href'), '#/sluby')
})

test('shows no statistics and no made-up data when nothing is published yet', async () => {
  const api = fakeApi({
    getOverviewStats: async () => ({ total: 0, unrated: 0, by_verdict: { splnene: 0, ciastocne: 0, porusene: 0, nesplnene: 0 } }),
    getSubjectStats: async () => subjects.map(row => ({ ...row, total: 0, by_verdict: {} })),
    listPromises: async () => ({ items: [], total: 0, page: 1, page_size: 3 }),
  })
  render(<HomePage api={api} />)

  // Wait until both requests are done.
  await waitFor(() => {
    // Fails (and is retried) while loading – must not print the DOM node, see assert-dom.ts.
    assertAbsent(screen.queryByText('Načítavam štatistiky…'), 'The statistics loading state')
    assertAbsent(screen.queryByText('Načítavam sľuby…'), 'The promises loading state')
  })
  // Only API data: no summary with zeros, no charts, no cards, no demo parties.
  assertAbsent(screen.queryByRole('link', { name: /Výsledky v skratke/ }), 'The summary')
  assertAbsent(screen.queryByRole('heading', { name: 'Kto plní sľuby?' }), 'The charts section')
  assertAbsent(screen.queryByRole('heading', { name: 'Čerstvo overené' }), 'The latest promises section')
  assertAbsent(screen.queryByText('Subjekt A'), 'Demo data')
  assertAbsent(screen.queryByRole('alert'), 'An error message')
  // The static parts of the page stay.
  assert.ok(screen.getByRole('heading', { level: 1, name: /Čo politici sľúbili\?/ }))
  assert.ok(screen.getByRole('heading', { name: 'Ako na to?' }))
})

test('error state with "Skúsiť znova" that reloads the statistics', async () => {
  let fail = true
  const api = fakeApi()
  const base = api.getOverviewStats
  api.getOverviewStats = async options => {
    if (fail) {
      fail = false
      throw new ApiError(errorMessages.network, { kind: 'network' })
    }
    return base(options)
  }
  render(<HomePage api={api} />)

  const alert = await screen.findByRole('alert')
  assert.match(alert.textContent ?? '', /Nepodarilo sa spojiť so serverom/)
  await userEvent.setup().click(within(alert).getByRole('button', { name: 'Skúsiť znova' }))

  assert.ok(await screen.findByRole('link', { name: /Výsledky v skratke/ }))
  assertAbsent(screen.queryByRole('alert'), 'An error message')
  assert.equal(api.calls.subjects, 2)
})

test('errors that a retry cannot fix get no retry button', async () => {
  render(<HomePage api={fakeApi({ getSubjectStats: async () => { throw new ApiError('Požiadavka nie je platná.', { kind: 'http', status: 422 }) } })} />)

  const alert = await screen.findByRole('alert')
  assert.match(alert.textContent ?? '', /Požiadavka nie je platná\./)
  assertAbsent(within(alert).queryByRole('button'), 'A retry button')
})

test('a failing promise list does not hide the statistics', async () => {
  render(<HomePage api={fakeApi({ listPromises: async () => { throw new ApiError(errorMessages.timeout, { kind: 'timeout' }) } })} />)

  assert.ok(await screen.findByRole('link', { name: /Výsledky v skratke/ }))
  const alert = await screen.findByRole('alert')
  assert.match(alert.textContent ?? '', /Server neodpovedá/)
  assert.ok(within(alert.closest('section')!).getByRole('heading', { name: 'Čerstvo overené' }))
})

test('older 3-status backend values are counted under the new statuses', async () => {
  render(<HomePage api={fakeApi({ getOverviewStats: async () => ({ total: 6, unrated: 0, by_verdict: { splneny: 1, nesplneny: 2, v_procese: 3 } }) })} />)

  const summary = await screen.findByRole('link', { name: /Výsledky v skratke/ })
  assert.equal(within(summary).getByText('Čiastočne splnený').closest('li')!.textContent, 'Čiastočne splnený3')
  assert.equal(within(summary).getByText('Nesplnený').closest('li')!.textContent, 'Nesplnený2')
})

test('hero search submits the trimmed query with Enter', async () => {
  const searches: string[] = []
  render(<HomePage api={fakeApi()} onSearch={query => searches.push(query)} />)

  const user = userEvent.setup()
  await user.type(screen.getByRole('searchbox', { name: 'Hľadať medzi sľubmi' }), '  dane {Enter}')
  await user.click(screen.getByRole('button', { name: 'Vyhľadať' }))
  assert.deepEqual(searches, ['dane', 'dane'])
})

test('hero search button is disabled until something is typed', async () => {
  const searches: string[] = []
  render(<HomePage api={fakeApi()} onSearch={query => searches.push(query)} />)

  const user = userEvent.setup()
  const button = screen.getByRole('button', { name: 'Vyhľadať' }) as HTMLButtonElement
  const input = screen.getByRole('searchbox', { name: 'Hľadať medzi sľubmi' })
  assert.equal(button.disabled, true)

  // Only spaces: still disabled, and Enter does not search.
  await user.type(input, '   {Enter}')
  assert.equal(button.disabled, true)
  assert.deepEqual(searches, [])

  await user.type(input, 'dane')
  assert.equal(button.disabled, false)

  await user.clear(input)
  assert.equal(button.disabled, true)
})

test('hero search opens the promise list by default', async () => {
  render(<HomePage api={fakeApi()} />)
  await userEvent.setup().type(screen.getByRole('searchbox'), 'školstvo{Enter}')
  assert.equal(window.location.hash, '#/sluby?q=%C5%A1kolstvo')
  window.location.hash = ''
})

test('leaving the page cancels pending requests', async () => {
  const api = fakeApi()
  api.getOverviewStats = options => new Promise((_resolve, reject) => {
    api.calls.signals.push(options!.signal!)
    options!.signal!.addEventListener('abort', () => reject(new ApiError(errorMessages.aborted, { kind: 'aborted' })))
  })
  const { unmount } = render(<HomePage api={api} />)
  await waitFor(() => assert.equal(api.calls.signals.length, 1))
  unmount()
  assert.equal(api.calls.signals[0].aborted, true)
})
