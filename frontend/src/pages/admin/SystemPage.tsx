import { useCurrentUser } from '../../auth/AuthProvider'
import { AdminPageTitle } from './components/AdminPageTitle'
import { AdminResource } from './components/AdminResource'
import { AdminSection } from './components/AdminSection'
import { TeamTable } from './components/TeamTable'
import { useAdminResource } from './useAdminResource'

/** `#/admin/sprava` – admin only: the team accounts and their roles (read-only for now). */
export function SystemPage() {
  const me = useCurrentUser()
  const users = useAdminResource((api, signal) => api.listUsers({ signal }))

  return (
    <>
      <AdminPageTitle title="Správa systému">Účty redakcie, ich roly a dvojfázové overenie.</AdminPageTitle>

      <AdminSection title="Používatelia a oprávnenia" description="Pridávanie účtov a zmenu rolí pripravujeme." className="mt-10">
        <AdminResource resource={users} loadingTitle="Načítavam účty…" errorTitle="Účty sa nepodarilo načítať">
          {list => <TeamTable users={list} myId={me.id} />}
        </AdminResource>
      </AdminSection>
    </>
  )
}
