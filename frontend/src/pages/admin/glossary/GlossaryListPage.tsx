import { useEffect, useMemo } from 'react'
import { PlusIcon } from '@heroicons/react/20/solid'
import { GlossaryLetterList, pluralTerms } from '../../../components/glossary/GlossaryLetterList'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Notice } from '../../../components/ui/Notice'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { useDebouncedSearch } from '../../../hooks/useDebouncedSearch'
import { useLocationHash } from '../../../hooks/useLocationHash'
import { SEARCH_MAX_LENGTH } from '../../../lib/search'
import { navigate } from '../../../nav'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useFlash } from '../flash'
import { useAdminResource } from '../useAdminResource'
import {
  adminGlossaryHref,
  emptyAdminGlossaryFilters,
  filterGlossaryByFill,
  glossaryFillFields,
  glossaryTermHref,
  hasActiveGlossaryFillFilters,
  newGlossaryTermHref,
  parseAdminGlossaryFilters,
  rememberAdminGlossaryList,
  rememberOpenedTerm,
  searchGlossary,
  takeOpenedTerm,
  type AdminGlossaryFilters,
  type FilledFilter,
} from './glossaryRoutes'

/** `#/admin/slovnik` – the glossary terms the public promise page highlights (F-16). The whole team may edit them. */
export function GlossaryListPage({ searchDelayMs = 300 }: { searchDelayMs?: number }) {
  const hash = useLocationHash()
  const filters = useMemo(() => parseAdminGlossaryFilters(hash), [hash])
  useEffect(() => rememberAdminGlossaryList(hash), [hash])
  const [flash] = useFlash()
  const terms = useAdminResource((api, signal) => api.listGlossaryTerms({ signal }))
  const update = (patch: Partial<AdminGlossaryFilters>, options?: { replace?: boolean }) => navigate(adminGlossaryHref({ ...filters, ...patch }), options)
  const [query, setQuery] = useDebouncedSearch(filters.q, text => update({ q: text }, { replace: true }), searchDelayMs)

  const found = useMemo(() => (terms.data ? filterGlossaryByFill(searchGlossary(terms.data, filters.q), filters) : []), [terms.data, filters])
  // How many terms have each part filled in, shown in the filter options.
  const filledCounts = useMemo(
    () => Object.fromEntries(glossaryFillFields.map(field => [field.key, (terms.data ?? []).filter(field.has).length])),
    [terms.data],
  )
  const total = terms.data?.length ?? 0
  const filtering = filters.q !== '' || hasActiveGlossaryFillFilters(filters)
  const items = useMemo(() => found.map(term => ({ key: term.id, name: term.name, short: term.short, href: glossaryTermHref(term.id) })), [found])

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminPageTitle title="Slovník pojmov">Pojmy, ktoré sa na stránke sľubu zvýraznia a vysvetlia.</AdminPageTitle>
        </div>
        <ButtonLink href={newGlossaryTermHref} leftIcon={<PlusIcon />} size="sm" className="px-5">
          Pridať pojem
        </ButtonLink>
      </div>

      {flash && (
        <Notice tone="success" role="status" className="mt-6">
          {flash}
        </Notice>
      )}

      <div className="mt-8 flex flex-col gap-4">
        <SearchInput value={query} onChange={setQuery} label="Hľadať pojem" placeholder="Pojem, vysvetlenie alebo zdroj" maxLength={SEARCH_MAX_LENGTH} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {glossaryFillFields.map(field => {
            const options: SelectOption<FilledFilter>[] = [
              { value: '', label: 'Všetky' },
              { value: 'ano', label: `Vyplnené${terms.data ? ` (${filledCounts[field.key]})` : ''}` },
              { value: 'nie', label: `Chýba${terms.data ? ` (${total - filledCounts[field.key]})` : ''}` },
            ]
            return <Select key={field.key} label={field.label} options={options} value={filters[field.key]} onChange={value => update({ [field.key]: value })} />
          })}
        </div>
      </div>

      <AdminResource resource={terms} loadingTitle="Načítavam slovník…" errorTitle="Slovník sa nepodarilo načítať">
        {() => (
          <>
            <div className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-sm text-muted">
                {filtering ? `Nájdené: ${pluralTerms(found.length)} z ${total}` : `V slovníku je ${pluralTerms(found.length)}`}
              </p>
              {filtering && (
                <Button variant="ghost" size="sm" onClick={() => navigate(adminGlossaryHref(emptyAdminGlossaryFilters))}>
                  Zrušiť filtre
                </Button>
              )}
            </div>
            {items.length > 0 ? (
              <GlossaryLetterList
                items={items}
                onOpen={key => rememberOpenedTerm(Number(key))}
                takeReturnKey={takeOpenedTerm}
                bleed={['-mx-5 lg:-mx-12', 'px-5 lg:px-12']}
              />
            ) : (
              <p className="mt-4 rounded-3xl bg-white px-5 py-8 text-center text-muted ring-1 ring-line">
                {filtering ? 'Hľadaniu a filtrom nezodpovedá žiadny pojem.' : 'Slovník je zatiaľ prázdny.'}
              </p>
            )}
          </>
        )}
      </AdminResource>
    </>
  )
}
