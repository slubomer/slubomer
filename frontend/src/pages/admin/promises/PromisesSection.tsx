import { useLocationHash } from '../../../hooks/useLocationHash'
import { PromiseDetailPage } from './PromiseDetailPage'
import { PromiseFormPage } from './PromiseFormPage'
import { PromiseListPage } from './PromiseListPage'
import { PromiseNotFound } from './PromiseNotFound'
import { adminPromisesRoute } from './promiseRoutes'

/** Sľuby in the admin area (F-11): picks the list, detail or form from the address. */
export function PromisesSection() {
  const route = adminPromisesRoute(useLocationHash())
  switch (route.view) {
    case 'list':
      return <PromiseListPage />
    case 'new':
      return <PromiseFormPage />
    case 'detail':
      // `key`: another promise starts with a fresh page (dialogs closed, messages gone).
      return <PromiseDetailPage key={route.id} id={route.id} />
    case 'edit':
      return <PromiseFormPage key={route.id} id={route.id} />
    case 'unknown':
      return <PromiseNotFound />
  }
}
