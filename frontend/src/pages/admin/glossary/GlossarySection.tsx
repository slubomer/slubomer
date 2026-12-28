import { MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import { StatePanel } from '../../../components/ui/StatePanel'
import { useLocationHash } from '../../../hooks/useLocationHash'
import { navigate } from '../../../nav'
import { GlossaryFormPage } from './GlossaryFormPage'
import { GlossaryListPage } from './GlossaryListPage'
import { adminGlossaryListLocation, adminGlossaryRoute } from './glossaryRoutes'

/** Routes inside Slovník pojmov. */
export function GlossarySection() {
  const route = adminGlossaryRoute(useLocationHash())
  switch (route.view) {
    case 'list':
      return <GlossaryListPage />
    case 'new':
      return <GlossaryFormPage />
    case 'edit':
      return <GlossaryFormPage key={route.id} id={route.id} />
    case 'unknown':
      return (
        <StatePanel
          icon={<MagnifyingGlassIcon />}
          iconTone="bg-sun-soft text-sun-ink"
          title="Stránka sa nenašla"
          message="Adresa nevedie na žiadnu časť slovníka pojmov."
          action={{ label: 'Na slovník pojmov', onClick: () => navigate(adminGlossaryListLocation()) }}
        />
      )
  }
}
