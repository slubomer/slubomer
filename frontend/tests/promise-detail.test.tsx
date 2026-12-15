import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../src/api/errors.ts'
import type { GlossaryTermOut, PromiseDetail } from '../src/api/types.ts'
import { listLocation, promisesRoute, rememberListLocation } from '../src/nav.ts'
import { termsInTexts } from '../src/lib/promiseDetail.ts'
import { PromiseDetailPage, type PromiseDetailApi } from '../src/pages/PromiseDetailPage.tsx'
import { assertAbsent, assertFocused } from './assert-dom.ts'

const detail: PromiseDetail = {
  slug: 'skolky',
  title: 'Každé dieťa dostane miesto v škôlke',
  type: 'konkretny',
  subject: { slug: 'smer', name: 'SMER – slovenská sociálna demokracia', short_name: 'SMER' },
  category: { slug: 'skolstvo', label: 'Školstvo', tagline: null },
  verdict: { value: 'ciastocne', explanation: 'Pribudli nové miesta, ale peniaze v štátnom rozpočte zatiaľ nestačia.', published_at: '2026-11-07T12:00:00Z' },
  explained: true,
  description: 'Zabezpečíme miesto v materskej škole pre každé dieťa.',
  quote: 'Zabezpečíme miesto v materskej škole pre každé dieťa od troch rokov.',
  page: 6,
  ai_generated: true,
  document: { id: 3, kind: 'program', title: 'Volebný program – SMER', url: null, published_at: '2023-08-01' },
  evidence: [
    { role: 'zdroj', page: 6, quote: 'Zabezpečíme miesto…', vote: null, ai_generated: true, document: { id: 3, kind: 'program', title: 'Volebný program – SMER', url: null, published_at: '2023-08-01' } },
    {
      role: 'podklad',
      page: null,
      quote: null,
      vote: { faza: 'finalne', vysledok: 'Návrh prešiel', strana_za: 38, clenov_strany: 42, celkom_za: 79, pritomnych: 141 },
      ai_generated: false,
      document: { id: 9, kind: 'hlasovanie', title: 'Hlasovanie o novele školského zákona', url: 'https://www.nrsr.sk/web/', published_at: '2025-03-12' },
    },
  ],
  history: [
    { value: 'ciastocne', explanation: 'Pribudli nové miesta…', published_at: '2026-11-07T12:00:00Z', version: 2, reviewer_role: 'politológ', ai_generated: false },
    { value: 'nesplnene', explanation: 'Zatiaľ sa nič nestalo.', published_at: '2026-05-01T12:00:00Z', version: 1, reviewer_role: null, ai_generated: true },
  ],
  comments: [{ author_role: 'politológ', text: 'Kapacity rastú najmä v krajských mestách.', created_at: '2026-11-08T09:00:00Z', updated_at: null }],
}

const glossary: GlossaryTermOut[] = [
  { slug: 'statny-rozpocet', name: 'Štátny rozpočet', short: 'Plán štátnych príjmov a výdavkov.', long: null, example: '', wiki_url: null, source_name: null, stems: ['štátn\\p{L}* rozpoč', 'rozpoč'] },
  { slug: 'parlament', name: 'Parlament', short: 'Prijíma zákony.', long: null, example: '', wiki_url: null, source_name: null, stems: ['parlament'] },
  { slug: 'zly', name: 'Zlý vzor', short: '', long: null, example: '', wiki_url: null, source_name: null, stems: ['(nezatvorené'] },
]

function fakeApi(overrides: Partial<PromiseDetailApi> = {}) {
  const requested: string[] = []
  const api: PromiseDetailApi = {
    getPromise: async slug => {
      requested.push(slug)
      return detail
    },
    listGlossaryTerms: async () => glossary,
    ...overrides,
  }
  return { api, requested }
}

beforeEach(() => window.history.replaceState(null, '', '/'))
afterEach(cleanup)

test('routes: list, detail and feedback form under #/sluby', () => {
  assert.deepEqual(promisesRoute('#/sluby'), { view: 'list' })
  assert.deepEqual(promisesRoute('#/sluby?q=dane'), { view: 'list' })
  assert.deepEqual(promisesRoute('#/sluby/skolky'), { view: 'detail', slug: 'skolky' })
  assert.deepEqual(promisesRoute('#/sluby/zv%C3%BD%C5%A1ime-platy/namietka'), { view: 'feedback', slug: 'zvýšime-platy' })
})

