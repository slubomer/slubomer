import { useEffect } from 'react'
import type { AdminApi } from '../../api/admin'
import { useAuth } from '../../auth/AuthProvider'
import { useApiResource, type ApiResource } from '../../hooks/useApiResource'
import { useAdminApi } from './adminApiContext'

/**
 * Loads data of an admin screen with the session cookie (like `useApiResource`, which it wraps):
 *
 *   const users = useAdminResource((api, signal) => api.listUsers({ signal }))
 *
 * - any 401 ends the login here too, whatever its text: reading data has no other reason for
 *   a 401 than a missing or expired session. The admin area then sends the user to the login
 *   page and back to this screen afterwards.
 * - 403 and other errors stay in `error`; show them with `<AdminRequestError>`.
 * `keepPreviousData` keeps the last result visible while new filters load (see useApiResource).
 */
export function useAdminResource<T>(
  load: (api: AdminApi, signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[] = [],
  options: { keepPreviousData?: boolean } = {},
): ApiResource<T> {
  const api = useAdminApi()
  const { expireSession } = useAuth()
  const resource = useApiResource(signal => load(api, signal), [api, ...deps], options)
  const error = resource.status === 'error' ? resource.error : undefined

  useEffect(() => {
    if (error?.isUnauthorized) expireSession()
  }, [error, expireSession])

  return resource
}
