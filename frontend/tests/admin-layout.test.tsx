import './dom.ts'
import assert from 'node:assert/strict'
import { useState } from 'react'
import { afterEach, beforeEach, test } from 'node:test'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError, errorMessages } from '../src/api/errors.ts'
import { DataTable } from '../src/components/ui/DataTable.tsx'
import { Select } from '../src/components/ui/Select.tsx'
import { adminHref, adminView } from '../src/nav.ts'
import { AdminApp } from '../src/pages/admin/AdminApp.tsx'
import { adminViewRoles, canAccess } from '../src/pages/admin/adminAccess.ts'
import { pluralAccounts } from '../src/pages/admin/components/TeamTable.tsx'
import { admin, fakeAdminApi, fakeBackend, hashIs, httpError, member, openAt, politolog, redaktor, type Account } from './admin-fakes.ts'
import { assertAbsent, assertFocused } from './assert-dom.ts'

const team = [member(admin({ totp_enabled: true })), member(politolog({ last_login_at: null })), member(redaktor({ is_active: false }))]

/** The admin area logged in as `account`, opened at `hash`. */
function openAs(account: Account, hash: string) {
  const backend = fakeBackend(account, { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, team)
  openAt(hash)
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  return { backend, adminBackend }
}

/** The menu dialog has slid out and left the page. */
const menuGone = () => waitFor(() => assertAbsent(document.querySelector('[role="dialog"]'), 'The menu'))

const navLinks = () =>
  within(screen.getByRole('navigation', { name: 'Navigácia redakcie' }))
    .getAllByRole('link')
    .map(link => link.textContent)

beforeEach(() => openAt(''))
afterEach(cleanup)

// --- routes and rules ---------------------------------------------------------------

test('admin section routes and who may open them', () => {
  assert.equal(adminView('#/admin/sluby'), 'promises')
  assert.equal(adminView('#/admin/dokumenty'), 'documents')
  assert.equal(adminView('#/admin/slovnik'), 'glossary')
  assert.equal(adminView('#/admin/audit'), 'audit')
  assert.equal(adminView('#/admin/sprava'), 'system')
  // A future detail page belongs to its section; unknown paths go home.
  assert.equal(adminView('#/admin/sluby/12'), 'promises')
  assert.equal(adminView('#/admin/slubyx'), 'home')
  assert.equal(adminHref('system'), '#/admin/sprava')
  assert.equal(adminHref('login', 'system'), '#/admin/prihlasenie?spat=system')

  // The same groups as the backend: editorial data for redaktor and overovatel, users for the admin.
  for (const view of ['promises', 'documents', 'glossary', 'audit'] as const) {
    assert.equal(canAccess(politolog(), adminViewRoles[view]), true, view)
    assert.equal(canAccess(redaktor(), adminViewRoles[view]), true, view)
  }
  assert.equal(canAccess(politolog(), adminViewRoles.system), false)
  assert.equal(canAccess(redaktor(), adminViewRoles.system), false)
  assert.equal(canAccess(admin({ totp_enabled: true }), adminViewRoles.system), true)
})

test('Slovak plural of accounts', () => {
  assert.deepEqual([0, 1, 2, 4, 5, 21].map(pluralAccounts), ['0 účtov', '1 účet', '2 účty', '4 účty', '5 účtov', '21 účtov'])
})

// --- layout and navigation ----------------------------------------------------------

test('each account type sees only its sections in the navigation and the quick links', async () => {
  openAs(politolog({ totp_enabled: true }), '#/admin')
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })
  const editorial = ['Prehľad', 'Sľuby', 'Dokumenty', 'Slovník pojmov', 'Auditná stopa']
  assert.deepEqual(navLinks(), editorial)
  assert.equal(screen.getByRole('link', { name: 'Prehľad' }).getAttribute('aria-current'), 'page')
  const quickLinks = within(screen.getByRole('main')).getAllByRole('link').map(link => link.querySelector('.font-bold')?.textContent)
  assert.deepEqual(quickLinks, ['Sľuby', 'Dokumenty', 'Slovník pojmov', 'Auditná stopa', 'Môj účet'])
  assert.ok(screen.getByRole('link', { name: 'Môj účet: Jana, Politológ' }), 'The account in the sidebar')

  cleanup()
  openAs(redaktor({ totp_enabled: true }), '#/admin')
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Peter' })
  assert.deepEqual(navLinks(), editorial)

  cleanup()
  openAs(admin({ totp_enabled: true }), '#/admin')
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Admin' })
  assert.deepEqual(navLinks(), [...editorial, 'Správa systému'])
  assert.ok(within(screen.getByRole('main')).getByRole('link', { name: /Správa systému/ }))
})

