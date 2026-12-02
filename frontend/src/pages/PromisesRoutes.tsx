import { useLocationHash } from '../hooks/useLocationHash'
import { promisesRoute } from '../nav'
import { PromiseDetailPage } from './PromiseDetailPage'
import { PromisesPage } from './PromisesPage'

/** The "Sľuby" tab: #/sluby (list) and #/sluby/<slug> (detail). */
export function PromisesRoutes() {
  const route = promisesRoute(useLocationHash())
  if (route.view !== 'list') return <PromiseDetailPage key={route.slug} slug={route.slug} />
  return <PromisesPage />
}
