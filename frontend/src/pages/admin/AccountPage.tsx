import { useCurrentUser } from '../../auth/AuthProvider'
import { AdminCard } from './components/AdminCard'
import { AdminPageTitle } from './components/AdminPageTitle'
import { PasswordChangeForm } from './components/PasswordChangeForm'
import { ProfileDetails } from './components/ProfileDetails'
import { TwoFactorStatus } from './components/TwoFactorStatus'

/** `#/admin/ucet` – own profile, 2FA status and password change. */
export function AccountPage() {
  const user = useCurrentUser()
  return (
    <>
      <AdminPageTitle title="Môj účet" />
      <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          <AdminCard title="Profil">
            <ProfileDetails user={user} />
          </AdminCard>
          <AdminCard title="Dvojfázové overenie">
            <TwoFactorStatus enabled={user.totp_enabled} />
          </AdminCard>
        </div>
        <AdminCard title="Zmena hesla">
          <PasswordChangeForm />
        </AdminCard>
      </div>
    </>
  )
}
