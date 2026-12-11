import { useState, type ReactNode } from 'react'
import { needsTotpSetup, roleLabels } from '../../api/auth'
import { useCurrentUser } from '../../auth/AuthProvider'
import { Logo } from '../../components/ui/Logo'
import { Notice } from '../../components/ui/Notice'
import { adminHref, type AdminView } from '../../nav'
import { AdminNav } from './components/AdminNav'
import { LogoutButton } from './components/LogoutButton'

/** Shell of the logged-in admin area: header with navigation, the user and logout. */
export function AdminLayout({ current, children }: { current: AdminView; children: ReactNode }) {
  const user = useCurrentUser()
  const [error, setError] = useState<string | null>(null)
  // While an admin must set up 2FA, the rest of the admin area is closed – no navigation.
  const locked = needsTotpSetup(user)

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line/70 bg-white">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3 lg:h-20 lg:flex-nowrap lg:py-0">
          <a href={adminHref('home')} aria-label="Sľubomer – redakcia, prehľad" className="flex items-center gap-2.5 rounded-md">
            <Logo size="md" />
            <span className="rounded-full bg-mint px-2.5 py-1 text-xs font-bold text-brand">Redakcia</span>
          </a>

          <div className="ml-auto flex items-center gap-3 lg:order-last">
            <p className="hidden text-right leading-tight sm:block">
              <span className="block text-sm font-bold">{user.name}</span>
              <span className="block text-xs text-muted">{roleLabels[user.role]}</span>
            </p>
            <LogoutButton onError={setError} />
          </div>

          {!locked && <AdminNav current={current} className="order-last w-full lg:order-none lg:w-auto" />}
        </div>
      </header>

      {error && (
        <div className="mx-auto mt-4 max-w-[1080px] px-5">
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        </div>
      )}

      <main id="main-content" className="mx-auto max-w-[1080px] px-5 py-8 lg:py-10">
        {children}
      </main>
    </div>
  )
}
