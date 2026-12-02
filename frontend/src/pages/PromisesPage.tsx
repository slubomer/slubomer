import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDownIcon } from '@heroicons/react/20/solid'
import { api as defaultApi, type SlubomerApi } from '../api/endpoints'
import { promiseVerdictKey } from '../api/verdicts'

import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import type { FilterOption } from '../components/ui/FilterOptions'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { Pagination } from '../components/ui/Pagination'
import { PromiseCard } from '../components/ui/PromiseCard'
import { SearchInput } from '../components/ui/SearchInput'
import { promiseTypeList } from '../constants/promiseTypes'
import { verdictList } from '../constants/verdicts'
import { useApiResource } from '../hooks/useApiResource'
import { useLocationHash } from '../hooks/useLocationHash'
import { categoryImageUrl } from '../lib/categoryImage'
import { cx } from '../lib/cx'
import { totalPages as countPages } from '../lib/pagination'
import {
  DEFAULT_PAGE_SIZE,
  emptyPromiseFilters,
  PAGE_SIZES,
  hasActivePromiseFilters,
  parsePromiseFilters,
  promiseFiltersToParams,
  toPromiseListParams,
  type PromiseFilterKey,
  type PromiseFilters,
} from '../lib/promiseFilters'
import { pluralPromises } from '../lib/stats'
import { hashQuery, navigate, promiseHref, promisesHref, rememberListLocation } from '../nav'
import { FilterBar, type FilterDefinition } from './promises/FilterBar'

/** The API calls the list needs (a fake can be passed in tests). */
export type PromisesApi = Pick<SlubomerApi, 'listPromises' | 'listSubjects' | 'listCategories'>

export type PromisesPageProps = {
  api?: PromisesApi
  /** Wait this long after the last keystroke before searching. */
  searchDelayMs?: number
}

/** Default results per page (the user can pick 10, 20 or 50). */
export const PAGE_SIZE = DEFAULT_PAGE_SIZE

const loadingNote = 'Načítavam možnosti…'
const errorNote = 'Možnosti sa nepodarilo načítať.'

