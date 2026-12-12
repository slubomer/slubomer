import './dom.ts'
import assert from 'node:assert/strict'
import { useState } from 'react'
import { afterEach, beforeEach, test } from 'node:test'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { authDetails, type AuthApi, type AuthUser } from '../src/api/auth.ts'
import { ApiError, errorMessages, httpErrorMessage } from '../src/api/errors.ts'
import { adminHref, adminReturnTo, adminView, isAdminHash } from '../src/nav.ts'
import { AdminApp } from '../src/pages/admin/AdminApp.tsx'
import { adminRedirect, canAccess } from '../src/pages/admin/adminAccess.ts'
import { validateCredentials, validatePasswordChange, validateTotpCode } from '../src/pages/admin/authValidation.ts'
import { TotpCodeInput } from '../src/pages/admin/components/TotpCodeInput.tsx'
import { formatSecret } from '../src/pages/admin/components/TotpQrCode.tsx'
import { assertAbsent, assertFocused } from './assert-dom.ts'

const SECRET = 'JBSWY3DPEHPK3PXP'
const GOOD_CODE = '123456'

type Account = AuthUser & { password: string }

const politolog = (extra: Partial<Account> = {}): Account => ({
  id: 2,
  email: 'jana@slubomer.sk',
  name: 'Jana',
  role: 'overovatel',
  is_active: true,
  totp_enabled: false,
  last_login_at: '2026-12-10T08:30:00Z',
  password: 'dlhe-tajne-heslo',
  ...extra,
})

const admin = (extra: Partial<Account> = {}): Account => politolog({ id: 1, email: 'admin@slubomer.sk', name: 'Admin', role: 'admin', ...extra })
const redaktor = (extra: Partial<Account> = {}): Account => politolog({ id: 3, email: 'peter@slubomer.sk', name: 'Peter', role: 'redaktor', ...extra })

const httpError = (status: number, detail: string) => new ApiError(httpErrorMessage(status, detail), { kind: 'http', status, detail })

/** In-memory stand-in for backend/app/api/routes/auth.py, with its Slovak error texts. */
function fakeBackend(account: Account, { loggedIn = false } = {}) {
  let session = loggedIn
  let pendingSecret: string | null = null
  const calls: string[] = []
  const user = (): AuthUser => ({
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    is_active: account.is_active,
    totp_enabled: account.totp_enabled,
    last_login_at: account.last_login_at,
  })
  const requireSession = () => {
    if (!session) throw httpError(401, authDetails.loginRequired)
  }

  const api: AuthApi = {
    login: async ({ email, password, totpCode }) => {
      calls.push('login')
      if (email !== account.email || password !== account.password) throw httpError(401, 'Nesprávny e-mail alebo heslo')
      if (account.totp_enabled) {
        if (!totpCode) throw httpError(401, authDetails.totpRequired)
        if (totpCode !== GOOD_CODE) throw httpError(401, authDetails.invalidTotp)
      }
      session = true
      return user()
    },
    logout: async () => {
      calls.push('logout')
      session = false
    },
    me: async () => {
      calls.push('me')
      requireSession()
      return user()
    },
    startTotpSetup: async () => {
      calls.push('2fa/setup')
      requireSession()
      pendingSecret = SECRET
      return { secret: SECRET, otpauth_uri: `otpauth://totp/Slubomer:${account.email}?secret=${SECRET}&issuer=Slubomer` }
    },
    confirmTotp: async code => {
      calls.push('2fa/confirm')
      requireSession()
      if (!pendingSecret) throw httpError(400, 'Najprv spusti nastavenie 2FA')
      if (code !== GOOD_CODE) throw httpError(400, authDetails.invalidTotp)
      account.totp_enabled = true
    },
    changePassword: async (current, next) => {
      calls.push('password')
      requireSession()
      if (current !== account.password) throw httpError(401, 'Súčasné heslo nie je správne')
      account.password = next
      return user()
    },
  }
  return { api, calls, account, expire: () => (session = false) }
}

function openAt(hash: string) {
  window.history.replaceState(null, '', `/${hash}`)
}

const hashIs = (expected: string) => waitFor(() => assert.equal(window.location.hash, expected))
const digitBox = (n: number) => screen.getByRole<HTMLInputElement>('textbox', { name: `Číslica ${n} zo 6` })

beforeEach(() => openAt(''))
afterEach(cleanup)

// --- routing and rules ------------------------------------------------------------

