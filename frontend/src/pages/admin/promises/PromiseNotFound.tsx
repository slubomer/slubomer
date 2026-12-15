import { DocumentMagnifyingGlassIcon } from '@heroicons/react/24/outline'
import { StatePanel } from '../../../components/ui/StatePanel'
import { navigate } from '../../../nav'
import { adminPromisesListLocation } from './promiseRoutes'

/** A promise id that does not exist (deleted, mistyped address). */
export function PromiseNotFound() {
  return (
    <StatePanel
      icon={<DocumentMagnifyingGlassIcon />}
      iconTone="bg-sun-soft text-sun-ink"
      title="Sľub sa nenašiel"
      message="Adresa nevedie na žiadny sľub. Možno je preklep v čísle sľubu."
      action={{ label: 'Na zoznam sľubov', onClick: () => navigate(adminPromisesListLocation()) }}
    />
  )
}
