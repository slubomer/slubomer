import type { ReactNode } from 'react'
import { LoadingState } from '../../../components/ui/LoadingState'
import type { ApiResource } from '../../../hooks/useApiResource'
import { AdminRequestError } from './AdminRequestError'

type AdminResourceProps<T> = {
  /** From `useAdminResource`. */
  resource: ApiResource<T>
  /** e.g. "Načítavam účty…" */
  loadingTitle?: string
  /** e.g. "Účty sa nepodarilo načítať" */
  errorTitle?: string
  /** Shown instead of the error when the backend answers 404. */
  notFound?: ReactNode
  /** The loaded data; also shown while reloading if the resource keeps previous data. */
  children: (data: T) => ReactNode
}

/**
 * The three states of an admin screen's data in one place: loading, error (401 / 403 /
 * retry, see `AdminRequestError`) and the data itself.
 *
 *   <AdminResource resource={users} loadingTitle="Načítavam účty…">{list => <TeamTable users={list} />}</AdminResource>
 */
export function AdminResource<T>({ resource, loadingTitle, errorTitle, notFound, children }: AdminResourceProps<T>) {
  if (resource.status === 'error') return <AdminRequestError error={resource.error} onRetry={resource.reload} title={errorTitle} notFound={notFound} />
  if (resource.status === 'success' || resource.data !== undefined) return <>{children(resource.data as T)}</>
  return <LoadingState title={loadingTitle} />
}
