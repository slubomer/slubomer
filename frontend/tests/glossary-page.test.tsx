import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError, errorMessages } from '../src/api/errors.ts'
import type { GlossaryTermOut } from '../src/api/types.ts'
import { glossarySlugFromHash, glossaryTermHref } from '../src/nav.ts'
import { GlossaryPage } from '../src/pages/GlossaryPage.tsx'
import { hashIs, openAt } from './admin-fakes.ts'
import { assertAbsent } from './assert-dom.ts'

const term = (slug: string, name: string, short: string, more: Partial<GlossaryTermOut> = {}): GlossaryTermOut => ({
  slug,
  name,
  short,
  long: null,
  example: null,
  wiki_url: null,
  source_name: null,
  stems: [],
  ...more,
})

const glossary: GlossaryTermOut[] = [
  term('zakon', 'Zákon', 'Pravidlo, ktoré schváli parlament.'),
  term('dph', 'DPH', 'Daň z pridanej hodnoty, platí sa pri nákupe.'),
  term('statny-rozpocet', 'Štátny rozpočet', 'Plán štátnych príjmov a výdavkov na rok.', {
    long: 'Pripravuje ho vláda.\nSchvaľuje ho parlament ako zákon.',
    example: 'Rozpočet na rok 2026 počíta so schodkom.',
    wiki_url: 'https://sk.wikipedia.org/wiki/%C5%A0t%C3%A1tny_rozpo%C4%8Det',
    source_name: 'Wikipédia: Štátny rozpočet',
  }),
  term('cistá-mzda', 'Čistá mzda', 'Mzda po odpočítaní daní a odvodov.', { wiki_url: 'https://www.financnasprava.sk/sk/titulna-stranka' }),
  term('dlhova-brzda', 'Dlhová brzda', 'Zákon, ktorý obmedzuje zadlžovanie štátu.', { wiki_url: 'javascript:alert(1)', source_name: 'Ústavný zákon' }),
]

function openGlossary(hash = '#/slovnik', terms = glossary) {
  openAt(hash)
  const requests: string[] = []
  render(
    <GlossaryPage
      api={{
        listGlossaryTerms: async () => {
          requests.push('glossary')
          return terms
        },
      }}
    />,
  )
  return { user: userEvent.setup(), requests }
}

const termNames = () => Array.from(document.querySelectorAll('[data-term-key]'), link => link.textContent)
const letter = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Abeceda' })).getByRole('button', { name })

beforeEach(() => openAt(''))
afterEach(cleanup)

test('the address of a term in the glossary', () => {
  assert.equal(glossaryTermHref('statny-rozpocet'), '#/slovnik/statny-rozpocet')
  assert.equal(glossaryTermHref('a b/c'), '#/slovnik/a%20b%2Fc')
  assert.equal(glossarySlugFromHash('#/slovnik'), null)
  assert.equal(glossarySlugFromHash('#/slovnik/'), null)
  assert.equal(glossarySlugFromHash('#/slovnik/dph?x=1'), 'dph')
  assert.equal(glossarySlugFromHash('#/slovnik/a%20b%2Fc'), 'a b/c')
  assert.equal(glossarySlugFromHash('#/slovnik/%E0%A4%A'), null, 'a broken address opens the list')
  assert.equal(glossarySlugFromHash('#/slovnik/dph/navyse'), null)
  assert.equal(glossarySlugFromHash('#/sluby/dph'), null)
})

test('the public glossary lists every term alphabetically under an A–Z index', async () => {
  const { user, requests } = openGlossary()
  await screen.findByText('V slovníku je 5 pojmov')
  assert.ok(screen.getByRole('heading', { level: 1, name: 'Slovník' }))
  assert.deepEqual(termNames(), ['Čistá mzda', 'Dlhová brzda', 'DPH', 'Štátny rozpočet', 'Zákon'], 'Slovak order: Č after C, Š after S')
  assert.deepEqual(requests, ['glossary'])

  // Each row: the name and the short explanation, nothing more.
  const row = screen.getByRole('link', { name: 'Štátny rozpočet' })
  assert.equal(row.getAttribute('href'), '#/slovnik/statny-rozpocet')
  assert.equal(row.closest('li')?.textContent, 'Štátny rozpočetPlán štátnych príjmov a výdavkov na rok.')
  assertAbsent(screen.queryByText(/Pripravuje ho vláda/), 'the longer explanation in the list')

  assert.equal((letter(/^Písmeno A,/) as HTMLButtonElement).disabled, true)
  await user.click(letter(/^Písmeno Š,/))
  assert.equal(document.activeElement, screen.getByRole('heading', { level: 2, name: 'Písmeno Š, 1 pojem' }))

  await user.type(screen.getByRole('searchbox', { name: 'Hľadať pojem' }), 'parlament')
  await screen.findByText('Nájdené: 2 pojmy')
  assert.deepEqual(termNames(), ['Štátny rozpočet', 'Zákon'], 'the longer explanation is searched too')
  assert.equal((letter(/^Písmeno D,/) as HTMLButtonElement).disabled, true)

  await user.clear(screen.getByRole('searchbox', { name: 'Hľadať pojem' }))
  await user.type(screen.getByRole('searchbox', { name: 'Hľadať pojem' }), '(a+)+$')
  await screen.findByText('Hľadanému textu nezodpovedá žiadny pojem.')
  assertAbsent(screen.queryByRole('navigation', { name: 'Abeceda' }), 'the index of an empty result')
})

