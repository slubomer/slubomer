import { PlusIcon } from '@heroicons/react/20/solid'
import { useCurrentUser } from '../../auth/AuthProvider'
import { ButtonLink } from '../../components/ui/Button'
import { useLocationHash } from '../../hooks/useLocationHash'
import { AdminPageTitle } from './components/AdminPageTitle'
import { AdminResource } from './components/AdminResource'
import { AdminSection } from './components/AdminSection'
import { TeamTable } from './components/TeamTable'
import { useAdminResource } from './useAdminResource'
import { NewUserPage } from './users/NewUserPage'
import { UserDetailPage } from './users/UserDetailPage'
import { UserNotFound } from './users/UserNotFound'
import { newUserHref, systemRoute } from './users/userRoutes'

/** `#/admin/sprava/…` – admin only (F-17): the team accounts, a new account, one account. */
export function SystemPage() {
  const route = systemRoute(useLocationHash())
  switch (route.view) {
    case 'list':
      return <UserListPage />
    case 'new':
      return <NewUserPage />
    case 'detail':
      // `key`: another account starts with a fresh page (dialogs closed, fields reset).
      return <UserDetailPage key={route.id} id={route.id} />
    case 'unknown':
      return <UserNotFound />
  }
}

function UserListPage() {
  const me = useCurrentUser()
  const users = useAdminResource((api, signal) => api.listUsers({ signal }))

  return (
    <>
      <AdminPageTitle title="Správa systému">Účty redakcie, ich roly a dvojfázové overenie.</AdminPageTitle>

      <AdminSection
        title="Používatelia a oprávnenia"
        description="Účty sa nemažú, len deaktivujú. Rolu, prístup a heslo zmeníš v detaile účtu."
        action={
          <ButtonLink href={newUserHref} size="sm" leftIcon={<PlusIcon />}>
            Pridať používateľa
          </ButtonLink>
        }
        className="mt-10"
      >
        <AdminResource resource={users} loadingTitle="Načítavam účty…" errorTitle="Účty sa nepodarilo načítať">
          {list => <TeamTable users={list} myId={me.id} />}
        </AdminResource>
      </AdminSection>
    </>
  )
}
