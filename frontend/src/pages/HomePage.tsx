import { api as defaultApi, type SlubomerApi } from '../api/endpoints'
import { overviewFromApi, subjectStatsFromApi } from '../api/verdicts'
import { VerdictBarChart } from '../components/charts/VerdictBarChart'
import { VerdictDonutChart } from '../components/charts/VerdictDonutChart'
import { ButtonLink } from '../components/ui/Button'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { SectionTitle } from '../components/ui/SectionTitle'
import { useApiResource } from '../hooks/useApiResource'
import { statsBySubject } from '../lib/stats'
import { mockPromises } from '../mocks/promises'
import { pageHref, promisesHref } from '../nav'
import { HomeHero } from './home/HomeHero'
import { HowItWorksSteps } from './home/HowItWorksSteps'
import { LatestPromises } from './home/LatestPromises'
import { VerdictSummary } from './home/VerdictSummary'

/** The API calls the home page needs (a fake can be passed in tests). */
export type HomeApi = Pick<SlubomerApi, 'getOverviewStats' | 'getSubjectStats' | 'listPromises'>

export type HomePageProps = {
  api?: HomeApi
  /** Called with the search text from the hero; defaults to opening the promise list. */
  onSearch?: (query: string) => void
}

const LATEST_COUNT = 3

function goToSearch(query: string) {
  window.location.hash = promisesHref({ q: query })
}

function SeeAll({ href, children = 'Všetky' }: { href: string; children?: string }) {
  return (
    <ButtonLink href={href} variant="ghost" size="sm">
      {children}
    </ButtonLink>
  )
}

const section = 'desktop-container mt-8 px-5 lg:mt-12 lg:px-0'

/** Showcase data for the charts (fictional "Subjekt A/B/C" from src/mocks). */
const demoSubjectStats = statsBySubject(mockPromises)

/** F-05: home page per the Figma prototype, with statistics from /api/v1/stats/*. */
export function HomePage({ api = defaultApi, onSearch = goToSearch }: HomePageProps) {
  // Overview and per-subject numbers belong together: one loading / error / empty state for both.
  const stats = useApiResource(
    async signal => {
      const [overview, subjects] = await Promise.all([api.getOverviewStats({ signal }), api.getSubjectStats({ signal })])
      return {
        overview: overviewFromApi(overview),
        // Subjects without public promises would only show empty donuts.
        subjects: subjectStatsFromApi(subjects).filter(row => row.total > 0),
      }
    },
    [api],
  )
  const latest = useApiResource(signal => api.listPromises({ page: 1, page_size: LATEST_COUNT }, { signal }), [api])

  // Until the API has public promises, the charts show demo data (fictional Subjekt A/B/C) to show the page works.
  const realSubjects = stats.status === 'success' ? stats.data.subjects : []
  const chartsUseDemo = stats.status === 'success' && realSubjects.length === 0
  const chartStats = chartsUseDemo ? demoSubjectStats : realSubjects

  return (
    <>
      <HomeHero onSearch={onSearch} />

      {/* Nothing here while no promise is public yet – the charts below then show the demo data. */}
      {(stats.status !== 'success' || stats.data.overview.total > 0) && (
        <section aria-label="Štatistiky plnenia sľubov" className="desktop-container mt-6 px-5 lg:mt-10 lg:px-0">
          {stats.status === 'loading' && <LoadingState title="Načítavam štatistiky…" />}
          {stats.status === 'error' && <ErrorState message={stats.error.message} onRetry={stats.error.isRetryable ? stats.reload : undefined} />}
          {stats.status === 'success' && (
            <VerdictSummary
              total={stats.data.overview.total}
              byVerdict={stats.data.overview.byVerdict}
              unrated={stats.data.overview.unrated}
              href={promisesHref()}
            />
          )}
        </section>
      )}

      {stats.status === 'success' && (
        <section className={section}>
          <SectionTitle action={<SeeAll href={promisesHref()} />}>Kto plní sľuby?</SectionTitle>
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-6">
            <VerdictDonutChart stats={chartStats} />
            <VerdictBarChart stats={chartStats} />
          </div>
        </section>
      )}

      <section className={section}>
        <SectionTitle action={<SeeAll href={pageHref('how')}>Viac</SeeAll>}>Ako na to?</SectionTitle>
        <HowItWorksSteps />
      </section>

      {/* Hidden when there is nothing to show yet; the stats section already explains the empty state. */}
      {(latest.status !== 'success' || latest.data.items.length > 0) && (
        <section className={section}>
          <SectionTitle action={<SeeAll href={promisesHref()} />}>Čerstvo overené</SectionTitle>
          {latest.status === 'loading' && <LoadingState title="Načítavam sľuby…" />}
          {latest.status === 'error' && <ErrorState message={latest.error.message} onRetry={latest.error.isRetryable ? latest.reload : undefined} />}
          {latest.status === 'success' && <LatestPromises promises={latest.data.items} />}
        </section>
      )}
    </>
  )
}
