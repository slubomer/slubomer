import type { ReactNode } from 'react'
import type { ApiError } from '../../../api/errors'
import { ErrorState } from '../../../components/ui/ErrorState'
import { NoAccessState } from './NoAccessState'

/**
 * Error of an admin request (see `useAdminResource`):
 * - 401 – nothing here; `useAdminResource` has ended the session and the login page is on its way,
 * - 403 – this account type may not see the data,
 * - 404 – `notFound` when given (e.g. "Sľub sa nenašiel"),
 * - anything else – the error message, with "Skúsiť znova" when trying again can help.
 */
export function AdminRequestError({ error, onRetry, title, notFound }: { error: ApiError; onRetry: () => void; title?: string; notFound?: ReactNode }) {
  if (error.isUnauthorized) return null
  if (error.isNotFound && notFound) return <>{notFound}</>
  if (error.kind === 'http' && error.status === 403) return <NoAccessState message="Na tieto údaje tvoj účet nemá oprávnenie. Ak ich potrebuješ, ozvi sa administrátorovi." />
  return <ErrorState title={title} message={error.message} onRetry={error.isRetryable ? onRetry : undefined} />
}
