import { useState, type ReactNode } from 'react'
import { Bars3Icon } from '@heroicons/react/20/solid'
import { needsTotpSetup } from '../../api/auth'
import { useCurrentUser } from '../../auth/AuthProvider'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { FullScreenDialog } from '../../components/ui/FullScreenDialog'
import { Logo } from '../../components/ui/Logo'
import { Notice } from '../../components/ui/Notice'
import { adminHref, type AdminView } from '../../nav'
import { adminViewTitle } from './adminSections'
import { AccountBox } from './components/AccountBox'
import { AdminNav } from './components/AdminNav'

function HomeLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <a href={adminHref('home')} onClick={onNavigate} aria-label="Sľubomer – redakcia, prehľad" className="flex items-center gap-2.5 rounded-md">
      <Logo size="md" />
    </a>
  )
}

type MenuProps = {
  current: AdminView
  locked: boolean
  onError: (message: string | null) => void
  onNavigate?: () => void
}

/** Sidebar content (desktop) and the phone/tablet drawer: the navigation, the account at the bottom. */
function AdminMenu({ current, locked, onError, onNavigate }: MenuProps) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      {!locked && (
        <div>
          <p className="mb-3 px-2 text-xs font-bold tracking-wide text-muted uppercase">Redakcia</p>
          <AdminNav current={current} onNavigate={onNavigate} />
        </div>
      )}
      <div className="mt-auto">
        <AccountBox current={current === 'account'} locked={locked} onError={onError} onNavigate={onNavigate} />
      </div>
    </div>
  )
}

/**
 * Shell of the logged-in admin area (Figma: 03 REDAKCIA / 04 POLITOLÓG / 05 ADMIN).
 * Desktop: sidebar with the navigation and the account, top bar with the page name.
 * Phone and tablet: top bar with the logo and a "Menu" button that opens the same
 * navigation and account over the whole screen.
 */
export function AdminLayout({ current, children }: { current: AdminView; children: ReactNode }) {
  const user = useCurrentUser()
  const [error, setError] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  // While an admin must set up 2FA, the rest of the admin area is closed – no navigation.
  const locked = needsTotpSetup(user)

  return (
    <div className="min-h-dvh bg-paper text-ink lg:flex">
      <aside className="hidden w-[244px] shrink-0 flex-col gap-6 border-r border-line/70 bg-sage px-4 py-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">
        <div className="px-2">
          <HomeLink />
        </div>
        <AdminMenu current={current} locked={locked} onError={setError} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line/70 bg-white">
          <div className="flex h-16 items-center gap-3 px-5 lg:h-[76px] lg:px-12">
            <div className="lg:hidden">
              <HomeLink />
            </div>
            <p className="hidden text-[22px] font-bold lg:block">{adminViewTitle(current)}</p>
            {/* A wrapper hides it on phones: Badge's own display class would win over `hidden`. */}
            <span className="ml-auto hidden sm:block">
              <Badge>Interné rozhranie</Badge>
            </span>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Bars3Icon />}
              onClick={() => setMenuOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              className="ml-auto px-4 sm:ml-0 lg:hidden"
            >
              Menu
            </Button>
          </div>
        </header>

        {error && (
          <div className="mt-6 w-full max-w-[1196px] px-5 lg:px-12">
            <Notice tone="error" role="alert">
              {error}
            </Notice>
          </div>
        )}

        <main id="main-content" className="w-full max-w-[1196px] flex-1 px-5 py-8 lg:px-12 lg:py-12">
          {children}
        </main>
      </div>

      <FullScreenDialog
        open={menuOpen}
        onClose={closeMenu}
        title="Menu redakcie"
        closeLabel="Zavrieť menu"
        header={<HomeLink onNavigate={closeMenu} />}
        initialFocus='[aria-current="page"]'
        className="bg-sage lg:hidden"
      >
        {/* On tablets the menu stays a readable column instead of stretching across the screen. */}
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col">
          <AdminMenu
            current={current}
            locked={locked}
            onNavigate={closeMenu}
            onError={message => {
              setError(message)
              if (message) closeMenu()
            }}
          />
        </div>
      </FullScreenDialog>
    </div>
  )
}
