import { useSyncExternalStore } from 'react'
import { Layout } from './components/Layout'
import { PageHeader } from './components/ui/PageHeader'
import { pageFromHash, pageLabel, type Page } from './nav'
import { HomePage } from './pages/HomePage'

function subscribe(onChange: () => void) {
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
}

function getPage(): Page {
    return pageFromHash(window.location.hash)
}

function getServerPage(): Page {
    return 'home'
}

const subtitles: Partial<Record<Page, string>> = {
    promises: 'Nájdi sľub, ktorý ťa zaujíma.',
}

export function PageView({ page }: { page: Page }) {
    return (
        <Layout current={page}>
            {page === 'home' ? (
                <HomePage />
            ) : (
                <>
                    <PageHeader title={pageLabel(page)} subtitle={subtitles[page]} />
                    <p className="desktop-container mt-6 px-5 text-muted lg:px-0">Obsah tejto stránky bude doplnený v ďalšej etape vývoja.</p>
                </>
            )}
        </Layout>
    )
}

export default function App() {
    const page = useSyncExternalStore(subscribe, getPage, getServerPage)
    return <PageView page={page} />
}
