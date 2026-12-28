import type { ReactNode } from 'react'
import { ArrowDownTrayIcon, ShieldCheckIcon } from '@heroicons/react/20/solid'
import { BookOpenIcon, HomeIcon, LightBulbIcon, RectangleStackIcon } from '@heroicons/react/24/outline'
import {
  BookOpenIcon as BookOpenSolid,
  HomeIcon as HomeSolid,
  LightBulbIcon as LightBulbSolid,
  RectangleStackIcon as RectangleStackSolid,
} from '@heroicons/react/24/solid'
import type { HeroIcon } from '../constants/verdicts'
import { cx } from '../lib/cx'
import { pageHref, tabs, type Page } from '../nav'
import { Logo } from './ui/Logo'

type TabId = (typeof tabs)[number]['id']

// Figma TabBar: outline icon, solid icon when active.
const tabIcons: Record<TabId, { idle: HeroIcon; active: HeroIcon }> = {
  home: { idle: HomeIcon, active: HomeSolid },
  promises: { idle: RectangleStackIcon, active: RectangleStackSolid },
  how: { idle: LightBulbIcon, active: LightBulbSolid },
  glossary: { idle: BookOpenIcon, active: BookOpenSolid },
}

/** "© 2026 Sľubomer. Všetky práva vyhradené." – the year is the current one. */
function Copyright({ className }: { className?: string }) {
  return <p className={cx('text-[13px] text-muted', className)}>© {new Date().getFullYear()} Sľubomer. Všetky práva vyhradené.</p>
}

function HomeLink({ size }: { size: 'sm' | 'md' }) {
  return (
    <a href={pageHref('home')} aria-label="Sľubomer – prejsť na prehľad" className="inline-flex rounded-md">
      <Logo size={size} />
    </a>
  )
}

// Figma DesktopHeader.
function DesktopNavigation({ current }: { current: Page }) {
  return (
    <nav aria-label="Hlavná navigácia" className="ml-auto flex items-center gap-2">
      {tabs.map(tab => {
        const active = tab.id === current
        return (
          <a
            key={tab.id}
            href={pageHref(tab.id)}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'flex h-11 items-center rounded-xl px-5 text-base font-medium transition-colors',
              active ? 'bg-mint text-brand' : 'text-muted hover:bg-paper hover:text-ink',
            )}
          >
            {tab.label}
          </a>
        )
      })}
    </nav>
  )
}

// Figma TabBar (mobile).
function TabBar({ current }: { current: Page }) {
  return (
    <nav
      aria-label="Hlavná navigácia"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto px-4 pb-[calc(12px+env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="flex items-center justify-between gap-1 rounded-[26px] bg-white/95 p-1.5 shadow-tabbar ring-1 ring-line backdrop-blur">
        {tabs.map(tab => {
          const active = tab.id === current
          const Icon = active ? tabIcons[tab.id].active : tabIcons[tab.id].idle
          return (
            <a
              key={tab.id}
              href={pageHref(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-center transition',
                active ? 'bg-mint text-brand' : 'text-muted hover:text-ink',
              )}
            >
              <Icon className="size-6 shrink-0" />
              <span className={cx('text-[11px] leading-tight', active ? 'font-bold' : 'font-medium')}>{tab.label}</span>
            </a>
          )
        })}
      </div>
    </nav>
  )
}

export function Layout({ current, children }: { current: Page; children: ReactNode }) {
  return (
    <div className="min-h-dvh w-full bg-sage">
      <div className="relative mx-auto flex min-h-dvh w-full flex-col bg-paper text-ink shadow-app lg:max-w-none lg:shadow-none">
        <header className="sticky top-0 z-50 hidden h-20 border-b border-line/70 bg-white/95 shadow-header backdrop-blur-xl lg:block">
          <div className="desktop-container flex h-full max-w-[1264px] items-center">
            <HomeLink size="md" />
            <DesktopNavigation current={current} />
          </div>
        </header>

        {/* Figma Home (mobile): logo + "Otvorené dáta" pill instead of the desktop header. */}
        <header className="flex items-center justify-between px-5 pt-[calc(16px+env(safe-area-inset-top))] pb-4 lg:hidden">
          <HomeLink size="md" />
          <a
            href={pageHref('data')}
            aria-current={current === 'data' ? 'page' : undefined}
            className="rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold text-brand ring-1 ring-line"
          >
            Otvorené dáta
          </a>
        </header>

        <main id="main-content" className="flex-1 pb-8 lg:pb-16">
          {children}
        </main>

        {/* Phones: the copyright at the end of the page, above the tab bar (the desktop footer has it). */}
        <Copyright className="px-5 pb-[calc(104px+env(safe-area-inset-bottom))] text-center lg:hidden" />

        {/* Figma DesktopFooter – desktop only; on mobile the tab bar and header pill cover these links. */}
        <footer className="hidden h-[152px] bg-sage lg:block">
          <div className="desktop-container flex h-full max-w-[1264px] items-center">
            <div>
              <HomeLink size="sm" />
              <p className="mt-2 text-sm text-muted">Overovanie politických sľubov.</p>
              <Copyright className="mt-1" />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <a href={pageHref('how')} className="flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink">
                <ShieldCheckIcon className="size-5 text-brand" />
                Metodika
              </a>
              <a
                href={pageHref('data')}
                aria-current={current === 'data' ? 'page' : undefined}
                className="flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-ink"
              >
                <ArrowDownTrayIcon className="size-5 text-brand" />
                Otvorené dáta
              </a>
            </div>
          </div>
        </footer>

        <TabBar current={current} />
      </div>
    </div>
  )
}
