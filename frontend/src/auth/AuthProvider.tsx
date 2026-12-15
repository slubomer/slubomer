import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isSessionExpired, type AuthApi, type AuthUser, type LoginInput } from '../api/auth'
import { isAbortError, isApiError } from '../api/errors'

/**
 * Who is logged in to the admin area. The session itself is the backend's httpOnly cookie;
 * here we keep only the user from `/auth/me` in memory – never in localStorage – so a reload
 * asks the backend again and an expired cookie simply means "not logged in".
 */
export type AuthState =
  | { status: 'loading' }
  /** `/auth/me` failed for another reason than 401 (backend down, network). */
  | { status: 'error'; message: string }
  /** `notice` explains why the login page is shown. */
  | { status: 'anonymous'; notice?: 'expired' | 'logged-out' }
  | { status: 'authenticated'; user: AuthUser }

export type AuthContextValue = {
  state: AuthState
  api: AuthApi
  /** Throws the ApiError for the form (wrong password, 2FA code needed, too many attempts…). */
  login: (input: LoginInput) => Promise<AuthUser>
  /** Throws when the backend could not be reached (the cookie would stay valid). */
  logout: () => Promise<void>
  /** New data of the logged-in user, e.g. after turning on 2FA or changing the password. */
  updateUser: (user: AuthUser) => void
  /**
   * For errors of requests where a 401 can also mean something else (e.g. a wrong current
   * password): only the backend's "Prihlás sa" ends the session here too. Returns true if handled.
   */
  handleSessionError: (error: unknown) => boolean
  /** The backend no longer accepts the session: show the login page with "your login expired". */
  expireSession: () => void
  /** Asks `/auth/me` again after an error. */
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** The logged-in user; only for components rendered behind the login guard. */
export function useCurrentUser(): AuthUser {
  const { state } = useAuth()
  if (state.status !== 'authenticated') throw new Error('useCurrentUser needs a logged-in user')
  return state.user
}

export function AuthProvider({ api, children }: { api: AuthApi; children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  // Is there a valid session cookie? (on load, after a reload, after "Skúsiť znova")
  useEffect(() => {
    const controller = new AbortController()
    api.me({ signal: controller.signal }).then(
      user => setState({ status: 'authenticated', user }),
      (error: unknown) => {
        if (isAbortError(error)) return
        if (isApiError(error) && error.isUnauthorized) setState({ status: 'anonymous' })
        else setState({ status: 'error', message: isApiError(error) ? error.message : 'Prihlásenie sa nepodarilo overiť.' })
      },
    )
    return () => controller.abort()
  }, [api, attempt])

  // Back in the tab after a while: the 12-hour session may have ended (or been ended by a password change elsewhere).
  const authenticated = state.status === 'authenticated'
  useEffect(() => {
    if (!authenticated) return
    const recheck = () => {
      if (document.visibilityState !== 'visible') return
      api.me().then(
        user => setState(current => (current.status === 'authenticated' ? { status: 'authenticated', user } : current)),
        (error: unknown) => {
          if (isApiError(error) && error.isUnauthorized) setState({ status: 'anonymous', notice: 'expired' })
          // Other errors (offline for a moment) keep the user; the next request will tell.
        },
      )
    }
    document.addEventListener('visibilitychange', recheck)
    return () => document.removeEventListener('visibilitychange', recheck)
  }, [api, authenticated])

  const login = useCallback(
    async (input: LoginInput) => {
      const user = await api.login(input)
      setState({ status: 'authenticated', user })
      return user
    },
    [api],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch (error) {
      // Already logged out on the server (expired session) – that is what we wanted.
      if (!(isApiError(error) && error.isUnauthorized)) throw error
    }
    setState({ status: 'anonymous', notice: 'logged-out' })
  }, [api])

  const updateUser = useCallback((user: AuthUser) => setState({ status: 'authenticated', user }), [])

  const expireSession = useCallback(() => setState({ status: 'anonymous', notice: 'expired' }), [])

  const handleSessionError = useCallback(
    (error: unknown) => {
      if (!isSessionExpired(error)) return false
      expireSession()
      return true
    },
    [expireSession],
  )

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt(value => value + 1)
  }, [])

  const value = useMemo(
    () => ({ state, api, login, logout, updateUser, handleSessionError, expireSession, retry }),
    [state, api, login, logout, updateUser, handleSessionError, expireSession, retry],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