test('admin routes, return path and the redirect rules', () => {
  assert.equal(isAdminHash('#/admin'), true)
  assert.equal(isAdminHash('#/admin/ucet'), true)
  assert.equal(isAdminHash('#/administrativa'), false)
  assert.equal(isAdminHash('#/sluby'), false)
  assert.equal(adminView('#/admin/prihlasenie?spat=account'), 'login')
  assert.equal(adminView('#/admin/neznama'), 'home')
  assert.equal(adminHref('login', 'account'), '#/admin/prihlasenie?spat=account')
  assert.equal(adminHref('login', 'login'), '#/admin/prihlasenie')
  assert.equal(adminReturnTo('#/admin/prihlasenie?spat=totp'), 'totp')
  // Only known admin views – nothing else can be smuggled in.
  assert.equal(adminReturnTo('#/admin/prihlasenie?spat=toString'), null)
  assert.equal(adminReturnTo('#/admin/prihlasenie?spat=https://evil.example'), null)

  const user = politolog()
  assert.equal(adminRedirect('account', { status: 'anonymous' }, '#/admin/ucet'), '#/admin/prihlasenie?spat=account')
  assert.equal(adminRedirect('login', { status: 'anonymous' }, '#/admin/prihlasenie'), null)
  assert.equal(adminRedirect('login', { status: 'authenticated', user }, '#/admin/prihlasenie?spat=account'), '#/admin/ucet')
  assert.equal(adminRedirect('home', { status: 'authenticated', user }, '#/admin'), null)
  assert.equal(adminRedirect('home', { status: 'authenticated', user: admin() }, '#/admin'), '#/admin/2fa')
  assert.equal(adminRedirect('home', { status: 'authenticated', user: admin({ totp_enabled: true }) }, '#/admin'), null)
  assert.equal(adminRedirect('home', { status: 'loading' }, '#/admin'), null)

  // Roles as in backend deps.py: listed roles, admin always.
  assert.equal(canAccess(user, ['overovatel']), true)
  assert.equal(canAccess(user, []), false)
  assert.equal(canAccess(admin(), []), true)
  assert.equal(canAccess(user, 'all'), true)
})

test('form validation messages', () => {
  assert.deepEqual(validateCredentials('', ''), { email: 'Zadaj e-mail.', password: 'Zadaj heslo.' })
  assert.deepEqual(validateCredentials('jana@', 'x'), { email: 'Zadaj platnú e-mailovú adresu.' })
  assert.deepEqual(validateCredentials(' jana@slubomer.sk ', 'x'), {})
  assert.equal(validateTotpCode(''), 'Zadaj kód z aplikácie.')
  assert.equal(validateTotpCode('12345'), 'Kód má 6 číslic.')
  assert.equal(validateTotpCode('123 456'), undefined)
  assert.deepEqual(validatePasswordChange({ current: '', next: 'kratke', repeat: '' }), {
    current: 'Zadaj súčasné heslo.',
    next: 'Nové heslo musí mať aspoň 12 znakov.',
  })
  assert.deepEqual(validatePasswordChange({ current: 'dlhe-tajne-heslo', next: 'dlhe-tajne-heslo', repeat: 'dlhe-tajne-heslo' }), {
    next: 'Nové heslo sa musí líšiť od súčasného.',
  })
  assert.deepEqual(validatePasswordChange({ current: 'a', next: 'nove-dlhe-heslo', repeat: 'ine' }), { repeat: 'Heslá sa nezhodujú.' })
  assert.equal(formatSecret(SECRET), 'JBSW Y3DP EHPK 3PXP')
})

// --- login --------------------------------------------------------------------------

