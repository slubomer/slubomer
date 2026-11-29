import { useSyncExternalStore } from 'react'
import { Layout } from './components/Layout'
import { pageFromHash, pageLabel, type Page } from './nav'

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

export function PageView({ page }: { page: Page }) {
    return (
        <Layout current={page}>
            <section className="rounded-2xl border border-line bg-white p-6 lg:p-8">
                <h1 className="text-2xl font-bold text-ink lg:text-3xl">{pageLabel(page)}</h1>
                <p className="mt-3 text-muted">Obsah tejto stránky bude doplnený v ďalšej etape vývoja.</p>
            </section>
        </Layout>
    )
}

export default function App() {
    const page = useSyncExternalStore(subscribe, getPage, getServerPage)
    return <PageView page={page} />
}
