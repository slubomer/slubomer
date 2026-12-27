import { useEffect, useMemo, useRef } from 'react'
import type { VerdictQueueItem, VerdictQueueSort } from '../../../api/admin'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { DataTable, type DataTableColumn } from '../../../components/ui/DataTable'
import { Notice } from '../../../components/ui/Notice'
import { PageSizeSelect } from '../../../components/ui/PageSizeSelect'
import { Pagination } from '../../../components/ui/Pagination'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { verdictStates } from '../../../constants/promiseStates'
import { useDebouncedSearch } from '../../../hooks/useDebouncedSearch'
import { useLocationHash } from '../../../hooks/useLocationHash'
import { cx } from '../../../lib/cx'
import { formatDateTime } from '../../../lib/dates'
import { totalPages } from '../../../lib/pagination'
import { navigate } from '../../../nav'
import { canVerifyVerdicts } from '../adminAccess'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useFlash } from '../flash'
import { adminPageSizeOptions } from '../promises/promiseRoutes'
import { useAdminResource } from '../useAdminResource'
import { SEARCH_MAX_LENGTH } from './verdictSearch'
import { VerdictAuthorship, VerdictValueBadge, verdictValueLabel } from './VerdictLabels'
import {
  adminVerdictHref,
  adminVerdictsHref,
  emptyAdminVerdictFilters,
  hasActiveAdminVerdictFilters,
  loadAdminVerdicts,
  parseAdminVerdictFilters,
  queueVerdictValues,
  rememberAdminVerdictsList,
  type AdminVerdictFilters,
  type VerifiedFilter,
} from './verdictRoutes'

const columns: DataTableColumn<VerdictQueueItem>[] = [
  {
    key: 'promise',
    header: 'Sľub',
    primary: true,
    className: 'min-w-[260px]',
    cell: item => (
      <a href={adminVerdictHref(item.promise.id)} className="font-semibold text-ink underline-offset-4 hover:text-brand hover:underline">
        {item.promise.title}
      </a>
    ),
  },
  { key: 'subject', header: 'Subjekt', cell: item => item.promise.subject.short_name ?? item.promise.subject.name },
  { key: 'value', header: 'Verdikt', cell: item => <VerdictValueBadge value={item.value} /> },
  { key: 'state', header: 'Stav verdiktu', cell: item => <Badge tone={verdictStates[item.state].tone}>{verdictStates[item.state].label}</Badge> },
  { key: 'review', header: 'Hodnotenie', cell: item => <VerdictAuthorship verdict={item} variant="compact" /> },
  // Centred on wide screens; the phone cards keep every value left-aligned.
  { key: 'published', header: 'Zverejnený', className: 'text-center', cell: item => <PublishedMark publishedAt={item.published_at} /> },
]

const mark = 'inline-flex h-7 items-center rounded-full px-3 text-sm font-semibold'

/** A green "Áno" for a public verdict (its date on hover), a red "Nie" for one the public does not see. */
function PublishedMark({ publishedAt }: { publishedAt: string | null }) {
  if (!publishedAt) return <span className={cx(mark, 'bg-coral-soft text-coral-ink')}>Nie</span>
  return (
    <span title={`Zverejnený ${formatDateTime(publishedAt)}`} className={cx(mark, 'bg-leaf-soft text-leaf-ink')}>
      Áno
    </span>
  )
}

const verifiedOptions: SelectOption<VerifiedFilter>[] = [
  { value: 'nie', label: 'Čakajú na overenie' },
  { value: 'ano', label: 'Overené politológom' },
  { value: 'vsetky', label: 'Všetky' },
]
const valueOptions: SelectOption<AdminVerdictFilters['value']>[] = [
  { value: '', label: 'Všetky verdikty' },
  ...queueVerdictValues.map(value => ({ value, label: verdictValueLabel(value) })),
]
const stateOptions: SelectOption<AdminVerdictFilters['state']>[] = [
  { value: '', label: 'Zverejnené aj návrhy' },
  { value: 'publikovany', label: verdictStates.publikovany.label },
  { value: 'navrh', label: verdictStates.navrh.label },
]
const sortOptions: SelectOption<VerdictQueueSort>[] = [
  { value: 'oldest', label: 'Najstaršie prvé' },
  { value: 'confidence', label: 'Najmenej istá AI prvá' },
]

/** Slovak plural of verdicts: 1 verdikt, 2 verdikty, 5 verdiktov. */
export function pluralVerdicts(count: number): string {
  const word = count === 1 ? 'verdikt' : count >= 2 && count <= 4 ? 'verdikty' : 'verdiktov'
  return `${count} ${word}`
}

