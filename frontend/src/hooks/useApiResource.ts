import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, errorMessages, isAbortError, isApiError } from '../api/errors'

export type ApiResource<T> =
  /** `data` is the previous result while reloading with `keepPreviousData`. */
  | { status: 'loading'; data?: T; error?: undefined; reload: () => void }
  | { status: 'success'; data: T; error?: undefined; reload: () => void }
  | { status: 'error'; data?: undefined; error: ApiError; reload: () => void }

/**
 * Loads data from the API for a component: tracks loading / success / error,
 * cancels the request when the component unmounts or `deps` change, and
 * offers `reload()` for the "Skúsiť znova" button.
 *
 *   const stats = useApiResource(signal => api.getOverviewStats({ signal }), [])
 *
 * With `keepPreviousData`, a reload keeps the last result in `data` (status `loading`),
 * so a list does not flash an empty loading panel on every filter change.
 */
export function useApiResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[] = [],
  { keepPreviousData = false }: { keepPreviousData?: boolean } = {},
): ApiResource<T> {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading'; data?: T } | { status: 'success'; data: T } | { status: 'error'; error: ApiError }>({ status: 'loading' })
  // Always call the latest `load` without re-running the effect on every render.
  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => {
    const controller = new AbortController()
    setState(previous => ({ status: 'loading', data: keepPreviousData && 'data' in previous ? previous.data : undefined }))
    loadRef.current(controller.signal).then(
      data => {
        if (!controller.signal.aborted) setState({ status: 'success', data })
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return
        // Unexpected non-API errors (bugs) still get a friendly message.
        const apiError = isApiError(error) ? error : new ApiError(errorMessages.other, { kind: 'http', cause: error })
        setState({ status: 'error', error: apiError })
      },
    )
    return () => controller.abort()
    // `deps` is the caller's dependency list (like useEffect's).
  }, [attempt, ...deps])

  const reload = useCallback(() => setAttempt(n => n + 1), [])
  return { ...state, reload } as ApiResource<T>
}
