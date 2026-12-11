import { useEffect, type ReactNode } from 'react'
import { NoSymbolIcon } from '@heroicons/react/20/solid'
import { authApi, type AuthApi } from '../../api/auth'
import { AuthProvider, useAuth, useCurrentUser } from '../../auth/AuthProvider'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { StatePanel } from '../../components/ui/StatePanel'
import { useLocationHash } from '../../hooks/useLocationHash'
import { adminHref, adminView, navigate, type AdminView } from '../../nav'
import { AccountPage } from './AccountPage'
import { adminRedirect, adminViewRoles, canAccess } from './adminAccess'
import { AdminHomePage } from './AdminHomePage'
import { AdminLayout } from './AdminLayout'
import { AdminLoginPage } from './AdminLoginPage'
import { TotpSetupPage } from './TotpSetupPage'

/** The editorial admin area (`#/admin/…`). Only this part of the app knows about logins. */
export function AdminApp({ api = authApi }: { api?: AuthApi }) {
  return (
    <AuthProvider api={api}>
      <AdminRoutes />
    </AuthProvider>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper px-5">
      <div className="w-full max-w-[440px]">{children}</div>
    </div>
  )
}

function AdminRoutes() {
  const hash = useLocationHash()
  const view = adminView(hash)
  const { state, retry } = useAuth()
  const redirect = adminRedirect(view, state, hash)

  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true })
  }, [redirect])

  if (state.status === 'loading')
    return (
      <Centered>
        <LoadingState title="Overujem prihlásenie…" />
      </Centered>
    )
  if (state.status === 'error')
    return (
      <Centered>
        <ErrorState title="Prihlásenie sa nepodarilo overiť" message={state.message} onRetry={retry} />
      </Centered>
    )
  if (redirect) return null
  if (view === 'login') return <AdminLoginPage notice={state.status === 'anonymous' ? state.notice : undefined} />
  if (state.status !== 'authenticated') return null

  return (
    <AdminLayout current={view}>
      <RequireAccess view={view} />
    </AdminLayout>
  )
}

/** Shows the page only to the roles allowed for it; others get a clear "no access" panel. */
function RequireAccess({ view }: { view: Exclude<AdminView, 'login'> }) {
  const user = useCurrentUser()
  if (!canAccess(user, adminViewRoles[view])) {
    return (
      <StatePanel
        icon={<NoSymbolIcon />}
        iconTone="bg-coral-soft text-coral-ink"
        title="Sem nemáš prístup"
        message="Túto časť redakcie vidí len iný typ účtu. Ak ju potrebuješ, ozvi sa administrátorovi."
        action={{ label: 'Späť na prehľad', onClick: () => navigate(adminHref('home')) }}
        role="alert"
      />
    )
  }
  if (view === 'account') return <AccountPage />
  if (view === 'totp') return <TotpSetupPage />
  return <AdminHomePage />
}
