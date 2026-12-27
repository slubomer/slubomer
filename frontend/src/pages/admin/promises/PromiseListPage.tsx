import { useEffect, useMemo, useRef } from 'react'
import {
  ArrowUpTrayIcon,
  PlusIcon,
  SparklesIcon,
} from '@heroicons/react/20/solid'
import type { PromiseAdminItem, PromiseState } from '../../../api/admin'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Badge } from '../../../components/ui/Badge'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Checkbox } from '../../../components/ui/Checkbox'
import { DataTable, type DataTableColumn } from '../../../components/ui/DataTable'
import { PageSizeSelect } from '../../../components/ui/PageSizeSelect'
import { Pagination } from '../../../components/ui/Pagination'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { promiseStateList, promiseStates } from '../../../constants/promiseStates'
import { promiseTypeList } from '../../../constants/promiseTypes'
import { useDebouncedSearch } from '../../../hooks/useDebouncedSearch'
import { useLocationHash } from '../../../hooks/useLocationHash'
import { formatDateTime } from '../../../lib/dates'
import { totalPages } from '../../../lib/pagination'
import { pluralPromises } from '../../../lib/stats'
import { navigate } from '../../../nav'
import { canEditPromises } from '../adminAccess'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useAdminResource } from '../useAdminResource'
import {
  adminPageSizeOptions,
  adminPromiseHref,
  adminPromisesHref,
  emptyAdminPromiseFilters,
  hasActiveAdminPromiseFilters,
  importPromisesHref,
  newPromiseHref,
  parseAdminPromiseFilters,
  rememberAdminPromisesList,
  loadAdminPromises,
  type AdminPromiseFilters,
} from './promiseRoutes'

const typeLabels = Object.fromEntries(promiseTypeList.map(type => [type.key, type.label]))

const columns: DataTableColumn<PromiseAdminItem>[] = [
  {
    key: 'title',
    header: 'Sľub',
    primary: true,
    className: 'min-w-[260px]',
    cell: promise => (
      <>
        <a href={adminPromiseHref(promise.id)} className="font-semibold text-ink underline-offset-4 hover:text-brand hover:underline">
          {promise.title}
        </a>
        {promise.ai_generated && (
          <span className="mt-1 flex items-center gap-1 text-[13px] text-muted">
            <SparklesIcon aria-hidden="true" className="size-4 text-lilac" />
            Návrh od AI
          </span>
        )}
      </>
    ),
  },
  { key: 'subject', header: 'Subjekt', cell: promise => promise.subject.short_name ?? promise.subject.name },
  {
    key: 'category',
    header: 'Kategória',
    cell: promise => promise.category?.label ?? <span className="text-muted">Bez kategórie</span>,
  },
  { key: 'type', header: 'Typ', cell: promise => (promise.type ? typeLabels[promise.type] : <span className="text-muted">Neurčený</span>) },
  { key: 'state', header: 'Stav', cell: promise => <Badge tone={promiseStates[promise.state].tone}>{promiseStates[promise.state].label}</Badge> },
  { key: 'created', header: 'Pridaný', cell: promise => <span className="text-sm whitespace-nowrap">{formatDateTime(promise.created_at)}</span> },
]

