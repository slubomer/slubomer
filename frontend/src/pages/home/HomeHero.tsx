import { useId, useState, type FormEvent } from 'react'
import { ArrowRightIcon, MagnifyingGlassIcon } from '@heroicons/react/20/solid'
import { useTypingText } from '../../hooks/useTypingText'

/** Topics typed into the search placeholder, one after another. */
export const placeholderTopics = ['Zdravotníctvo', 'Školstvo', 'Doprava', 'Verejná správa'] as const

/** Shown without animation (reduced motion, server render) and as the starting text. */
export const staticPlaceholder = 'Hľadaj sľub alebo tému'

/** Figma Home: hero with the main question and a promise search. */
export function HomeHero({ onSearch }: { onSearch: (query: string) => void }) {
  const [query, setQuery] = useState('')
  const inputId = useId()
  // The arrow button is available only once there is something to search for.
  const canSearch = query.trim().length > 0
  // The placeholder is only visible while the field is empty, so animate only then.
  const typed = useTypingText(placeholderTopics, query === '')
  const placeholder = typed === null ? staticPlaceholder : `${typed}|`

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (canSearch) onSearch(query.trim())
  }

  return (
    <section className="px-5 pt-1 lg:px-0 lg:pt-0">
      <div className="relative overflow-hidden rounded-[28px] bg-brand lg:rounded-none">
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-brand/55 via-brand/80 to-brand-deep" />
        <div className="desktop-container relative px-5 pt-10 pb-5 lg:min-h-[505px] lg:px-0 lg:pt-20 lg:pb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-sun" />
            Overené dôkazmi
          </span>
          <h1 className="mt-3 text-[32px] font-bold leading-[1.12] tracking-[-0.01em] text-white lg:text-5xl">
            Čo politici sľúbili?
            <br />
            <span className="text-sun">Čo z toho splnili?</span>
          </h1>
          <form
            role="search"
            onSubmit={submit}
            // Even 6 px padding around the button on every side and at every height;
            // its radius = outer radius (16 px) − padding (6 px) = 10 px.
            className="mt-5 flex h-14 items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 focus-within:ring-3 focus-within:ring-sun lg:mt-10 lg:h-[65px] lg:max-w-[812px]"
          >
            <label htmlFor={inputId} className="sr-only">
              Hľadať medzi sľubmi
            </label>
            <MagnifyingGlassIcon className="size-5 shrink-0 text-muted" />
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={placeholder}
              className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
            />
            <button
              type="submit"
              aria-label="Vyhľadať"
              disabled={!canSearch}
              className="flex aspect-square h-full shrink-0 items-center justify-center rounded-[10px] bg-brand text-white transition enabled:hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowRightIcon className="size-5" />
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
