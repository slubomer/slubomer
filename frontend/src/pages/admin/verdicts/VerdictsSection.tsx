import { useLocationHash } from '../../../hooks/useLocationHash'
import { VerdictDetailPage, VerdictPromiseNotFound } from './VerdictDetailPage'
import { VerdictListPage } from './VerdictListPage'
import { adminVerdictsRoute } from './verdictRoutes'

/** Routes inside Na overenie: the list of current verdicts and the detail of one promise. */
export function VerdictsSection() {
  const route = adminVerdictsRoute(useLocationHash())
  switch (route.view) {
    case 'list':
      return <VerdictListPage />
    case 'detail':
      return <VerdictDetailPage key={route.promiseId} promiseId={route.promiseId} />
    case 'unknown':
      return <VerdictPromiseNotFound />
  }
}
