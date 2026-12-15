import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AdminApp } from '../src/pages/admin/AdminApp.tsx'
import { generatePassword, userErrorsFromApi, validateNewUser } from '../src/pages/admin/users/userForm.ts'
import { systemRoute } from '../src/pages/admin/users/userRoutes.ts'
import { admin, fakeAdminApi, fakeBackend, hashIs, httpError, member, openAt, politolog, redaktor, type Account } from './admin-fakes.ts'
import { assertAbsent, assertFocused } from './assert-dom.ts'

const me = admin({ totp_enabled: true })

/** The admin area as `account`, opened at `hash`, with the admin, Jana (political scientist) and Peter (editor, deactivated). */
function openAs(account: Account, hash: string) {
  const team = [member(me), member(politolog({ last_login_at: null })), member(redaktor({ is_active: false }))]
  const backend = fakeBackend(account, { loggedIn: true })
  const adminBackend = fakeAdminApi(backend, team)
  openAt(hash)
  render(<AdminApp api={backend.api} adminApi={adminBackend.api} />)
  return { backend, adminBackend, user: userEvent.setup() }
}

const dialog = (name: string) => screen.findByRole('dialog', { name })
const field = (name: RegExp | string) => screen.getByRole('textbox', { name })
const passwordField = (label: string) => screen.getByLabelText(label, { selector: 'input' }) as HTMLInputElement
const card = (name: string) => screen.getByRole('region', { name })

beforeEach(() => openAt(''))
afterEach(cleanup)

// --- rules ----------------------------------------------------------------------------

test('addresses inside Správa systému', () => {
  assert.deepEqual(systemRoute('#/admin/sprava'), { view: 'list' })
  assert.deepEqual(systemRoute('#/admin/sprava/novy'), { view: 'new' })
  assert.deepEqual(systemRoute('#/admin/sprava/4'), { view: 'detail', id: 4 })
  for (const hash of ['#/admin/sprava/abc', '#/admin/sprava/0', '#/admin/sprava/4/x', '#/admin/sprava/novy/x']) {
    assert.deepEqual(systemRoute(hash), { view: 'unknown' }, hash)
  }
})

test('generated passwords: 16 easy-to-read characters in groups of four, from the crypto generator', () => {
  const password = generatePassword()
  assert.match(password, /^[a-km-zA-HJ-NP-Z2-9]{4}(-[a-km-zA-HJ-NP-Z2-9]{4}){3}$/)
  assert.notEqual(generatePassword(), password)
  // Bytes above the last full round of the alphabet are skipped (no modulo bias).
  let calls = 0
  const skipped = generatePassword(bytes => (calls++ === 0 ? bytes.fill(255) : bytes.fill(0)))
  assert.equal(skipped, 'aaaa-aaaa-aaaa-aaaa')
  assert.equal(calls, 2)
})

test('new account checks: the same limits as the backend', () => {
  assert.deepEqual(validateNewUser({ name: ' ', email: 'x', role: '', password: 'kratke' }), {
    name: 'Zadaj meno a priezvisko.',
    email: 'Zadaj platnú e-mailovú adresu.',
    role: 'Vyber rolu.',
    password: 'Heslo musí mať aspoň 12 znakov.',
  })
  assert.deepEqual(validateNewUser({ name: 'Eva', email: 'eva@slubomer.sk', role: 'redaktor', password: 'x'.repeat(12) }), {})
  assert.equal(validateNewUser({ name: 'Eva', email: 'eva@slubomer.sk', role: 'redaktor', password: 'x'.repeat(129) }).password, 'Heslo môže mať najviac 128 znakov.')

  const taken = userErrorsFromApi(httpError(409, 'Používateľ s týmto e-mailom už existuje'))
  assert.equal(taken.fields.email, 'Používateľ s týmto e-mailom už existuje')
  assert.equal(userErrorsFromApi(httpError(403, 'Vlastný účet si nemôžeš deaktivovať ani odobrať rolu admina')).message, 'Vlastný účet si nemôžeš deaktivovať ani odobrať rolu admina')
})

// --- list -----------------------------------------------------------------------------

