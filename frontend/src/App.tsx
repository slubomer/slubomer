import { useSyncExternalStore } from 'react'
import { VerdictBarChart } from './components/charts/VerdictBarChart'
import { VerdictDonutChart } from './components/charts/VerdictDonutChart'
import { Layout } from './components/Layout'
import { PageHeader } from './components/ui/PageHeader'
import { SectionTitle } from './components/ui/SectionTitle'
import { statsBySubject } from './lib/stats'
import { mockPromises } from './mocks/promises'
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

const subtitles: Partial<Record<Page, string>> = {
    promises: 'Nájdi sľub, ktorý ťa zaujíma.',
}

/** Overview charts on imaginary data until the API is connected. */
function HomeCharts() {
    const stats = statsBySubject(mockPromises)
    return (
        <>
            <section className="desktop-container mt-6 px-5 lg:mt-12 lg:px-0">
                <SectionTitle>Kto plní sľuby?</SectionTitle>
                <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-6">
                    <VerdictDonutChart stats={stats} />
                    <VerdictBarChart stats={stats} />
                </div>
            </section>
            <p className="mt-10 px-5 text-center text-xs text-muted">Ukážkové sľuby a verdikty slúžia len na prezentáciu.</p>
        </>
    )
}

export function PageView({ page }: { page: Page }) {
    return (
        <Layout current={page}>
            <PageHeader title={pageLabel(page)} subtitle={subtitles[page]} />
            {page === 'home' ? (
                <HomeCharts />
            ) : (
                <p className="desktop-container mt-6 px-5 text-muted lg:px-0">Obsah tejto stránky bude doplnený v ďalšej etape vývoja.</p>
            )}
        </Layout>
    )
}

export default function App() {
    const page = useSyncExternalStore(subscribe, getPage, getServerPage)
    return <PageView page={page} />
}
