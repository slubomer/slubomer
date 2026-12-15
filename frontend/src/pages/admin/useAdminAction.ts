import { useCallback, useRef, useState } from 'react'
import type { AdminApi } from '../../api/admin'
import { errorMessages, isApiError } from '../../api/errors'
import { useAuth } from '../../auth/AuthProvider'
import { useAdminApi } from './adminApiContext'

/**
 * Message for a failed admin action: the backend's own Slovak text for 4xx answers
 * ("Pred schválením doplň: …", "Sľub už je v stave …"), otherwise the client's message.
 */
export function actionErrorMessage(error: unknown): string {
  if (!isApiError(error)) return 'Niečo sa pokazilo. Skús to znova.'
  if (error.kind === 'http' && error.status === 403) return errorMessages.forbidden
  if (error.kind === 'http' && error.status >= 400 && error.status < 500 && error.detailText) return error.detailText
  return error.message
}

export type AdminAction<A extends unknown[], R> = {
  /** Runs the action; resolves to its result, or undefined when it failed (see `error`). */
  run: (...args: A) => Promise<R | undefined>
  busy: boolean
  /** The failure of the last run (null after a success or `reset`). */
  error: unknown
  /** Ready-made text of `error` for the UI. */
  message: string | null
  reset: () => void
}

/**
 * A change made in the admin area (save, approve, reject …): tracks `busy` and the error, and
 * a 401 ends the session like everywhere else in the admin area (login page, then back here).
 * A second run while one is busy is ignored, so a double click sends nothing twice.
 */
export function useAdminAction<A extends unknown[], R>(action: (api: AdminApi, ...args: A) => Promise<R>): AdminAction<A, R> {
  const api = useAdminApi()
  const { expireSession } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const busyRef = useRef(false)
  const actionRef = useRef(action)
  actionRef.current = action

  const run = useCallback(
    async (...args: A) => {
      if (busyRef.current) return undefined
      busyRef.current = true
      setBusy(true)
      setError(null)
      try {
        return await actionRef.current(api, ...args)
      } catch (failure) {
        if (isApiError(failure) && failure.isUnauthorized) expireSession()
        else setError(failure)
        return undefined
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [api, expireSession],
  )

  const reset = useCallback(() => setError(null), [])
  return { run, busy, error, message: error ? actionErrorMessage(error) : null, reset }
}