test('the list links to a new account and to each account', async () => {
  const { user } = openAs(me, '#/admin/sprava')
  const table = await screen.findByRole('table', { name: 'Účty redakcie' })
  assert.equal(screen.getByRole('link', { name: 'Pridať používateľa' }).getAttribute('href'), '#/admin/sprava/novy')
  assert.ok(within(table).getByText('Deaktivovaný'))

  await user.click(within(table).getByRole('link', { name: 'Jana' }))
  await hashIs('#/admin/sprava/2')
  await screen.findByRole('heading', { level: 1, name: 'Jana' })
})

test('Správa systému stays the admin\'s: other accounts get "no access" for every page of it', async () => {
  const { adminBackend } = openAs(redaktor(), '#/admin/sprava/novy')
  await screen.findByText('Sem nemáš prístup')
  assert.deepEqual(adminBackend.calls, [])
})

// --- new account ----------------------------------------------------------------------

test('a new account: checks before sending, a taken e-mail at its field, then the new account with a message', async () => {
  const { user, adminBackend } = openAs(me, '#/admin/sprava/novy')
  await screen.findByRole('heading', { level: 1, name: 'Nový používateľ' })

  await user.click(screen.getByRole('button', { name: 'Vytvoriť účet' }))
  assert.ok(screen.getByText('Zadaj meno a priezvisko.'))
  assert.ok(screen.getByText('Vyber rolu.'))
  assert.ok(screen.getByText('Zadaj heslo alebo ho vygeneruj.'))
  assertFocused(field('Meno a priezvisko'), 'The first field with an error')
  assert.equal(adminBackend.calls.length, 0)

  await user.type(field('Meno a priezvisko'), 'Eva Nová')
  await user.type(field(/^E-mail/), 'JANA@slubomer.sk ')
  await user.selectOptions(screen.getByRole('combobox', { name: /^Rola/ }), 'redaktor')
  assert.ok(screen.getByText('Pridáva, upravuje a schvaľuje sľuby, dokumenty a slovník.'), 'What the role may do')
  await user.type(passwordField('Heslo'), 'dlhe-heslo-pre-evu')

  await user.click(screen.getByRole('button', { name: 'Vytvoriť účet' }))
  // The e-mail is sent trimmed and in lower case, so it matches Jana's account.
  await screen.findByText('Používateľ s týmto e-mailom už existuje')
  assert.ok(screen.getByRole('alert').textContent?.includes('Tento e-mail už má iný účet.'))
  assert.equal(field(/^E-mail/).getAttribute('aria-invalid'), 'true')

  await user.clear(field(/^E-mail/))
  await user.type(field(/^E-mail/), 'eva@slubomer.sk')
  await user.click(screen.getByRole('button', { name: 'Vytvoriť účet' }))
  await hashIs('#/admin/sprava/4')
  await screen.findByRole('heading', { level: 1, name: 'Eva Nová' })
  assert.ok(screen.getByText(/^Účet Eva Nová je vytvorený\. Odovzdaj heslo osobne/))
  assert.equal(adminBackend.passwords.get(4), 'dlhe-heslo-pre-evu')
  assert.deepEqual(adminBackend.calls.filter(call => call.startsWith('create')), ['create user jana@slubomer.sk', 'create user eva@slubomer.sk'])
})

test('a generated password is shown and can be copied', async () => {
  const { user } = openAs(me, '#/admin/sprava/novy')
  await screen.findByRole('heading', { level: 1, name: 'Nový používateľ' })
  const input = passwordField('Heslo')
  assert.equal(input.type, 'password')
  assert.equal((screen.getByRole('button', { name: 'Kopírovať heslo' }) as HTMLButtonElement).disabled, true)

  await user.click(screen.getByRole('button', { name: 'Vygenerovať heslo' }))
  assert.match(input.value, /^[\w]{4}(-[\w]{4}){3}$/)
  assert.equal(input.type, 'text', 'Shown, so it can be handed over')
  assert.ok(screen.getByText('Heslo je vygenerované a zobrazené.'))

  await user.click(screen.getByRole('button', { name: 'Kopírovať heslo' }))
  await screen.findByText('Heslo je skopírované.')
  assert.equal(await navigator.clipboard.readText(), input.value)
})

