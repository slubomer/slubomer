import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRightIcon } from '@heroicons/react/20/solid'
import { GLOSSARY_LETTERS, groupByInitial, letterSectionId, type GlossaryLetter } from '../../lib/glossaryAlphabet'
import { cx } from '../../lib/cx'
import { pluralize } from '../../lib/plural'

export const pluralTerms = (count: number) => pluralize(count, ['pojem', 'pojmy', 'pojmov'])

/** One row of the list: the name links to `href` (the public explanation or the editor's form). */
export type GlossaryListItem = { key: string | number; name: string; short: string; href: string }

export type GlossaryLetterListProps = {
  /** The terms to show (already searched); the list sorts and groups them. */
  items: readonly GlossaryListItem[]
  /** Called when a row is opened, before the browser follows its link. */
  onOpen?: (key: GlossaryListItem['key']) => void
  /** Read once when the list appears: the row to scroll back to, focus and mark (e.g. the term just edited). */
  takeReturnKey?: () => GlossaryListItem['key'] | null
  /** Sticky offset of the index, e.g. `top-0 lg:top-20` under a sticky site header. */
  stickyClassName?: string
  /** Lets the index reach the screen edges past the page padding: `[nav margin, strip padding]`. */
  bleed?: [string, string]
}

const letterName = (letter: GlossaryLetter) => (letter === '#' ? 'Iné znaky' : `Písmeno ${letter}`)

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Slovník as a dictionary: the terms under their letters, with a sticky A–Z index above them –
 * one line across the list, which scrolls sideways on narrow screens. A letter jumps to its
 * section (and moves focus to its heading); while scrolling, the index marks the letter in view.
 * Letters without a term stay, greyed out, so the alphabet keeps its shape.
 * Used by the public `#/slovnik` and the editors' `#/admin/slovnik`.
 */