test('login with e-mail and password; a reload keeps the session; nothing is stored in the browser', async () => {
  const backend = fakeBackend(politolog())
  openAt('#/admin')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()

  // No session cookie → the login page, remembering where we wanted to go.
  await screen.findByRole('heading', { level: 1, name: 'Vitaj späť!' })
  await hashIs('#/admin/prihlasenie?spat=home')
  // No password reset in the backend: the link only explains whom to ask.
  await user.click(screen.getByRole('button', { name: 'Zabudnuté heslo?' }))
  assert.ok(screen.getByText(/Požiadaj administrátora, aby ti nastavil nové/))
  assert.equal(screen.getByRole('button', { name: 'Zabudnuté heslo?' }).getAttribute('aria-expanded'), 'true')

  await user.click(screen.getByRole('button', { name: 'Prihlásiť sa' }))
  assert.ok(screen.getByText('Zadaj e-mail.'))
  assertFocused(screen.getByLabelText('E-mail'), 'The e-mail field')

  await user.type(screen.getByLabelText('E-mail'), 'jana@slubomer.sk')
  await user.type(screen.getByLabelText('Heslo'), 'zle-heslo')
  // The eye button shows and hides the password.
  assert.equal(screen.getByLabelText('Heslo').getAttribute('type'), 'password')
  await user.click(screen.getByRole('button', { name: 'Zobraziť heslo' }))
  assert.equal(screen.getByLabelText('Heslo').getAttribute('type'), 'text')
  await user.click(screen.getByRole('button', { name: 'Skryť heslo' }))
  assert.equal(screen.getByLabelText('Heslo').getAttribute('type'), 'password')
  await user.click(screen.getByRole('button', { name: 'Prihlásiť sa' }))
  assert.equal((await screen.findByRole('alert')).textContent, 'Nesprávny e-mail alebo heslo')

  await user.clear(screen.getByLabelText('Heslo'))
  await user.type(screen.getByLabelText('Heslo'), 'dlhe-tajne-heslo')
  await user.click(screen.getByRole('button', { name: 'Prihlásiť sa' }))
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })
  await hashIs('#/admin')
  assert.ok(screen.getByText('Politológ', { selector: 'strong' }))

  // Reload: the app asks /auth/me and the (cookie) session is still there.
  cleanup()
  render(<AdminApp api={backend.api} />)
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })
  assertAbsent(screen.queryByRole('heading', { name: 'Vitaj späť!' }), 'The login page after a reload')

  assert.equal(window.localStorage.length, 0)
  assert.equal(window.sessionStorage.length, 0)
})

test('2FA login: code step, wrong code, then back to the page we came for', async () => {
  const backend = fakeBackend(politolog({ totp_enabled: true }))
  openAt('#/admin/ucet')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()

  await screen.findByRole('heading', { level: 1, name: 'Vitaj späť!' })
  await user.type(screen.getByLabelText('E-mail'), 'jana@slubomer.sk')
  await user.type(screen.getByLabelText('Heslo'), 'dlhe-tajne-heslo')
  await user.click(screen.getByRole('button', { name: 'Prihlásiť sa' }))

  await screen.findByRole('heading', { level: 1, name: 'Dvojfázové overenie' })
  assert.ok(screen.getByRole('group', { name: 'Kód z aplikácie' }))
  assertFocused(digitBox(1), 'The first code box')

  // No submit button in this step: a half-typed code is not sent, the 6th digit sends it.
  assertAbsent(screen.queryByRole('button', { name: /Overiť|Prihlásiť sa/ }), 'A submit button in the 2FA step')
  await user.keyboard('123')
  assertFocused(digitBox(4), 'The next empty box')
  assert.deepEqual(backend.calls, ['me', 'login'])
  await user.keyboard('000')
  await screen.findByText(/Nesprávny kód/)
  assert.equal(digitBox(1).getAttribute('aria-invalid'), 'true')
  assert.equal(digitBox(1).value, '', 'A wrong code is cleared')
  assertFocused(digitBox(1), 'The first code box after a wrong code')

  await user.keyboard('123456')
  await screen.findByRole('heading', { level: 1, name: 'Môj účet' })
  await hashIs('#/admin/ucet')
  assert.ok(screen.getByText('Zapnuté.'))
})

test('the 6-box code input: typing, Backspace, arrows, letters and a partial paste', async () => {
  const completed: string[] = []
  function Harness() {
    const [value, setValue] = useState('')
    return <TotpCodeInput value={value} onChange={setValue} onComplete={code => completed.push(code)} />
  }
  render(<Harness />)
  const user = userEvent.setup()
  const values = () => [1, 2, 3, 4, 5, 6].map(n => digitBox(n).value).join('')

  await user.click(digitBox(1))
  await user.keyboard('12a')
  assert.equal(values(), '12', 'Letters are ignored')
  assertFocused(digitBox(3), 'The box after the last digit')

  await user.keyboard('{Backspace}')
  assert.equal(values(), '1', 'Backspace in an empty box clears the previous one')
  assertFocused(digitBox(2), 'The cleared box')

  await user.keyboard('{ArrowLeft}9')
  assert.equal(values(), '9', 'Typing over a filled box replaces its digit')

  // A shorter paste goes in from the current box on.
  await user.click(digitBox(2))
  await user.paste('34-5')
  assert.equal(values(), '9345')
  assert.deepEqual(completed, [])

  await user.keyboard('67')
  assert.deepEqual(completed, ['934567'], 'The 6th digit completes the code once')
})