test('a new admin account says 2FA comes first', async () => {
  const { user } = openAs(me, '#/admin/sprava/novy')
  await user.type(await screen.findByRole('textbox', { name: 'Meno a priezvisko' }), 'Ivan')
  await user.type(field(/^E-mail/), 'ivan@slubomer.sk')
  await user.selectOptions(screen.getByRole('combobox', { name: /^Rola/ }), 'admin')
  await user.click(screen.getByRole('button', { name: 'Vygenerovať heslo' }))
  await user.click(screen.getByRole('button', { name: 'Vytvoriť účet' }))
  await screen.findByRole('heading', { level: 1, name: 'Ivan' })
  assert.ok(screen.getByText(/až po zapnutí 2FA pri prvom prihlásení/))
  assert.ok(screen.getByText(/Administrátor bez 2FA sa k redakčným dátam nedostane/))
})

// --- one account ----------------------------------------------------------------------

test('a name change is saved without a dialog; a role change asks first', async () => {
  const { user, adminBackend } = openAs(me, '#/admin/sprava/2')
  await screen.findByRole('heading', { level: 1, name: 'Jana' })
  const data = card('Údaje a rola')
  assert.ok(within(data).getByText('jana@slubomer.sk'))
  assert.ok(within(data).getByText('E-mail slúži na prihlásenie a nedá sa zmeniť.'))

  await user.click(within(data).getByRole('button', { name: 'Uložiť zmeny' }))
  assert.ok(within(data).getByText('Žiadne zmeny na uloženie.'))

  await user.clear(within(data).getByRole('textbox', { name: 'Meno a priezvisko' }))
  await user.click(within(data).getByRole('button', { name: 'Uložiť zmeny' }))
  assert.ok(within(data).getByText('Zadaj meno a priezvisko.'))
  await user.type(within(data).getByRole('textbox', { name: 'Meno a priezvisko' }), 'Jana Kováčová')
  await user.click(within(data).getByRole('button', { name: 'Uložiť zmeny' }))
  await screen.findByText('Meno je zmenené.')
  await screen.findByRole('heading', { level: 1, name: 'Jana Kováčová' })

  await user.selectOptions(within(data).getByRole('combobox', { name: /^Rola/ }), 'admin')
  await user.click(within(data).getByRole('button', { name: 'Uložiť zmeny' }))
  const confirm = await dialog('Zmeniť rolu?')
  assert.ok(within(confirm).getByText(/Kým si nezapne 2FA, k redakčným dátam sa nedostane/))
  assertFocused(within(confirm).getByRole('button', { name: 'Zrušiť' }), 'Zrušiť (never the action itself)')
  await user.click(within(confirm).getByRole('button', { name: 'Zmeniť rolu' }))
  await screen.findByText(/^Rola je zmenená na Administrátor/)
  assert.deepEqual(
    adminBackend.calls.filter(call => call.startsWith('update')),
    ['update user 2 name', 'update user 2 role'],
  )
})

test('deactivating and activating an account, each confirmed first', async () => {
  const { user, adminBackend } = openAs(me, '#/admin/sprava/2')
  await screen.findByRole('heading', { level: 1, name: 'Jana' })

  await user.click(screen.getByRole('button', { name: 'Deaktivovať účet' }))
  let confirm = await dialog('Deaktivovať účet?')
  assert.ok(within(confirm).getByText(/hneď odhlási zo všetkých zariadení/))
  await user.click(within(confirm).getByRole('button', { name: 'Zrušiť' }))
  assert.deepEqual(adminBackend.loggedOut, [])

  await user.click(screen.getByRole('button', { name: 'Deaktivovať účet' }))
  confirm = await dialog('Deaktivovať účet?')
  await user.click(within(confirm).getByRole('button', { name: 'Deaktivovať' }))
  await screen.findByText('Účet je deaktivovaný a odhlásený zo všetkých zariadení.')
  assert.deepEqual(adminBackend.loggedOut, [2])
  assert.ok(within(card('Prístup')).getByText('Deaktivovaný – nedá sa s ním prihlásiť'))

  await user.click(await screen.findByRole('button', { name: 'Aktivovať účet' }))
  await user.click(within(await dialog('Aktivovať účet?')).getByRole('button', { name: 'Aktivovať' }))
  await screen.findByText('Účet je znova aktívny.')
  assert.equal(adminBackend.team.find(item => item.id === 2)?.is_active, true)
})

