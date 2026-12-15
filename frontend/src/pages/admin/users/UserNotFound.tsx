import { UserIcon } from '@heroicons/react/24/outline'
import { StatePanel } from '../../../components/ui/StatePanel'
import { navigate } from '../../../nav'
import { usersHref } from './userRoutes'

/** An account id that does not exist (mistyped address). */
export function UserNotFound() {
  return (
    <StatePanel
      icon={<UserIcon />}
      iconTone="bg-sun-soft text-sun-ink"
      title="Používateľ sa nenašiel"
      message="Adresa nevedie na žiadny účet. Možno je preklep v čísle účtu."
      action={{ label: 'Na zoznam používateľov', onClick: () => navigate(usersHref) }}
    />
  )
}
