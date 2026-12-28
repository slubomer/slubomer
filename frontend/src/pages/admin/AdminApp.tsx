import { useEffect, type ReactNode } from 'react'
import { adminApi as defaultAdminApi, type AdminApi } from '../../api/admin'
import { authApi, type AuthApi } from '../../api/auth'
import { AuthProvider, useAuth, useCurrentUser } from '../../auth/AuthProvider'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { useLocationHash } from '../../hooks/useLocationHash'
import { adminView, navigate, type AdminView } from '../../nav'
import { AccountPage } from './AccountPage'
import { adminRedirect, adminViewRoles, canAccess } from './adminAccess'
import { AdminApiContext } from './adminApiContext'
import { CategoriesSection } from './categories/CategoriesSection'
import { GlossarySection } from './glossary/GlossarySection'
import { AdminHomePage } from './AdminHomePage'
import { AdminLayout } from './AdminLayout'
import { AdminLoginPage } from './AdminLoginPage'
import { NoAccessState } from './components/NoAccessState'
import { PromisesSection } from './promises/PromisesSection'
import { SectionPage } from './SectionPage'
import { SystemPage } from './SystemPage'
import { TotpSetupPage } from './TotpSetupPage'
import { VerdictsSection } from './verdicts/VerdictsSection'

/** The editorial admin area (`#/admin/…`). Only this part of the app knows about logins. */
export function AdminApp({ api = authApi, adminApi = defaultAdminApi }: { api?: AuthApi; adminApi?: AdminApi }) {
  return (
    <AuthProvider api={api}>
      <AdminApiContext value={adminApi}>
        <AdminRoutes />
      </AdminApiContext>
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
  if (!canAccess(user, adminViewRoles[view])) return <NoAccessState />
  switch (view) {
    case 'account':
      return <AccountPage />
    case 'totp':
      return <TotpSetupPage />
    case 'system':
      return <SystemPage />
    case 'promises':
      return <PromisesSection />
    case 'verdicts':
      return <VerdictsSection />
    case 'categories':
      return <CategoriesSection />
    case 'glossary':
      return <GlossarySection />
    case 'documents':
    case 'audit':
      return <SectionPage view={view} />
    case 'home':
      return <AdminHomePage />
  }
}