export function GlossaryLetterList({ items, onOpen, takeReturnKey, stickyClassName = 'top-0', bleed = ['-mx-5', 'px-5'] }: GlossaryLetterListProps) {
  const groups = useMemo(() => groupByInitial(items), [items])
  const indexRef = useRef<HTMLElement>(null)
  const lettersRef = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState<GlossaryLetter | null>(groups[0]?.letter ?? null)
  // After a jump, the chosen letter stays marked while its section is on screen, even when it
  // is too short to reach the top (the last letters).
  const pinned = useRef<GlossaryLetter | null>(null)
  const [returnedTo, setReturnedTo] = useState<GlossaryListItem['key'] | null>(null)
  const counts = useMemo(() => new Map(groups.map(group => [group.letter, group.terms.length])), [groups])

  const sectionOf = (letter: GlossaryLetter) => document.getElementById(letterSectionId(letter))
  const indexBottom = () => indexRef.current?.getBoundingClientRect().bottom ?? 0

  // Scroll spy: the active letter is the last section whose top has passed under the index.
  useEffect(() => {
    if (groups.length === 0) return
    let frame = 0
    const update = () => {
      frame = 0
      const pin = pinned.current && sectionOf(pinned.current)
      if (pin) {
        const box = pin.getBoundingClientRect()
        if (box.bottom > indexBottom() && box.top < window.innerHeight) return setActive(pinned.current)
        pinned.current = null
      }
      const line = indexBottom() + 24
      let current = groups[0].letter
      for (const group of groups) if ((sectionOf(group.letter)?.getBoundingClientRect().top ?? Infinity) <= line) current = group.letter
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [groups])

  // On a narrow screen the index scrolls sideways: keep the active letter in view.
  useEffect(() => {
    const strip = lettersRef.current
    const button = strip?.querySelector<HTMLElement>('[aria-current="true"]')
    if (strip && button && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2
  }, [active])

  // Coming back to the list (e.g. from a term's form): scroll to that term, focus and mark it.
  const takeReturnKeyRef = useRef(takeReturnKey)
  useEffect(() => {
    const key = takeReturnKeyRef.current?.() ?? null
    const link = key === null ? null : Array.from(document.querySelectorAll<HTMLElement>('[data-term-key]')).find(el => el.dataset.termKey === String(key))
    if (!link) return
    setReturnedTo(key)
    link.scrollIntoView?.({ block: 'center' })
    link.focus({ preventScroll: true })
  }, [])

  const jumpTo = (letter: GlossaryLetter) => {
    const section = sectionOf(letter)
    const index = indexRef.current
    if (!section) return
    pinned.current = letter
    setActive(letter)
    // Under the index (and under a sticky site header, which the index's own `top` already counts).
    const stuckAt = index ? parseFloat(getComputedStyle(index).top) || 0 : 0
    section.style.scrollMarginTop = `${stuckAt + (index?.offsetHeight ?? 0) + 16}px`
    section.scrollIntoView?.({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }

  if (groups.length === 0) return null

  return (
    <>
      <nav ref={indexRef} aria-label="Abeceda" className={cx('sticky z-10 mt-3 bg-paper/95 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-paper/80', stickyClassName, bleed[0])}>
        <ul
          ref={lettersRef}
          className={cx(
            'flex gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:justify-between md:gap-0.5 md:overflow-visible [&::-webkit-scrollbar]:hidden',
            bleed[1],
          )}
        >
          {GLOSSARY_LETTERS.map(letter => {
            const count = counts.get(letter) ?? 0
            if (letter === '#' && count === 0) return null
            const current = letter === active
            return (
              <li key={letter} className="shrink-0 md:min-w-0 md:flex-1 md:shrink">
                <button
                  type="button"
                  onClick={() => jumpTo(letter)}
                  disabled={count === 0}
                  aria-current={current ? 'true' : undefined}
                  aria-label={`${letterName(letter)}, ${count === 0 ? 'žiadny pojem' : pluralTerms(count)}`}
                  title={count === 0 ? 'Žiadny pojem' : pluralTerms(count)}
                  className={cx(
                    // Narrow: finger-sized letters in a row that scrolls. Wider: the row shares the width.
                    'grid h-10 min-w-10 place-items-center rounded-xl px-2 text-[15px] font-bold transition-colors',
                    'md:h-9 md:w-full md:min-w-0 md:px-0 md:text-sm xl:text-[15px]',
                    current ? 'bg-brand text-white shadow-brand' : 'text-ink enabled:hover:bg-mint enabled:hover:text-brand-deep',
                    'disabled:cursor-default disabled:font-medium disabled:text-muted/45',
                  )}
                >
                  {letter}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="mt-4 space-y-8">
        {groups.map(group => (
          <section key={group.letter} id={letterSectionId(group.letter)} aria-labelledby={`${letterSectionId(group.letter)}-nadpis`}>
            <h2
              id={`${letterSectionId(group.letter)}-nadpis`}
              tabIndex={-1}
              aria-label={`${letterName(group.letter)}, ${pluralTerms(group.terms.length)}`}
              className="flex items-baseline gap-3 rounded-lg px-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <span className="text-3xl leading-none font-extrabold text-brand">{group.letter}</span>
              <span className="text-sm font-medium text-muted">{pluralTerms(group.terms.length)}</span>
            </h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-3xl bg-white ring-1 ring-line">
              {group.terms.map(item => (
                <TermRow key={item.key} item={item} highlighted={item.key === returnedTo} onOpen={onOpen} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

/** One term: its name (the link, stretched over the whole row) and the short explanation. */
function TermRow({ item, highlighted, onOpen }: { item: GlossaryListItem; highlighted: boolean; onOpen?: (key: GlossaryListItem['key']) => void }) {
  return (
    <li
      className={cx(
        'group relative grid gap-1 px-5 py-3.5 transition-colors hover:bg-mint/50 sm:grid-cols-[minmax(9rem,15rem)_minmax(0,1fr)_auto] sm:items-baseline sm:gap-6 lg:px-6',
        highlighted && 'bg-mint/60',
      )}
    >
      <a
        href={item.href}
        data-term-key={item.key}
        onClick={() => onOpen?.(item.key)}
        className="font-semibold text-ink after:absolute after:inset-0 after:rounded-[inherit] group-hover:text-brand-deep focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-brand"
      >
        {item.name}
      </a>
      <p className="line-clamp-2 text-[15px] text-muted">{item.short}</p>
      <ChevronRightIcon aria-hidden="true" className="hidden size-5 self-center text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand sm:block" />
    </li>
  )
}
