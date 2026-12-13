import { ArrowRightIcon, BookOpenIcon } from '@heroicons/react/20/solid'
import type { GlossaryTermOut } from '../../api/types'
import { cx } from '../../lib/cx'
import { pageHref } from '../../nav'

/** Figma Detail: "Nerozumieš nejakému slovu?" – glossary terms found in this promise. */
export function GlossaryHelp({ terms, className }: { terms: GlossaryTermOut[]; className?: string }) {
  return (
    <section aria-labelledby="glossary-help" className={cx('rounded-3xl bg-sun-soft p-5', className)}>
      <div className="flex items-center gap-2">
        <BookOpenIcon aria-hidden="true" className="size-5 text-sun-ink" />
        <h2 id="glossary-help" className="text-base font-bold text-ink">
          Nerozumieš nejakému slovu?
        </h2>
      </div>
      <p className="mt-1 text-sm text-ink/70">{terms.length > 0 ? 'Tieto pojmy z tohto sľubu vysvetľujeme v slovníku.' : 'Všetky pojmy nájdeš v slovníku.'}</p>
      {terms.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {terms.map(term => (
            <li key={term.slug}>
              <a
                href={`${pageHref('glossary')}/${encodeURIComponent(term.slug)}`}
                title={term.short}
                className="inline-flex h-10 items-center rounded-full bg-white px-4 text-sm font-semibold text-ink shadow-sm ring-1 ring-transparent transition hover:ring-brand/40"
              >
                {term.name}
              </a>
            </li>
          ))}
        </ul>
      )}
      <a href={pageHref('glossary')} className="mt-2 inline-flex h-10 items-center gap-1 rounded-full px-1 text-sm font-semibold text-sun-deep hover:underline">
        Celý slovník
        <ArrowRightIcon aria-hidden="true" className="size-4" />
      </a>
    </section>
  )
}
