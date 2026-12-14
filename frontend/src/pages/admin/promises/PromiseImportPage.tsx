
import { ArrowLeftIcon } from '@heroicons/react/20/solid'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { canEditPromises } from '../adminAccess'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { NoAccessState } from '../components/NoAccessState'
import { adminPromisesListLocation } from './promiseRoutes'

/** Promise import page (F-12), available to editors and admins. */
export function PromiseImportPage() {
    const user = useCurrentUser()

    if (!canEditPromises(user)) {
        return (
            <NoAccessState
                message="Sľuby môže importovať redaktor alebo administrátor."
            />
        )
    }

    return (
        <>
            <a
                href={adminPromisesListLocation()}
                className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline"
            >
                <ArrowLeftIcon aria-hidden="true" className="size-5" />
                Späť na zoznam sľubov
            </a>

            <div className="mt-2">
                <AdminPageTitle title="Import sľubov">
                    Import politických sľubov, verdiktov a dôkazov
                    zo súboru JSON.
                </AdminPageTitle>
            </div>

            <div className="mt-8 max-w-3xl">
                <AdminCard title="Importný súbor">
                    <p className="text-[15px] text-muted">
                        Priprav JSON súbor v podporovanom formáte.
                        Každý sľub musí obsahovať politický subjekt,
                        názov a text sľubu.
                    </p>
                </AdminCard>
            </div>
        </>
    )
}