/** `#/admin/overovanie` – the current verdict of each promise, by default those not verified yet (Figma 04 POLITOLÓG). */
export function VerdictListPage({ searchDelayMs = 300 }: { searchDelayMs?: number }) {
  const user = useCurrentUser()
  const hash = useLocationHash()
  const filters = useMemo(() => parseAdminVerdictFilters(hash), [hash])
  const filtersKey = adminVerdictsHref(filters)
  useEffect(() => rememberAdminVerdictsList(hash), [hash])
  const [flash] = useFlash()

  const results = useAdminResource((api, signal) => loadAdminVerdicts(api, filters, signal), [filtersKey], { keepPreviousData: true })
  const subjects = useAdminResource((api, signal) => api.listSubjects({ signal }))

  /** Any filter change starts again from page 1. */
  const update = (patch: Partial<AdminVerdictFilters>, options?: { replace?: boolean }) => navigate(adminVerdictsHref({ ...filters, page: 1, ...patch }), options)
  const [query, setQuery] = useDebouncedSearch(filters.q, text => update({ q: text }, { replace: true }), searchDelayMs)

  const pages = results.data && filters.size !== 'all' ? totalPages(results.data.total, filters.size) : 1
  // A page past the end (e.g. after the last verdict of a page was verified) goes to the last one.
  useEffect(() => {
    if (results.status === 'success' && results.data.total > 0 && filters.page > pages) navigate(adminVerdictsHref({ ...filters, page: pages }), { replace: true })
  }, [results.status, results.data, filters, pages])

  const listTop = useRef<HTMLDivElement>(null)
  const goToPage = (page: number) => {
    navigate(adminVerdictsHref({ ...filters, page }))
    listTop.current?.scrollIntoView?.({ block: 'start' })
  }
  const clearAll = () => {
    setQuery('')
    navigate(adminVerdictsHref({ ...emptyAdminVerdictFilters, sort: filters.sort, size: filters.size }))
  }

  const subjectOptions = [{ value: '', label: 'Všetky subjekty' }, ...(subjects.data ?? []).map(subject => ({ value: subject.slug, label: subject.short_name ?? subject.name }))]
  const waiting = filters.verified === 'nie'

  return (
    <>
      <AdminPageTitle title="Na overenie">
        Verdikty od AI sa zverejňujú hneď. Politológ ich skontroluje a potvrdí, alebo opraví hodnotu a odôvodnenie.
      </AdminPageTitle>

      {flash && (
        <Notice tone="success" role="status" className="mt-5">
          {flash}
        </Notice>
      )}
      {!canVerifyVerdicts(user) && (
        <Notice tone="info" className="mt-5">
          Verdikty overuje len politológ. Ty tu vidíš, čo ešte čaká na overenie.
        </Notice>
      )}

      <div className="mt-8 flex flex-col gap-4">
        <SearchInput value={query} onChange={setQuery} label="Hľadať verdikt" placeholder="Sľub, subjekt, verdikt, odôvodnenie…" maxLength={SEARCH_MAX_LENGTH} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {/* Named and ordered like the table columns (Sľub is the search box above, Zverejnený follows the verdict state). */}
          <Select label="Subjekt" options={subjectOptions} value={filters.subject} onChange={subject => update({ subject })} />
          <Select label="Verdikt" options={valueOptions} value={filters.value} onChange={value => update({ value })} />
          <Select label="Stav verdiktu" options={stateOptions} value={filters.state} onChange={state => update({ state })} />
          <Select label="Hodnotenie" options={verifiedOptions} value={filters.verified} onChange={verified => update({ verified })} />
          <Select label="Zoradiť" options={sortOptions} value={filters.sort} onChange={sort => update({ sort })} />
        </div>
      </div>

      <div ref={listTop} className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-3 scroll-mt-24">
        <p role="status" className="text-sm text-muted">
          {results.data ? `Nájdené: ${pluralVerdicts(results.data.total)}` : ''}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {hasActiveAdminVerdictFilters(filters) && (
            <Button variant="ghost" size="sm" onClick={clearAll}>
              Zrušiť filtre
            </Button>
          )}
          <PageSizeSelect value={filters.size} options={adminPageSizeOptions} onChange={size => update({ size })} />
        </div>
      </div>

      <div className="mt-3">
        <AdminResource resource={results} loadingTitle="Načítavam verdikty…" errorTitle="Verdikty sa nepodarilo načítať">
          {page => (
            <>
              <DataTable
                caption="Verdikty na overenie"
                columns={columns}
                rows={page.items}
                rowKey={item => item.id}
                emptyText={
                  hasActiveAdminVerdictFilters(filters)
                    ? 'Žiadny verdikt nezodpovedá filtrom.'
                    : waiting
                      ? 'Všetky verdikty sú overené. Nič nečaká na overenie.'
                      : 'Zatiaľ tu nie je žiadny verdikt.'
                }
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