test('"Späť" goes to the last list URL with its filters', () => {
  rememberListLocation('#/sluby?subject=smer&page=2')
  rememberListLocation('#/sluby/skolky') // a detail does not overwrite it
  assert.equal(listLocation(), '#/sluby?subject=smer&page=2')
})

test('detail shows verdict, quote, evidence, glossary terms and comments', async () => {
  rememberListLocation('#/sluby?verdict=ciastocne')
  const { api, requested } = fakeApi()
  render(<PromiseDetailPage slug="skolky" api={api} />)

  assert.ok(screen.getByText('Načítavam sľub…'))
  assert.ok(await screen.findByRole('heading', { level: 1, name: detail.title }))
  assert.deepEqual(requested, ['skolky'])

  const verdict = screen.getByRole('region', { name: 'VÝSLEDOK' })
  assert.match(verdict.textContent ?? '', /Čiastočne splnený/)
  assert.match(verdict.textContent ?? '', /Pribudli nové miesta/)
  assert.match(verdict.textContent ?? '', /Overil politológ/)
  assert.match(verdict.textContent ?? '', /Predošlé hodnotenia \(1\)/)

  assert.match(screen.getByRole('figure').textContent ?? '', /od troch rokov.*Nájdené AI.*Volebný program – SMER, strana 6/s)
  assert.ok(screen.getByText('Kapacity rastú najmä v krajských mestách.'))

  // Terms are matched in inflected forms ("rozpočte"); a broken stem from the API is skipped.
  const help = screen.getByRole('region', { name: 'Nerozumieš nejakému slovu?' })
  assert.equal(within(help).getByRole('link', { name: 'Štátny rozpočet' }).getAttribute('href'), '#/slovnik/statny-rozpocet')
  assertAbsent(within(help).queryByRole('link', { name: 'Parlament' }), 'A term that is not in the text')

  assert.equal(screen.getByRole('link', { name: /Späť na sľuby/ }).getAttribute('href'), '#/sluby?verdict=ciastocne')
  assert.equal(screen.getByRole('link', { name: /Nesúhlasíš s výsledkom/ }).getAttribute('href'), '#/sluby/skolky/namietka')
})

test('evidence opens a preview with the vote; Escape closes it', async () => {
  render(<PromiseDetailPage slug="skolky" api={fakeApi().api} />)
  const user = userEvent.setup()
  const button = await screen.findByRole('button', { name: /Podklad k hodnoteniu/ })

  await user.click(button)
  const dialog = await screen.findByRole('dialog', { name: 'Hlasovanie o novele školského zákona' })
  assert.match(dialog.textContent ?? '', /Návrh prešiel/)
  assert.match(dialog.textContent ?? '', /38 z 42/)
  assert.equal(within(dialog).getByRole('link', { name: /Otvoriť dokument/ }).getAttribute('href'), 'https://www.nrsr.sk/web/')

  await user.keyboard('{Escape}')
  assertAbsent(screen.queryByRole('dialog'), 'The preview')
  assertFocused(button, 'The evidence button')
})

test('a missing promise shows "Sľub sa nenašiel" with a way back', async () => {
  render(<PromiseDetailPage slug="nie-je" api={fakeApi({ getPromise: async () => { throw new ApiError('Sľub sa nenašiel', { kind: 'http', status: 404 }) } }).api} />)
  const alert = await screen.findByRole('alert')
  assert.match(alert.textContent ?? '', /Sľub sa nenašiel/)
  assertAbsent(within(alert).queryByRole('button'), 'A retry button for a 404')
  assert.ok(screen.getByRole('link', { name: 'Späť na sľuby' }))
})

test('abbreviations match only exactly, words also in other forms', () => {
  const term = (name: string, stems: string[]): GlossaryTermOut => ({ slug: name, name, short: '', long: null, example: null, wiki_url: null, source_name: null, stems })
  const terms = [term('VO', []), term('SP (stavebné povolenie)', []), term('dlhová brzda', ['dlhov\\p{L}*\\s+brzd'])]
  const found = (text: string) => termsInTexts(terms, text).map(t => t.name)

  assert.deepEqual(found('Voda vo vodovode, VOP a spolu.'), [])
  assert.deepEqual(found('Zrýchlime VO, vydáme SP.'), ['VO', 'SP (stavebné povolenie)'])
  assert.deepEqual(found('Podľa dlhovej brzdy.'), ['dlhová brzda'])
})
