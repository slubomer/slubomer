
import { useLocationHash } from '../../../hooks/useLocationHash'
import { PromiseDetailPage } from './PromiseDetailPage'
import { PromiseFormPage } from './PromiseFormPage'
import { PromiseImportPage } from './PromiseImportPage'
import { PromiseListPage } from './PromiseListPage'
import { PromiseNotFound } from './PromiseNotFound'
import { adminPromisesRoute } from './promiseRoutes'

/** Routes inside the editorial promise management section. */
export function PromisesSection() {
  const route = adminPromisesRoute(useLocationHash())
  switch (route.view) {
    case 'list':
      return <PromiseListPage />
    case 'new':
      return <PromiseFormPage />
    case 'import':
      return <PromiseImportPage />
    case 'detail':
      return <PromiseDetailPage key={route.id} id={route.id} />
    case 'edit':
      return <PromiseFormPage key={route.id} id={route.id} />
    case 'unknown':
      return <PromiseNotFound />
  }
}