// --- 2FA setup ---------------------------------------------------------------------

test('an admin without 2FA has to set it up (QR code) before anything else', async () => {
  const backend = fakeBackend(admin(), { loggedIn: true })
  openAt('#/admin/ucet')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()

  await screen.findByRole('heading', { level: 1, name: 'Dvojfázové overenie' })
  await hashIs('#/admin/2fa')
  assert.ok(screen.getByText(/Ako administrátor musíš mať dvojfázové overenie zapnuté/))
  // The rest of the admin area is closed: no navigation, only logout.
  assertAbsent(screen.queryByRole('navigation', { name: 'Navigácia redakcie' }), 'The admin navigation')
  assert.ok(screen.getByRole('button', { name: 'Odhlásiť sa' }))

  await user.click(screen.getByRole('button', { name: 'Zobraziť QR kód' }))
  assert.ok(await screen.findByTitle('QR kód pre overovaciu aplikáciu'))
  assert.ok(screen.getByText('JBSW Y3DP EHPK 3PXP'))
  assertFocused(digitBox(1), 'The first code box')
  assertAbsent(screen.queryByRole('button', { name: 'Zapnúť 2FA' }), 'A submit button (the 6th digit sends the code)')

  await user.keyboard('111111')
  await screen.findByText(/Nesprávny kód/)

  // Pasting the whole code fills all boxes and sends it.
  await user.paste(GOOD_CODE)
  assertFocused(await screen.findByRole('heading', { level: 1, name: 'Dvojfázové overenie je zapnuté' }), 'The success heading')
  assert.equal(backend.account.totp_enabled, true)

  await user.click(screen.getByRole('link', { name: 'Pokračovať do redakcie' }))
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Admin' })
  assert.ok(screen.getByRole('navigation', { name: 'Navigácia redakcie' }))
  assert.deepEqual(backend.calls, ['me', '2fa/setup', '2fa/confirm', '2fa/confirm'])
})

test('each account type sees its own work: political scientist, editor and admin', async () => {
  const jana = fakeBackend(politolog({ totp_enabled: true }), { loggedIn: true })
  openAt('#/admin')
  render(<AdminApp api={jana.api} />)
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })
  assert.ok(screen.getAllByText('Politológ').length > 0, 'The role label')
  for (const area of ['Komentáre k sľubom', 'Slovník pojmov', 'Auditná stopa']) assert.ok(screen.getByText(area), area)
  for (const area of ['Sľuby a dôkazy', 'Dokumenty', 'Používatelia']) assertAbsent(screen.queryByText(area), `${area} for the political scientist`)
  assertAbsent(screen.queryByText('Zapni si dvojfázové overenie'), 'The 2FA tip when 2FA is on')

  cleanup()
  const peter = fakeBackend(redaktor({ totp_enabled: true }), { loggedIn: true })
  render(<AdminApp api={peter.api} />)
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Peter' })
  assert.ok(screen.getAllByText('Redaktor').length > 0, 'The role label')
  for (const area of ['Sľuby a dôkazy', 'Dokumenty', 'Slovník pojmov', 'Auditná stopa']) assert.ok(screen.getByText(area), area)
  for (const area of ['Komentáre k sľubom', 'Používatelia']) assertAbsent(screen.queryByText(area), `${area} for the editor`)

  cleanup()
  const boss = fakeBackend(admin({ totp_enabled: true }), { loggedIn: true })
  render(<AdminApp api={boss.api} />)
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Admin' })
  for (const area of ['Sľuby a dôkazy', 'Dokumenty', 'Komentáre k sľubom', 'Slovník pojmov', 'Auditná stopa', 'Používatelia']) assert.ok(screen.getByText(area), area)
})

test('an editor logs in without 2FA and is not forced to set it up', async () => {
  const backend = fakeBackend(redaktor())
  openAt('#/admin/prihlasenie')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()

  await screen.findByRole('heading', { level: 1, name: 'Vitaj späť!' })
  await user.type(screen.getByLabelText('E-mail'), 'peter@slubomer.sk')
  await user.type(screen.getByLabelText('Heslo'), 'dlhe-tajne-heslo')
  await user.click(screen.getByRole('button', { name: 'Prihlásiť sa' }))

  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Peter' })
  await hashIs('#/admin')
  // 2FA is recommended, not required (only admins must have it).
  assert.ok(screen.getByRole('link', { name: /Zapni si dvojfázové overenie/ }))
  assert.ok(screen.getByRole('navigation', { name: 'Navigácia redakcie' }))
})

