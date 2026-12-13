import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { useState } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from '../src/components/ui/Button.tsx'
import { ErrorState } from '../src/components/ui/ErrorState.tsx'
import { Input } from '../src/components/ui/Input.tsx'
import { SearchInput } from '../src/components/ui/SearchInput.tsx'
import { assertAbsent, assertFocused } from './assert-dom.ts'

afterEach(cleanup)

test('Button is reachable by Tab and activates with Enter and Space', async () => {
  const user = userEvent.setup()
  let clicks = 0
  render(<Button onClick={() => clicks++}>Pokračovať</Button>)
  const button = screen.getByRole('button', { name: 'Pokračovať' })

  await user.tab()
  assertFocused(button, 'The button')
  await user.keyboard('{Enter}')
  await user.keyboard(' ')
  assert.equal(clicks, 2)
})

test('disabled and loading buttons ignore activation and are skipped by Tab', async () => {
  const user = userEvent.setup()
  let clicks = 0
  render(
    <>
      <Button disabled onClick={() => clicks++}>Neaktívne</Button>
      <Button loading onClick={() => clicks++}>Odosielam</Button>
      <Button onClick={() => clicks++}>Aktívne</Button>
    </>,
  )
  await user.tab()
  assertFocused(screen.getByRole('button', { name: 'Aktívne' }), 'The enabled button')
  await user.click(screen.getByRole('button', { name: 'Neaktívne' }))
  await user.click(screen.getByRole('button', { name: 'Odosielam' }))
  assert.equal(clicks, 0)
})

test('Input is focusable via its label and accepts typing', async () => {
  const user = userEvent.setup()
  render(<Input label="Tvoj e-mail" type="email" />)
  await user.click(screen.getByText('Tvoj e-mail'))
  const field = screen.getByLabelText('Tvoj e-mail')
  assertFocused(field, 'The field')
  await user.keyboard('ty@email.sk')
  assert.equal((field as HTMLInputElement).value, 'ty@email.sk')
})

test('Input error is exposed to assistive technology', () => {
  render(<Input label="E-mail" error="Zadaj platnú adresu." />)
  const field = screen.getByRole('textbox', { name: 'E-mail' })
  assert.equal(field.getAttribute('aria-invalid'), 'true')
  assert.equal(field.getAttribute('aria-describedby'), document.getElementById(field.id + '-error')?.id)
})

function ControlledSearch({ onClear }: { onClear?: () => void }) {
  const [value, setValue] = useState('')
  return <SearchInput value={value} onChange={setValue} onClear={onClear} />
}

test('SearchInput: type, Tab to clear button, Enter clears and returns focus', async () => {
  const user = userEvent.setup()
  let cleared = 0
  render(<ControlledSearch onClear={() => cleared++} />)
  const field = screen.getByRole('searchbox', { name: 'Hľadať sľub' }) as HTMLInputElement

  await user.tab()
  assertFocused(field, 'The field')
  await user.keyboard('škola')
  assert.equal(field.value, 'škola')

  await user.tab()
  const clear = screen.getByRole('button', { name: 'Vymazať vyhľadávanie' })
  assertFocused(clear, 'The clear button')
  await user.keyboard('{Enter}')

  assert.equal(field.value, '')
  assert.equal(cleared, 1)
  assertFocused(field, 'The field')
  assertAbsent(screen.queryByRole('button', { name: 'Vymazať vyhľadávanie' }), 'The clear button')
})

test('SearchInput: Escape clears the query', async () => {
  const user = userEvent.setup()
  render(<ControlledSearch />)
  const field = screen.getByRole('searchbox') as HTMLInputElement
  await user.type(field, 'doprava')
  await user.keyboard('{Escape}')
  assert.equal(field.value, '')
})

test('ErrorState retry button works from the keyboard', async () => {
  const user = userEvent.setup()
  let retries = 0
  render(<ErrorState onRetry={() => retries++} />)
  assert.ok(screen.getByRole('alert'))
  await user.tab()
  await user.keyboard('{Enter}')
  assert.equal(retries, 1)
})
