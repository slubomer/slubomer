import type { ReactNode } from 'react'
import { pageHref, tabs, type Page } from '../nav'

const iconPaths: Record<Page, string> = {
    home: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
    promises: 'M7 3h14v14H7z M3 7v14h14 M10 7h8 M10 11h8',
    how: 'M9 18h6 M10 21h4 M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7z',
    glossary: 'M12 5C9 3 5 3 2 4v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1z M12 5v15',
    data: 'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',
}

function NavIcon({ page }: { page: Page }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={iconPaths[page]} />
        </svg>
    )
}

function Logo() {
    return (
        <a href={pageHref('home')} aria-label="Sľubomer – prejsť na prehľad" className="inline-flex items-center gap-2 rounded-md font-bold text-ink">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand" aria-hidden="true">
        <img src="/assets/logo-mark.svg" alt="" className="w-[80%] -rotate-45" />
      </span>
            <span className="text-xl">Sľubomer</span>
        </a>
    )
}

function Navigation({ current, mobile = false }: { current: Page; mobile?: boolean }) {
    return (
        <nav aria-label="Hlavná navigácia" className={mobile
            ? 'fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[480px] px-3 pb-[calc(12px+env(safe-area-inset-bottom))] lg:hidden'
            : 'ml-auto hidden items-center gap-2 lg:flex'}>
            <div className={mobile ? 'flex justify-between gap-1 rounded-[26px] bg-white p-1.5 shadow-lg ring-1 ring-line' : 'flex items-center gap-2'}>
                {tabs.map(tab => {
                    const active = tab.id === current
                    return (
                        <a key={tab.id} href={pageHref(tab.id)} aria-current={active ? 'page' : undefined}
                           className={`${mobile ? 'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] px-1 text-center text-[11px] leading-tight' : 'flex h-11 items-center rounded-xl px-5 text-base'} ${active ? 'bg-mint font-bold text-brand underline decoration-2 underline-offset-4' : 'font-medium text-muted hover:bg-paper hover:text-ink'}`}>
                            {mobile && <NavIcon page={tab.id} />}
                            <span>{tab.label}</span>
                        </a>
                    )
                })}
            </div>
        </nav>
    )
}

export function Layout({ current, children }: { current: Page; children: ReactNode }) {
    return (
        <div className="min-h-dvh bg-sage">
            <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-paper pb-[calc(92px+env(safe-area-inset-bottom))] text-ink shadow-sm lg:max-w-none lg:pb-0 lg:shadow-none">
                <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
                    <div className="mx-auto flex h-16 max-w-[1264px] items-center px-4 lg:h-20 lg:px-8">
                        <Logo />
                        <Navigation current={current} />
                    </div>
                </header>
                <aside className="bg-mint px-4 py-2 text-center text-sm text-brand">Vývojová verzia – základ frontendu.</aside>
                <main id="main-content" className="mx-auto w-full max-w-[1264px] flex-1 px-4 py-10 lg:px-8">
                    {children}
                </main>
                <footer className="bg-sage">
                    <div className="mx-auto flex max-w-[1264px] flex-col gap-5 px-4 py-8 lg:min-h-[152px] lg:flex-row lg:items-center lg:px-8">
                        <div>
                            <Logo />
                            <p className="mt-2 text-sm text-muted">Overovanie politických sľubov.</p>
                        </div>
                        <div className="flex flex-wrap gap-4 lg:ml-auto">
                            <a href={pageHref('how')} className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-brand"><NavIcon page="how" />Metodika</a>
                            <a href={pageHref('data')} aria-current={current === 'data' ? 'page' : undefined} className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-brand"><NavIcon page="data" />Otvorené dáta</a>
                        </div>
                    </div>
                </footer>
                <Navigation current={current} mobile />
            </div>
        </div>
    )
}
