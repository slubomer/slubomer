import { SparklesIcon } from '@heroicons/react/20/solid'
import type { PromiseDetail } from '../../api/types'
import { SectionTitle } from '../../components/ui/SectionTitle'

/** Figma Detail: "Čo presne sľúbili?" – verbatim quote from the programme with its source and page. */
export function PromiseQuote({ promise, className }: { promise: PromiseDetail; className?: string }) {
  const text = promise.quote ?? promise.description
  const source = [promise.document?.title, promise.page ? `strana ${promise.page}` : null].filter(Boolean).join(', ')
  return (
    <section className={className}>
      <SectionTitle>Čo presne sľúbili?</SectionTitle>
      <figure className="relative rounded-3xl bg-white p-5 ring-1 ring-line">
        <span aria-hidden="true" className="absolute -top-3 left-5 font-logo text-[56px] leading-none text-coral">
          “
        </span>
        <blockquote className="pt-3 text-lg font-semibold leading-snug text-ink">„{text}“</blockquote>
        {!promise.quote && <p className="mt-2 text-[13px] text-muted">Doslovná citácia z programu ešte nie je doplnená, zobrazujeme opis sľubu.</p>}
        <figcaption className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          {promise.ai_generated && (
            <span className="inline-flex items-center gap-1 rounded-full bg-lilac-soft px-2.5 py-1 text-xs font-semibold text-ink">
              <SparklesIcon aria-hidden="true" className="size-3.5 text-lilac" />
              Nájdené AI
            </span>
          )}
          {source || 'Zdroj sľubu zatiaľ nie je uvedený.'}
        </figcaption>
      </figure>
    </section>
  )
}