test('moving between sections marks the current one; screens still to come say so', async () => {
  openAs(redaktor(), '#/admin')
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Peter' })

  await user.click(within(screen.getByRole('navigation', { name: 'Navigácia redakcie' })).getByRole('link', { name: 'Dokumenty' }))
  await screen.findByRole('heading', { level: 1, name: 'Dokumenty' })
  await hashIs('#/admin/dokumenty')
  assert.ok(
      await screen.findByRole('table', {
        name: 'Dokumenty v redakcii',
      }),
  )
  assert.equal(screen.getByRole('link', { name: 'Dokumenty' }).getAttribute('aria-current'), 'page')
  assert.equal(screen.getByRole('link', { name: 'Prehľad' }).getAttribute('aria-current'), null)

  await user.click(
      within(
          screen.getByRole('navigation', {
            name: 'Navigácia redakcie',
          }),
      ).getByRole('link', {
        name: 'Slovník pojmov',
      }),
  )

  await screen.findByRole('heading', {
    level: 1,
    name: 'Slovník pojmov',
  })

  assert.ok(screen.getByText('Pripravujeme'))
  await user.click(screen.getByRole('link', { name: 'Môj účet: Peter, Redaktor' }))
  await screen.findByRole('heading', { level: 1, name: 'Môj účet' })
  assert.equal(screen.getByRole('link', { name: 'Môj účet: Peter, Redaktor' }).getAttribute('aria-current'), 'page')
})

test('a section of another account type shows "no access" and asks the backend nothing', async () => {
  const { adminBackend } = openAs(politolog(), '#/admin/sprava')
  const user = userEvent.setup()
  await screen.findByText('Sem nemáš prístup')
  assert.deepEqual(adminBackend.calls, [])
  assertAbsent(screen.queryByRole('link', { name: 'Správa systému' }), 'Správa systému in the navigation')

  await user.click(screen.getByRole('button', { name: 'Späť na prehľad' }))
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })
})

test('on phones and tablets the menu opens over the whole screen and slides away after choosing a page', async () => {
  openAs(politolog(), '#/admin')
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })

  const menuButton = screen.getByRole('button', { name: 'Menu' })
  assert.equal(menuButton.getAttribute('aria-expanded'), 'false')
  await user.click(menuButton)
  const drawer = screen.getByRole('dialog', { name: 'Menu redakcie' })
  assert.equal(menuButton.getAttribute('aria-expanded'), 'true')
  // Focus starts on the current page, like the sidebar shows it.
  assertFocused(within(drawer).getByRole('link', { name: 'Prehľad' }), 'The current page in the menu')
  assert.ok(within(drawer).getByRole('button', { name: 'Odhlásiť sa' }))

  // Escape and the close button close it, focus returns to the menu button at once;
  // the panel is inert while it slides out and then leaves the page.
  await user.keyboard('{Escape}')
  assertFocused(menuButton, 'The menu button')
  assert.equal(menuButton.getAttribute('aria-expanded'), 'false')
  await menuGone()
  await user.click(menuButton)
  await user.click(screen.getByRole('button', { name: 'Zavrieť menu' }))
  await menuGone()

  await user.click(menuButton)
  await user.click(within(screen.getByRole('dialog', { name: 'Menu redakcie' })).getByRole('link', { name: 'Auditná stopa' }))
  await screen.findByRole('heading', { level: 1, name: 'Auditná stopa' })
  assertFocused(menuButton, 'The menu button')
  await menuGone()
})

test('an admin without 2FA gets no navigation, only the 2FA setup and logout', async () => {
  const { adminBackend } = openAs(admin(), '#/admin/sprava')
  await screen.findByRole('heading', { level: 1, name: 'Dvojfázové overenie' })
  await hashIs('#/admin/2fa')
  assertAbsent(screen.queryByRole('navigation', { name: 'Navigácia redakcie' }), 'The navigation')
  assertAbsent(screen.queryByRole('link', { name: /Môj účet/ }), 'The account link')
  assert.ok(screen.getByRole('button', { name: 'Odhlásiť sa' }))
  assert.deepEqual(adminBackend.calls, [])
})

// --- Správa systému: the users table --------------------------------------------------

test('the admin sees the team accounts in a table and can filter them by role', async () => {
  const { adminBackend } = openAs(admin({ totp_enabled: true }), '#/admin/sprava')
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Správa systému' })

  const table = await screen.findByRole('table', { name: 'Účty redakcie' })
  assert.ok(screen.getByRole('region', { name: 'Účty redakcie' }), 'The scrollable region of the table')
  assert.deepEqual(
    within(table)
      .getAllByRole('columnheader')
      .map(cell => cell.textContent),
    ['Účet', 'Rola', '2FA', 'Posledné prihlásenie', 'Stav'],
  )
  const rows = within(table).getAllByRole('row').slice(1)
  assert.equal(rows.length, 3)
  assert.match(rows[0].textContent ?? '', /Admin \(ty\)admin@slubomer\.skAdministrátorZapnutá.*Aktívny/)
  assert.match(rows[1].textContent ?? '', /Janajana@slubomer\.skPolitológVypnutáZatiaľ nikdyAktívny/)
  assert.match(rows[2].textContent ?? '', /Peter.*RedaktorVypnutá.*Deaktivovaný/)
  assert.ok(screen.getByText('Zobrazené: 3 účty'))

  await user.selectOptions(screen.getByLabelText('Rola'), 'overovatel')
  assert.equal(within(table).getAllByRole('row').length, 2)
  assert.ok(screen.getByText('Zobrazené: 1 účet'))
  assert.ok(within(table).getByText('Jana'))
  assert.deepEqual(adminBackend.calls, ['users'], 'Filtering does not ask the backend again')
})