/** F-06: list of promises with search, filters and paging (Figma screen "Sľuby"). Filters live in the URL. */
export function PromisesPage({ api = defaultApi, searchDelayMs = 300 }: PromisesPageProps) {
  const hash = useLocationHash()
  const filters = useMemo(() => parsePromiseFilters(hashQuery(hash)), [hash])
  const filtersKey = promiseFiltersToParams(filters).toString()
  // So "Späť" from a promise detail comes back to this exact list (search, filters, page).
  useEffect(() => rememberListLocation(hash), [hash])

  const results = useApiResource(signal => api.listPromises(toPromiseListParams(filters), { signal }), [api, filtersKey], { keepPreviousData: true })
  const subjects = useApiResource(signal => api.listSubjects({ signal }), [api])
  const categories = useApiResource(signal => api.listCategories({ signal }), [api])

  /** Any filter change starts again from page 1. */
  const update = (patch: Partial<PromiseFilters>, options?: { replace?: boolean }) =>
    navigate(promisesHref({ ...filters, page: 1, ...patch }), options)

  // Search: the field updates at once, the URL (and the request) after a short pause.
  const [query, setQuery] = useState(filters.q)
  useEffect(() => {
    // The URL changed from outside (Back, a link): show its search text.
    setQuery(current => (current.trim() === filters.q ? current : filters.q))
  }, [filters.q])
  useEffect(() => {
    const text = query.trim()
    if (text === filters.q) return
    const timer = setTimeout(() => update({ q: text }, { replace: true }), searchDelayMs)
    return () => clearTimeout(timer)
    // Only typing should restart the timer.
  }, [query])

  // A page past the end (e.g. after narrowing the filters in another tab) goes to the last page.
  const data = results.data
  const pages = data ? countPages(data.total, filters.size) : 1
  useEffect(() => {
    if (results.status === 'success' && data && data.total > 0 && filters.page > pages) navigate(promisesHref({ ...filters, page: pages }), { replace: true })
  }, [results.status, data, filters, pages])

  const listTop = useRef<HTMLDivElement>(null)
  const goToPage = (page: number) => {
    navigate(promisesHref({ ...filters, page }))
    listTop.current?.scrollIntoView?.({ block: 'start' })
  }
  /** Clears search and filters; the chosen page size stays. */
  const clearAll = () => {
    setQuery('')
    navigate(promisesHref({ ...emptyPromiseFilters, size: filters.size }))
  }

  const definitions = useFilterDefinitions(subjects, categories)
  const active = hasActivePromiseFilters(filters)
  const first = (filters.page - 1) * filters.size + 1

  return (
    <>
      <div className="sticky top-0 z-30 bg-paper/95 backdrop-blur lg:static lg:bg-transparent lg:backdrop-blur-none">
        <PageHeader title="Sľuby" subtitle="Nájdi sľub, ktorý ťa zaujíma.">
          <SearchInput
            value={query}
            onChange={setQuery}
            onClear={() => update({ q: '' }, { replace: true })}
            label="Hľadať sľub"
            className="mt-4 lg:mt-6 lg:max-w-[760px]"
          />
        </PageHeader>
        <FilterBar
          filters={definitions}
          values={{ subject: filters.subject, category: filters.category, verdict: filters.verdict, type: filters.type }}
          onChange={(key: PromiseFilterKey, value) => update({ [key]: value })}
          onReset={clearAll}
          canReset={active}
        />
      </div>

      <section aria-label="Zoznam sľubov" className="desktop-container relative z-0 px-5 lg:px-0">
        <div ref={listTop} className="mt-2 mb-3 flex min-h-11 scroll-mt-48 items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted">
            {data && (
              <>
                <span className="font-bold text-ink">{pluralPromises(data.total)}</span>
                {pages > 1 && ` · strana ${Math.min(filters.page, pages)} z ${pages}`}
              </>
            )}
          </p>
          <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
            Na stránke
            {/* Own chevron instead of the browser arrow, so the spacing around it is ours. */}
            <span className="relative inline-flex">
              <select
                value={filters.size}
                onChange={event => update({ size: Number(event.target.value) })}
                className="h-10 cursor-pointer appearance-none rounded-xl bg-white pl-3 pr-9 text-sm font-semibold text-ink ring-1 ring-line transition hover:ring-brand/40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {PAGE_SIZES.map(size => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink opacity-70" />
            </span>
          </label>
        </div>

        {results.status === 'error' && (
          <ErrorState message={results.error.message} onRetry={results.error.isRetryable ? results.reload : undefined} />
        )}
        {results.status === 'loading' && !data && <LoadingState title="Načítavam sľuby…" />}
        {data && data.items.length === 0 && (
          <EmptyState
            title="Nič sme nenašli"
            message={active ? 'Skús iné slovo alebo zruš filtre.' : 'Zatiaľ tu nie sú zverejnené žiadne sľuby.'}
            action={active ? { label: 'Zrušiť filtre', onClick: clearAll } : undefined}
          />
        )}
        {data && data.items.length > 0 && (
          <>
            <ul
              aria-busy={results.status === 'loading' || undefined}
              className={cx('flex flex-col gap-3 transition-opacity lg:grid lg:grid-cols-2 lg:gap-4', results.status === 'loading' && 'opacity-60')}
            >
              {data.items.map(promise => (
                <li key={promise.slug}>
                  <PromiseCard
                    href={promiseHref(promise.slug)}
                    title={promise.title}
                    subject={promise.subject.short_name ?? promise.subject.name}
                    verdict={promiseVerdictKey(promise)}
                    category={promise.category && { label: promise.category.label }}
                    imageUrl={categoryImageUrl(promise.category?.slug)}
                    headingLevel="h2"
                  />
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <div className="mx-auto mt-8 max-w-[520px]">
                <Pagination page={Math.min(filters.page, pages)} totalPages={pages} onChange={goToPage} />
                <p className="mt-3 text-center text-[13px] text-muted">
                  Zobrazené {first}–{Math.min(first + data.items.length - 1, data.total)} z {data.total}
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

type Resource<T> = { status: 'loading' | 'success' | 'error'; data?: T }

/** Filter chips in the Figma order and wording; options from the API and the constants. */
function useFilterDefinitions(
  subjects: Resource<{ slug: string; name: string; short_name: string | null }[]>,
  categories: Resource<{ slug: string; label: string; tagline: string | null }[]>,
): FilterDefinition[] {
  const note = (resource: Resource<unknown>) => (resource.status === 'error' ? errorNote : resource.status === 'loading' ? loadingNote : undefined)
  const subjectOptions: FilterOption[] = (subjects.data ?? []).map(subject => ({ value: subject.slug, label: subject.short_name ?? subject.name, hint: subject.short_name ? subject.name : undefined }))
  const categoryOptions: FilterOption[] = (categories.data ?? []).map(category => ({ value: category.slug, label: category.label, hint: category.tagline ?? undefined }))
  return [
    { key: 'subject', chip: 'Kto sľúbil', title: 'Kto sľúbil?', allLabel: 'Všetky strany', options: subjectOptions, note: note(subjects) },
    { key: 'category', chip: 'Téma', title: 'Aká téma?', allLabel: 'Všetky témy', options: categoryOptions, note: note(categories) },
    {
      key: 'verdict',
      chip: 'Výsledok',
      title: 'Ako sa plní?',
      allLabel: 'Všetky výsledky',
      options: verdictList.map(verdict => ({ value: verdict.key, label: verdict.label, hint: verdict.description, dotClass: verdict.solidBgClass })),
    },
    { key: 'type', chip: 'Typ sľubu', title: 'Aký typ sľubu?', allLabel: 'Všetky typy', options: promiseTypeList.map(type => ({ value: type.key, label: type.label })) },
  ]
}