test('a term opens in a dialog with everything about it; Back closes it', async () => {
  const { user } = openGlossary()
  const link = await screen.findByRole('link', { name: 'Štátny rozpočet' })
  await user.click(link)
  await hashIs('#/slovnik/statny-rozpocet')

  const dialog = await screen.findByRole('dialog', { name: 'Štátny rozpočet' })
  assert.ok(within(dialog).getByText('Plán štátnych príjmov a výdavkov na rok.'))
  assert.ok(within(dialog).getByRole('heading', { level: 3, name: 'Podrobnejšie' }))
  assert.match(dialog.textContent ?? '', /Pripravuje ho vláda\.\s*Schvaľuje ho parlament ako zákon\./)
  assert.ok(within(dialog).getByText('Rozpočet na rok 2026 počíta so schodkom.'))
  const source = within(dialog).getByRole('link', { name: /Wikipédia: Štátny rozpočet/ })
  assert.equal(source.getAttribute('href'), 'https://sk.wikipedia.org/wiki/%C5%A0t%C3%A1tny_rozpo%C4%8Det')
  assert.equal(source.getAttribute('target'), '_blank')
  assert.equal(source.getAttribute('rel'), 'noopener noreferrer')

  // The neighbours in the list, in the same dialog.
  await user.click(within(dialog).getByRole('button', { name: 'Ďalší pojem: Zákon' }))
  await hashIs('#/slovnik/zakon')
  await screen.findByRole('dialog', { name: 'Zákon' })
  assertAbsent(screen.queryByRole('heading', { name: 'Podrobnejšie' }), 'an empty longer explanation')
  assertAbsent(screen.queryByRole('button', { name: /^Ďalší pojem/ }), 'next after the last term')
  await user.click(screen.getByRole('button', { name: 'Predchádzajúci pojem: Štátny rozpočet' }))
  await screen.findByRole('dialog', { name: 'Štátny rozpočet' })

  await user.click(screen.getByRole('button', { name: 'Zavrieť' }))
  await hashIs('#/slovnik')
  await waitFor(() => assertAbsent(screen.queryByRole('dialog'), 'the dialog'))
  assert.equal(document.activeElement, link, 'focus returns to the term in the list')
})

test('a link from a promise opens the term directly; only web addresses become links', async () => {
  const { user } = openGlossary('#/slovnik/cistá-mzda')
  const dialog = await screen.findByRole('dialog', { name: 'Čistá mzda' })
  assert.equal(within(dialog).getByRole('link', { name: /financnasprava\.sk/ }).getAttribute('href'), 'https://www.financnasprava.sk/sk/titulna-stranka', 'no source name: the site is shown')
  assertAbsent(within(dialog).queryByRole('button', { name: /^Predchádzajúci pojem/ }), 'previous before the first term')

  await user.click(within(dialog).getByRole('button', { name: 'Ďalší pojem: Dlhová brzda' }))
  const brzda = await screen.findByRole('dialog', { name: 'Dlhová brzda' })
  assert.ok(within(brzda).getByText('Ústavný zákon'))
  assertAbsent(within(brzda).queryByRole('link', { name: /Ústavný zákon/ }), 'a javascript: address as a link')

  await user.keyboard('{Escape}')
  await hashIs('#/slovnik')
  await waitFor(() => assertAbsent(screen.queryByRole('dialog'), 'the dialog'))
  assert.ok(screen.getByText('V slovníku je 5 pojmov'))
})

test('an unknown term says so and offers the whole glossary', async () => {
  const { user } = openGlossary('#/slovnik/neexistuje')
  const dialog = await screen.findByRole('dialog', { name: 'Pojem sa nenašiel' })
  await user.click(within(dialog).getByRole('button', { name: 'Zobraziť celý slovník' }))
  await hashIs('#/slovnik')
  await waitFor(() => assertAbsent(screen.queryByRole('dialog'), 'the dialog'))
})

test('the glossary shows an error it can retry', async () => {
  openAt('#/slovnik')
  let calls = 0
  render(
    <GlossaryPage
      api={{
        listGlossaryTerms: async () => {
          calls += 1
          if (calls === 1) throw new ApiError(errorMessages.network, { kind: 'network' })
          return glossary
        },
      }}
    />,
  )
  const retry = await screen.findByRole('button', { name: /Skúsiť znova/ })
  await userEvent.setup().click(retry)
  await screen.findByText('V slovníku je 5 pojmov')
})