test('a 403 from the backend shows "no access"; a network error can be retried', async () => {
  const backend = fakeBackend(admin({ totp_enabled: true }), { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, team)
  adminBackend.failNext(httpError(403, 'Na túto akciu nemáš oprávnenie'))
  openAt('#/admin/sprava')
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  await screen.findByText('Sem nemáš prístup')
  assert.ok(screen.getByText(/Na tieto údaje tvoj účet nemá oprávnenie/))
  cleanup()

  adminBackend.failNext(new ApiError(errorMessages.network, { kind: 'network' }))
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  const user = userEvent.setup()
  await screen.findByText('Účty sa nepodarilo načítať')
  assert.ok(screen.getByText(errorMessages.network))
  await user.click(screen.getByRole('button', { name: 'Skúsiť znova' }))
  await screen.findByRole('table', { name: 'Účty redakcie' })
  assert.deepEqual(adminBackend.calls, ['users', 'users', 'users'])
})

test('a 401 while loading data ends the session: login page, then back to the same section', async () => {
  const { backend } = openAs(admin({ totp_enabled: true }), '#/admin')
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Admin' })

  backend.expire()
  await user.click(within(screen.getByRole('navigation', { name: 'Navigácia redakcie' })).getByRole('link', { name: 'Správa systému' }))
  await screen.findByText('Platnosť prihlásenia vypršala. Prihlás sa znova.')
  await hashIs('#/admin/prihlasenie?spat=system')
})

test('any 401 while loading data ends the session, even with an unexpected text', async () => {
  const backend = fakeBackend(admin({ totp_enabled: true }), { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, team)
  adminBackend.failNext(httpError(401, 'Neplatný token'))
  openAt('#/admin/sprava')
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)

  // Never a blank page: straight to the login with the explanation, and back here afterwards.
  await screen.findByText('Platnosť prihlásenia vypršala. Prihlás sa znova.')
  await hashIs('#/admin/prihlasenie?spat=system')
})

// --- shared components ----------------------------------------------------------------

test('DataTable: caption, column headers and the empty row', () => {
  const columns = [
    { key: 'name', header: 'Názov', cell: (row: { id: number; name: string }) => row.name },
    { key: 'id', header: 'Číslo', cell: (row: { id: number; name: string }) => row.id, alignEnd: true },
  ]
  const { rerender } = render(<DataTable caption="Dokumenty" columns={columns} rows={[{ id: 7, name: 'Program' }]} rowKey={row => row.id} />)
  const table = screen.getByRole('table', { name: 'Dokumenty' })
  assert.deepEqual(
    within(table)
      .getAllByRole('columnheader')
      .map(cell => cell.getAttribute('scope')),
    ['col', 'col'],
  )
  assert.deepEqual(
    within(table)
      .getAllByRole('cell')
      .map(cell => cell.textContent),
    ['Program', '7'],
  )
  assert.equal(screen.getByRole('region', { name: 'Dokumenty' }).tabIndex, 0, 'Keyboard users can scroll it')

  rerender(<DataTable caption="Dokumenty" columns={columns} rows={[]} rowKey={row => row.id} emptyText="Žiadne dokumenty." />)
  const empty = screen.getByRole('cell', { name: 'Žiadne dokumenty.' })
  assert.equal(empty.getAttribute('colspan'), '2')
})

test('Select: label, hint and error are wired to the field', async () => {
  function Harness() {
    const [value, setValue] = useState('b')
    return (
      <Select
        label="Stav"
        hint="Vyber jeden."
        error={value === 'a' ? 'Tento stav sa nedá použiť.' : undefined}
        options={[
          { value: 'a', label: 'Koncept' },
          { value: 'b', label: 'Schválený' },
        ]}
        value={value}
        onChange={setValue}
      />
    )
  }
  render(<Harness />)
  const user = userEvent.setup()
  const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Stav' })
  assert.equal(select.value, 'b')
  assert.equal(select.getAttribute('aria-invalid'), null)

  await user.selectOptions(select, 'a')
  await waitFor(() => assert.equal(select.getAttribute('aria-invalid'), 'true'))
  const described = (select.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent)
  assert.deepEqual(described, ['Vyber jeden.', 'Tento stav sa nedá použiť.'])
})
