import { useMemo, useRef, useState } from 'react'
import { api as defaultApi, type SlubomerApi } from '../api/endpoints'
import type { GlossaryTermOut } from '../api/types'
import { GlossaryLetterList, pluralTerms } from '../components/glossary/GlossaryLetterList'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { SearchInput } from '../components/ui/SearchInput'
import { useApiResource } from '../hooks/useApiResource'
import { useLocationHash } from '../hooks/useLocationHash'
import { groupByInitial } from '../lib/glossaryAlphabet'
import { cleanSearchQuery, matchesAllWords, SEARCH_MAX_LENGTH } from '../lib/search'
import { glossarySlugFromHash, glossaryTermHref, navigate, pageHref } from '../nav'
import { GlossaryTermDialog } from './glossary/GlossaryTermDialog'

export type GlossaryApi = Pick<SlubomerApi, 'listGlossaryTerms'>

/** What a visitor can read about a term, so the search finds it by any of it (the stems are internal patterns). */
const searchText = (term: GlossaryTermOut) => [term.name, term.short, term.long, term.example, term.source_name].filter(Boolean).join(' \n ')

/**
 * "Slovník" (`#/slovnik`): every term in alphabetical order under an A–Z index, searchable.
 * A term opens in a dialog at its own address, `#/slovnik/<slug>`, so the promise page and
 * shared links open it directly, and Back closes it.
 */
export function GlossaryPage({ api = defaultApi }: { api?: GlossaryApi }) {
  const slug = glossarySlugFromHash(useLocationHash())
  const glossary = useApiResource(signal => api.listGlossaryTerms({ signal }), [api])
  const [query, setQuery] = useState('')
  const q = cleanSearchQuery(query)

  // Sorted the same way as the list, so "previous / next" in the dialog follows what's on screen.
  const all = useMemo(() => (glossary.data ? groupByInitial(glossary.data).flatMap(group => group.terms) : []), [glossary.data])
  const found = useMemo(() => (q ? all.filter(term => matchesAllWords(searchText(term), q)) : all), [all, q])
  const items = useMemo(() => found.map(term => ({ key: term.slug, name: term.name, short: term.short, href: glossaryTermHref(term.slug) })), [found])

  // Opened from this list: closing goes Back (to the list, where it was). Opened from elsewhere
  // (a promise page, a shared link): closing replaces the address with the list.
  const openedHere = useRef(false)
  const close = () => {
    if (openedHere.current) {
      openedHere.current = false
      window.history.back()
    } else {
      navigate(pageHref('glossary'), { replace: true })
    }
  }

  const order = slug !== null && found.some(term => term.slug === slug) ? found : all
  const at = order.findIndex(term => term.slug === slug)

  return (
    <>
      <PageHeader title="Slovník" subtitle="Politické pojmy vysvetlené jednoducho, bez odborných rečí." />
      <div className="desktop-container px-5 lg:mt-8 lg:px-0">
        {glossary.status === 'loading' ? (
          <LoadingState title="Načítavam slovník…" className="mt-4" />
        ) : glossary.status === 'error' ? (
          <ErrorState className="mt-4" message={glossary.error.message} onRetry={glossary.error.isRetryable ? glossary.reload : undefined} />
        ) : (
          <>
            <SearchInput value={query} onChange={setQuery} label="Hľadať pojem" placeholder="Napr. rozpočet, DPH, poslanec" maxLength={SEARCH_MAX_LENGTH} />
            <p role="status" className="mt-4 text-sm text-muted">
              {q ? `Nájdené: ${pluralTerms(found.length)}` : `V slovníku je ${pluralTerms(found.length)}`}
            </p>
            {items.length > 0 ? (
              <GlossaryLetterList items={items} onOpen={() => (openedHere.current = true)} stickyClassName="top-0 lg:top-20" bleed={['-mx-5 lg:mx-0', 'px-5 lg:px-0']} />
            ) : (
              <p className="mt-4 rounded-3xl bg-white px-5 py-8 text-center text-muted ring-1 ring-line">
                {q ? 'Hľadanému textu nezodpovedá žiadny pojem.' : 'Slovník je zatiaľ prázdny.'}
              </p>
            )}
          </>
        )}
      </div>

      {glossary.status === 'success' && slug !== null && (
        <GlossaryTermDialog
          term={order[at] ?? null}
          previous={at > 0 ? order[at - 1] : undefined}
          next={at >= 0 ? order[at + 1] : undefined}
          onClose={close}
          onShow={next => navigate(glossaryTermHref(next), { replace: true })}
        />
      )}
    </>
  )
}
