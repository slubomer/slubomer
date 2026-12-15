import { NoSymbolIcon } from '@heroicons/react/20/solid'
import { StatePanel } from '../../../components/ui/StatePanel'
import { adminHref, navigate } from '../../../nav'

/** "No access" panel: a page of another account type, or a 403 from the backend. */
export function NoAccessState({ message = 'Túto časť redakcie vidí len iný typ účtu. Ak ju potrebuješ, ozvi sa administrátorovi.' }: { message?: string }) {
  return (
    <StatePanel
      icon={<NoSymbolIcon />}
      iconTone="bg-coral-soft text-coral-ink"
      title="Sem nemáš prístup"
      message={message}
      action={{ label: 'Späť na prehľad', onClick: () => navigate(adminHref('home')) }}
      role="alert"
    />
  )
}
