import { lazy, Suspense, useSyncExternalStore } from 'react'
import { Layout } from './components/Layout'
import { PageHeader } from './components/ui/PageHeader'
import { isAdminHash, pageFromHash, pageLabel, type Page } from './nav'
import { GlossaryPage } from './pages/GlossaryPage'
import { HomePage } from './pages/HomePage'
import { HowItWorksPage } from './pages/HowItWorksPage'
import { PromisesRoutes } from './pages/PromisesRoutes'

function subscribe(onChange: () => void) {
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
}

function getHash(): string {
    return window.location.hash
}

function getServerHash(): string {
    return ''
}

// The editorial admin area loads only when opened, so public visitors never download it (or the QR library).
const AdminApp = lazy(() => import('./pages/admin/AdminApp').then(module => ({ default: module.AdminApp })))

export function PageView({ page }: { page: Page }) {
    return (
        <Layout current={page}>
            {page === 'home' ? (
                <HomePage />
            ) : page === 'promises' ? (
                <PromisesRoutes />
            ) : page === 'how' ? (
                <HowItWorksPage />
            ) : page === 'glossary' ? (
                <GlossaryPage />
            ) : (
                <>
                    <PageHeader title={pageLabel(page)} />
                    <p className="desktop-container mt-6 px-5 text-muted lg:px-0">Obsah tejto stránky bude doplnený v ďalšej etape vývoja.</p>
                </>
            )}
        </Layout>
    )
}

export default function App() {
    const hash = useSyncExternalStore(subscribe, getHash, getServerHash)
    if (isAdminHash(hash)) {
        return (
            <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
                <AdminApp />
            </Suspense>
        )
    }
    return <PageView page={pageFromHash(hash)} />
}