/** `#/admin/sluby` – every promise including drafts and rejected ones (Figma 15 "Správa sľubov"). */
export function PromiseListPage({ searchDelayMs = 300 }: { searchDelayMs?: number }) {
  const user = useCurrentUser()
  const hash = useLocationHash()
  const filters = useMemo(() => parseAdminPromiseFilters(hash), [hash])
  const filtersKey = adminPromisesHref(filters)
  useEffect(() => rememberAdminPromisesList(hash), [hash])

  const results = useAdminResource((api, signal) => loadAdminPromises(api, filters, signal), [filtersKey], { keepPreviousData: true })
  const subjects = useAdminResource((api, signal) => api.listSubjects({ signal }))
  const categories = useAdminResource((api, signal) => api.listCategories({ signal }))

  /** Any filter change starts again from page 1. */
  const update = (patch: Partial<AdminPromiseFilters>, options?: { replace?: boolean }) => navigate(adminPromisesHref({ ...filters, page: 1, ...patch }), options)
  const [query, setQuery] = useDebouncedSearch(filters.q, text => update({ q: text }, { replace: true }), searchDelayMs)

  const pages = results.data && filters.size !== 'all' ? totalPages(results.data.total, filters.size) : 1
  // A page past the end (e.g. after narrowing the filters elsewhere) goes to the last one.
  useEffect(() => {
    if (results.status === 'success' && results.data.total > 0 && filters.page > pages) navigate(adminPromisesHref({ ...filters, page: pages }), { replace: true })
  }, [results.status, results.data, filters, pages])

  const listTop = useRef<HTMLDivElement>(null)
  const goToPage = (page: number) => {
    navigate(adminPromisesHref({ ...filters, page }))
    listTop.current?.scrollIntoView?.({ block: 'start' })
  }
  const clearAll = () => {
    setQuery('')
    // The chosen page size stays.
    navigate(adminPromisesHref({ ...emptyAdminPromiseFilters, size: filters.size }))
  }

  const subjectOptions = [{ value: '', label: 'Všetky subjekty' }, ...(subjects.data ?? []).map(subject => ({ value: subject.slug, label: subject.short_name ?? subject.name }))]
  const categoryOptions = [{ value: '', label: 'Všetky kategórie' }, ...(categories.data ?? []).map(category => ({ value: category.slug, label: category.label }))]
  const stateOptions: SelectOption<PromiseState | ''>[] = [{ value: '', label: 'Všetky stavy' }, ...promiseStateList.map(state => ({ value: state.key, label: state.label }))]

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminPageTitle title="Správa sľubov">Návrhy z volebných programov, ich kontrola, schválenie a história zmien.</AdminPageTitle>
        </div>
        {canEditPromises(user) && (
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink
                  href={importPromisesHref}
                  leftIcon={<ArrowUpTrayIcon />}
                  variant="outline"
                  size="sm"
              >
                Importovať sľuby
              </ButtonLink>

              <ButtonLink
                  href={newPromiseHref}
                  leftIcon={<PlusIcon />}
                  size="sm"
                  className="px-5"
              >
                Pridať sľub
              </ButtonLink>
            </div>
        )}
      </div>

      <div className="mt-8 flex flex-col gap-4">
        <SearchInput value={query} onChange={setQuery} label="Hľadať sľub" placeholder="Názov alebo text sľubu" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Select label="Subjekt" options={subjectOptions} value={filters.subject} onChange={subject => update({ subject })} />
          <Select
            label="Kategória"
            options={categoryOptions}
            value={filters.withoutCategory ? '' : filters.category}
            onChange={category => update({ category })}
            disabled={filters.withoutCategory}
          />
          <Select label="Stav" options={stateOptions} value={filters.state} onChange={state => update({ state })} />
        </div>
        <Checkbox label="Len sľuby bez kategórie" checked={filters.withoutCategory} onChange={withoutCategory => update({ withoutCategory, category: '' })} />
      </div>

      <div ref={listTop} className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-3 scroll-mt-24">
        <p role="status" className="text-sm text-muted">
          {results.data ? `Nájdené: ${pluralPromises(results.data.total)}` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {hasActiveAdminPromiseFilters(filters) && (
            <Button variant="ghost" size="sm" onClick={clearAll}>
              Zrušiť filtre
            </Button>
          )}
          <PageSizeSelect value={filters.size} options={adminPageSizeOptions} onChange={size => update({ size })} />
        </div>
      </div>

      <div className="mt-3">
        <AdminResource resource={results} loadingTitle="Načítavam sľuby…" errorTitle="Sľuby sa nepodarilo načítať">
          {page => (
            <>
              <DataTable
                caption="Sľuby v redakcii"
                columns={columns}
                rows={page.items}
                rowKey={promise => promise.id}
                emptyText={hasActiveAdminPromiseFilters(filters) ? 'Žiadny sľub nezodpovedá filtrom.' : 'Zatiaľ tu nie je žiadny sľub.'}
                minWidth="960px"
                stackOnMobile
                busy={results.status === 'loading'}
              />
              <Pagination page={Math.min(filters.page, pages)} totalPages={pages} onChange={goToPage} centered className="mt-6" />
            </>
          )}
        </AdminResource>
      </div>
    </>
  )
}