// --- account ------------------------------------------------------------------------

test('password change: checks, wrong current password, success', async () => {
  const backend = fakeBackend(politolog(), { loggedIn: true })
  openAt('#/admin/ucet')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Môj účet' })
  assert.ok(screen.getByText('jana@slubomer.sk'))
  assert.ok(screen.getByRole('link', { name: 'Zapnúť 2FA' }))

  await user.type(screen.getByLabelText('Súčasné heslo'), 'zle-heslo')
  await user.type(screen.getByLabelText('Nové heslo'), 'kratke')
  await user.click(screen.getByRole('button', { name: 'Zmeniť heslo' }))
  assert.ok(screen.getByText('Nové heslo musí mať aspoň 12 znakov.'))
  assertFocused(screen.getByLabelText('Nové heslo'), 'The new password field')

  await user.clear(screen.getByLabelText('Nové heslo'))
  await user.type(screen.getByLabelText('Nové heslo'), 'uplne-nove-heslo')
  await user.type(screen.getByLabelText('Nové heslo znova'), 'uplne-nove-heslo')
  await user.click(screen.getByRole('button', { name: 'Zmeniť heslo' }))
  // 401 for a wrong current password is not an expired session: we stay on the page.
  await screen.findByText('Súčasné heslo nie je správne')
  assertFocused(screen.getByLabelText('Súčasné heslo'), 'The current password field')
  assert.ok(screen.getByRole('heading', { level: 1, name: 'Môj účet' }))

  await user.clear(screen.getByLabelText('Súčasné heslo'))
  await user.type(screen.getByLabelText('Súčasné heslo'), 'dlhe-tajne-heslo')
  await user.click(screen.getByRole('button', { name: 'Zmeniť heslo' }))
  await screen.findByText(/Heslo je zmenené/)
  assert.equal(backend.account.password, 'uplne-nove-heslo')
  assert.equal((screen.getByLabelText('Súčasné heslo') as HTMLInputElement).value, '')
})

// --- session end -------------------------------------------------------------------

test('an expired session sends the user to the login page with an explanation', async () => {
  const backend = fakeBackend(politolog(), { loggedIn: true })
  openAt('#/admin/ucet')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Môj účet' })

  backend.expire()
  await user.type(screen.getByLabelText('Súčasné heslo'), 'dlhe-tajne-heslo')
  await user.type(screen.getByLabelText('Nové heslo'), 'uplne-nove-heslo')
  await user.type(screen.getByLabelText('Nové heslo znova'), 'uplne-nove-heslo')
  await user.click(screen.getByRole('button', { name: 'Zmeniť heslo' }))

  await screen.findByText('Platnosť prihlásenia vypršala. Prihlás sa znova.')
  await hashIs('#/admin/prihlasenie?spat=account')
})

test('coming back to the tab re-checks the session', async () => {
  const backend = fakeBackend(politolog(), { loggedIn: true })
  openAt('#/admin')
  render(<AdminApp api={backend.api} />)
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })

  backend.expire()
  await act(async () => {
    // jsdom's Event (Node has its own global Event that jsdom rejects).
    fireEvent(document, new window.Event('visibilitychange'))
  })
  await screen.findByText('Platnosť prihlásenia vypršala. Prihlás sa znova.')
})

test('logout ends the session', async () => {
  const backend = fakeBackend(politolog(), { loggedIn: true })
  openAt('#/admin')
  render(<AdminApp api={backend.api} />)
  const user = userEvent.setup()
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })

  await user.click(screen.getByRole('button', { name: 'Odhlásiť sa' }))
  await screen.findByText('Odhlásenie prebehlo úspešne.')
  assert.ok(screen.getByRole('heading', { level: 1, name: 'Vitaj späť!' }))
  assert.equal(backend.calls.at(-1), 'logout')
})

test('when the session cannot be checked, the user can try again', async () => {
  const backend = fakeBackend(politolog(), { loggedIn: true })
  let failures = 1
  const api: AuthApi = {
    ...backend.api,
    me: async options => {
      if (failures-- > 0) throw new ApiError(errorMessages.network, { kind: 'network' })
      return backend.api.me(options)
    },
  }
  openAt('#/admin')
  render(<AdminApp api={api} />)
  const user = userEvent.setup()

  await screen.findByText('Prihlásenie sa nepodarilo overiť')
  await user.click(screen.getByRole('button', { name: 'Skúsiť znova' }))
  await screen.findByRole('heading', { level: 1, name: 'Vitaj, Jana' })
})
