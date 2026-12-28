import { useEffect, useRef } from 'react'
import { ArrowLeftIcon, ArrowRightIcon, ArrowTopRightOnSquareIcon } from '@heroicons/react/20/solid'
import type { GlossaryTermOut } from '../../api/types'
import { Button } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'

/** Only web addresses become links; anything else (e.g. `javascript:`) is never put in an href. */
function webLink(url: string | null): { href: string; host: string } | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? { href: parsed.href, host: parsed.hostname.replace(/^www\./, '') } : null
  } catch {
    return null
  }
}

function SectionHeading({ children }: { children: string }) {
  return <h3 className="text-xs font-bold tracking-wide text-muted uppercase">{children}</h3>
}

export type GlossaryTermDialogProps = {
  /** The term to explain, or null when the address names a term that isn't in the glossary. */
  term: GlossaryTermOut | null
  previous?: GlossaryTermOut
  next?: GlossaryTermOut
  onClose: () => void
  /** Shows another term in the same dialog (the previous or next one in the list). */
  onShow: (slug: string) => void
}

/**
 * One term of the public glossary, in a dialog centered on every screen and only as tall as its text: the short explanation first, then everything the
 * backend has for it – the longer explanation, an example and the source with its link. Stepping
 * to the previous or next term keeps the dialog open, so the glossary can be read like a book.
 */
export function GlossaryTermDialog({ term, previous, next, onClose, onShow }: GlossaryTermDialogProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  // A new term starts at its top.
  useEffect(() => {
    const panel = bodyRef.current?.closest('[role="dialog"]')
    if (panel) panel.scrollTop = 0
  }, [term?.slug])

  if (!term) {
    return (
      <Sheet open onClose={onClose} title="Pojem sa nenašiel" variant="dialog">
        <p className="text-[15px] text-muted">Taký pojem v slovníku nemáme. Možno bol premenovaný alebo je odkaz nesprávny.</p>
        <Button onClick={onClose} fullWidth className="mt-6">
          Zobraziť celý slovník
        </Button>
      </Sheet>
    )
  }

  const link = webLink(term.wiki_url)
  const source = term.source_name?.trim() || link?.host

  return (
    <Sheet open onClose={onClose} title={term.name} variant="dialog">
      <div ref={bodyRef} className="space-y-6">
        <p className="text-[17px] leading-relaxed text-ink">{term.short}</p>

        {term.long && (
          <section className="space-y-2">
            <SectionHeading>Podrobnejšie</SectionHeading>
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink/85">{term.long}</p>
          </section>
        )}

        {term.example && (
          <figure className="rounded-2xl bg-sun-soft p-4">
            <figcaption className="text-xs font-bold tracking-wide text-sun-deep uppercase">Príklad</figcaption>
            <blockquote className="mt-1.5 text-[15px] leading-relaxed text-ink">{term.example}</blockquote>
          </figure>
        )}

        {source && (
          <section className="space-y-2">
            <SectionHeading>Zdroj</SectionHeading>
            {link ? (
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-baseline gap-1.5 text-[15px] font-semibold text-brand underline underline-offset-4 hover:text-brand-deep"
              >
                {source}
                <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4 shrink-0 self-center" />
                <span className="sr-only">(otvorí sa v novom okne)</span>
              </a>
            ) : (
              <p className="text-[15px] text-ink">{source}</p>
            )}
          </section>
        )}

        {(previous || next) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
            {previous && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeftIcon />}
                onClick={() => onShow(previous.slug)}
                aria-label={`Predchádzajúci pojem: ${previous.name}`}
                className="max-w-full px-4"
              >
                <span className="truncate">{previous.name}</span>
              </Button>
            )}
            {next && (
              <Button
                variant="outline"
                size="sm"
                rightIcon={<ArrowRightIcon />}
                onClick={() => onShow(next.slug)}
                aria-label={`Ďalší pojem: ${next.name}`}
                className="max-w-full px-4"
              >
                <span className="truncate">{next.name}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
