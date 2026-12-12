/**
 * Fakes for the admin area tests: accounts of each type and an in-memory stand-in for
 * backend/app/api/routes/auth.py with its Slovak error texts.
 */
import assert from 'node:assert/strict'
import { waitFor } from '@testing-library/react'
import type { AdminApi, TeamMember } from '../src/api/admin.ts'
import { authDetails, type AuthApi, type AuthUser } from '../src/api/auth.ts'
import { ApiError, httpErrorMessage } from '../src/api/errors.ts'

export const SECRET = 'JBSWY3DPEHPK3PXP'
export const GOOD_CODE = '123456'

export type Account = AuthUser & { password: string }

export const politolog = (extra: Partial<Account> = {}): Account => ({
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

export const admin = (extra: Partial<Account> = {}): Account => politolog({ id: 1, email: 'admin@slubomer.sk', name: 'Admin', role: 'admin', ...extra })
export const redaktor = (extra: Partial<Account> = {}): Account => politolog({ id: 3, email: 'peter@slubomer.sk', name: 'Peter', role: 'redaktor', ...extra })

export const httpError = (status: number, detail: string) => new ApiError(httpErrorMessage(status, detail), { kind: 'http', status, detail })

/** In-memory stand-in for the auth API. `calls` lists the requests in order; `expire()` ends the session on the "server". */
export function fakeBackend(account: Account, { loggedIn = false } = {}) {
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
  return { api, calls, account, user, isLoggedIn: () => session, expire: () => (session = false) }
}

export type FakeBackend = ReturnType<typeof fakeBackend>

export function openAt(hash: string) {
  window.history.replaceState(null, '', `/${hash}`)
}

export const hashIs = (expected: string) => waitFor(() => assert.equal(window.location.hash, expected))

/** A team account as `GET /admin/users` returns it. */
export const member = (account: Account): TeamMember => ({
  id: account.id,
  email: account.email,
  name: account.name,
  role: account.role,
  is_active: account.is_active,
  totp_enabled: account.totp_enabled,
  last_login_at: account.last_login_at,
})

/**
 * Stand-in for backend/app/api/routes/admin_users.py on top of `fakeBackend`: the same session
 * and the same role rule (deps.py: admin only, with 2FA). `failNext` makes the next call fail.
 */
export function fakeAdminApi(backend: FakeBackend, team: TeamMember[]) {
  const calls: string[] = []
  const failures: ApiError[] = []
  const api: AdminApi = {
    listUsers: async () => {
      calls.push('users')
      const failure = failures.shift()
      if (failure) throw failure
      if (!backend.isLoggedIn()) throw httpError(401, authDetails.loginRequired)
      if (backend.account.role !== 'admin') throw httpError(403, 'Na túto akciu nemáš oprávnenie')
      if (!backend.account.totp_enabled) throw httpError(403, 'Admin musí mať zapnutú 2FA (POST /api/v1/auth/2fa/setup)')
      return team
    },
  }
  return { api, calls, failNext: (error: ApiError) => failures.push(error) }
}
