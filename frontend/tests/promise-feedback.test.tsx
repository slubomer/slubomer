import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PromiseDetail } from '../src/api/types.ts'
import { PromiseFeedbackPage, validateFeedback, type PromiseFeedbackApi } from '../src/pages/PromiseFeedbackPage.tsx'
import { assertAbsent, assertFocused } from './assert-dom.ts'

const detail = { slug: 'skolky', title: 'Každé dieťa dostane miesto v škôlke', verdict: { value: 'ciastocne', explanation: '', published_at: null } } as PromiseDetail

function fakeApi() {
  const requested: string[] = []
  const api: PromiseFeedbackApi = {
    getPromise: async slug => {
      requested.push(slug)
      return detail
    },
  }
  return { api, requested }
}

afterEach(cleanup)

test('feedback validation messages', () => {
  assert.deepEqual(Object.keys(validateFeedback({ type: null, text: '', link: '', email: '' })), ['type', 'text'])
  assert.deepEqual(validateFeedback({ type: 'dokaz', text: 'Chýba tam zákon č. 245/2008.', link: 'slov-lex', email: 'ja@' }), {
    link: 'Zadaj celú adresu, napríklad https://www.slov-lex.sk/…',
    email: 'Zadaj platnú e-mailovú adresu.',
  })
  assert.deepEqual(validateFeedback({ type: 'ine', text: 'Podľa mňa to nesedí.', link: 'https://www.slov-lex.sk/x', email: '' }), {})
})

test('feedback form: errors move focus, keyboard choice, confirmation without sending anything', async () => {
  const { api, requested } = fakeApi()
  render(<PromiseFeedbackPage slug="skolky" api={api} />)
  const user = userEvent.setup()
  assert.ok(await screen.findByText(detail.title))

  await user.click(screen.getByRole('button', { name: /Odoslať upozornenie/ }))
  assert.ok(screen.getByText('Vyber, čo nesedí.'))
  assertFocused(screen.getByRole('radio', { name: /Nesúhlasím s výsledkom/ }), 'The first option')

  await user.keyboard('{ArrowRight}')
  assert.equal(screen.getByRole('radio', { name: /Chýba alebo nesedí dôkaz/ }).getAttribute('aria-checked'), 'true')
  assertAbsent(screen.queryByText('Vyber, čo nesedí.'), 'The type error after choosing')

  await user.type(screen.getByRole('textbox', { name: 'Popis' }), 'Chýba novela zákona z roku 2025.')
  await user.type(screen.getByRole('textbox', { name: 'Tvoj e-mail' }), 'ja@')
  await user.click(screen.getByRole('button', { name: /Odoslať upozornenie/ }))
  assert.equal(screen.getByRole('textbox', { name: 'Tvoj e-mail' }).getAttribute('aria-invalid'), 'true')
  assertFocused(screen.getByRole('textbox', { name: 'Tvoj e-mail' }), 'The e-mail field')

  await user.clear(screen.getByRole('textbox', { name: 'Tvoj e-mail' }))
  await user.click(screen.getByRole('button', { name: /Odoslať upozornenie/ }))
  const heading = await screen.findByRole('heading', { level: 1, name: 'Vďaka za upozornenie!' })
  assertFocused(heading, 'The confirmation heading')
  assert.ok(screen.getByText('Ukážka – nič sa neodoslalo.'))
  // No backend endpoint exists: only the promise was read, nothing was written.
  assert.deepEqual(requested, ['skolky'])
})