test('a new password: checked, confirmed, logs the person out and is not shown again', async () => {
  const { user, adminBackend } = openAs(me, '#/admin/sprava/3')
  await screen.findByRole('heading', { level: 1, name: 'Peter' })
  const reset = card('Nové heslo')

  await user.type(passwordField('Nové heslo'), 'kratke')
  await user.click(within(reset).getByRole('button', { name: 'Nastaviť nové heslo' }))
  assert.ok(within(reset).getByText('Heslo musí mať aspoň 12 znakov.'))
  assertAbsent(screen.queryByRole('dialog'), 'The dialog')

  await user.clear(passwordField('Nové heslo'))
  await user.type(passwordField('Nové heslo'), 'uplne-nove-heslo')
  await user.click(within(reset).getByRole('button', { name: 'Nastaviť nové heslo' }))
  const confirm = await dialog('Nastaviť nové heslo?')
  assert.ok(within(confirm).getByText(/odblokuje sa/))
  assert.ok(within(confirm).getByText('Účet zostane deaktivovaný.'), 'Peter is deactivated')
  await user.click(within(confirm).getByRole('button', { name: 'Nastaviť heslo' }))
  await screen.findByText(/^Nové heslo je nastavené/)
  assert.equal(adminBackend.passwords.get(3), 'uplne-nove-heslo')
  assert.deepEqual(adminBackend.loggedOut, [3])
  assert.equal(passwordField('Nové heslo').value, '')
})

test('the backend\'s refusal is shown in the dialog', async () => {
  const { user, adminBackend } = openAs(me, '#/admin/sprava/2')
  await screen.findByRole('heading', { level: 1, name: 'Jana' })
  adminBackend.failNext(httpError(403, 'Vlastný účet si nemôžeš deaktivovať ani odobrať rolu admina'))
  await user.click(screen.getByRole('button', { name: 'Deaktivovať účet' }))
  const confirm = await dialog('Deaktivovať účet?')
  await user.click(within(confirm).getByRole('button', { name: 'Deaktivovať' }))
  assert.equal((await within(confirm).findByRole('alert')).textContent, 'Vlastný účet si nemôžeš deaktivovať ani odobrať rolu admina')
})

test('your own account: no role change, no deactivation, the password in Môj účet; the new name shows in the menu', async () => {
  const { user, adminBackend } = openAs(me, '#/admin/sprava/1')
  await screen.findByRole('heading', { level: 1, name: /^Admin\s?\(ty\)$/ })
  const role = screen.getByRole('combobox', { name: /^Rola/ }) as HTMLSelectElement
  assert.equal(role.disabled, true)
  assert.ok(screen.getByText('Vlastnú rolu si zmeniť nemôžeš. Môže ju zmeniť iný administrátor.'))
  assertAbsent(screen.queryByRole('button', { name: 'Deaktivovať účet' }), 'Deaktivovať účet')
  assert.ok(screen.getByText('Vlastný účet si deaktivovať nemôžeš.'))
  assertAbsent(screen.queryByRole('button', { name: 'Nastaviť nové heslo' }), 'The password reset')
  assert.equal(within(card('Nové heslo')).getByRole('link', { name: 'Môj účet' }).getAttribute('href'), '#/admin/ucet')

  await user.clear(screen.getByRole('textbox', { name: 'Meno a priezvisko' }))
  await user.type(screen.getByRole('textbox', { name: 'Meno a priezvisko' }), 'Alžbeta Adminová')
  await user.click(screen.getByRole('button', { name: 'Uložiť zmeny' }))
  await screen.findByText('Meno je zmenené.')
  await waitFor(() => assert.ok(within(screen.getByRole('complementary')).getByText('Alžbeta Adminová')))
  assert.deepEqual(adminBackend.loggedOut, [])
})

test('an address that names no account', async () => {
  openAs(me, '#/admin/sprava/99')
  await screen.findByText('Používateľ sa nenašiel')
  cleanup()
  openAs(me, '#/admin/sprava/abc')
  await screen.findByText('Používateľ sa nenašiel')
})

test('a 401 while saving ends the session like everywhere else', async () => {
  const { user, backend } = openAs(me, '#/admin/sprava/2')
  await screen.findByRole('heading', { level: 1, name: 'Jana' })
  backend.expire()
  await user.click(screen.getByRole('button', { name: 'Deaktivovať účet' }))
  await user.click(within(await dialog('Deaktivovať účet?')).getByRole('button', { name: 'Deaktivovať' }))
  await screen.findByText('Platnosť prihlásenia vypršala. Prihlás sa znova.')
  await hashIs('#/admin/prihlasenie?spat=system')
})
