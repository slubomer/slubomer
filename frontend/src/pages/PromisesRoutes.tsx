import { useLocationHash } from '../hooks/useLocationHash'
import { promisesRoute } from '../nav'
import { PromiseDetailPage } from './PromiseDetailPage'
import { PromiseFeedbackPage } from './PromiseFeedbackPage'
import { PromisesPage } from './PromisesPage'

/** The "Sľuby" tab: #/sluby (list), #/sluby/<slug> (detail), #/sluby/<slug>/namietka (feedback). */
export function PromisesRoutes() {
  const route = promisesRoute(useLocationHash())
  if (route.view === 'detail') return <PromiseDetailPage key={route.slug} slug={route.slug} />
  if (route.view === 'feedback') return <PromiseFeedbackPage key={route.slug} slug={route.slug} />
  return <PromisesPage />
}
