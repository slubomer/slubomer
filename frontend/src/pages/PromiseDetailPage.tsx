import { useEffect } from 'react'
import { ChevronRightIcon, FlagIcon } from '@heroicons/react/20/solid'
import { api as defaultApi, type SlubomerApi } from '../api/endpoints'
import { ButtonLink } from '../components/ui/Button'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { useApiResource } from '../hooks/useApiResource'
import { termsInTexts } from '../lib/promiseDetail'
import { listLocation, promiseFeedbackHref } from '../nav'
import { DetailHeader } from './promise/DetailHeader'
import { EvidenceList } from './promise/EvidenceList'
import { ExpertComments } from './promise/ExpertComments'
import { GlossaryHelp } from './promise/GlossaryHelp'
import { PromiseQuote } from './promise/PromiseQuote'
import { VerdictPanel } from './promise/VerdictPanel'

export type PromiseDetailApi = Pick<SlubomerApi, 'getPromise' | 'listGlossaryTerms'>

/** Figma desktop grid: quote + evidence on the left, verdict + glossary + feedback on the right. */
const grid =
  "desktop-container lg:mt-7 lg:grid lg:grid-cols-[minmax(0,790px)_minmax(320px,450px)] lg:gap-6 lg:[grid-template-areas:'quote_verdict'_'evidence_verdict'_'evidence_glossary'_'comments_feedback'] lg:items-start"

/** F-07: promise detail (Figma screen "Detail") – verdict, quote, evidence, glossary, feedback link. */
export function PromiseDetailPage({ slug, api = defaultApi }: { slug: string; api?: PromiseDetailApi }) {
  const promise = useApiResource(signal => api.getPromise(slug, { signal }), [api, slug])
  // The glossary only adds help; the page works without it.
  const glossary = useApiResource(signal => api.listGlossaryTerms({ signal }), [api])

  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [slug])

  const backHref = listLocation()

  if (promise.status === 'loading') return <LoadingState title="Načítavam sľub…" className="desktop-container mx-5 mt-6 lg:mx-auto" />
  if (promise.status === 'error') {
    return (
      <div className="desktop-container mt-6 px-5 lg:px-0">
        <ErrorState
          title={promise.error.isNotFound ? 'Sľub sa nenašiel' : undefined}
          message={promise.error.isNotFound ? 'Možno bol odstránený alebo je odkaz nesprávny.' : promise.error.message}
          onRetry={promise.error.isRetryable ? promise.reload : undefined}
        />
        <ButtonLink href={backHref} variant="secondary" fullWidth className="mt-4">
          Späť na sľuby
        </ButtonLink>
      </div>
    )
  }

  const data = promise.data
  const terms = glossary.status === 'success' ? termsInTexts(glossary.data, data.title, data.quote ?? data.description, data.verdict?.explanation) : []

  return (
    <article aria-labelledby="promise-title">
      <DetailHeader promise={data} backHref={backHref} />
      <div className={grid}>
        <VerdictPanel promise={data} className="relative mx-5 -mt-8 lg:mx-0 lg:mt-0 lg:[grid-area:verdict]" />
        <PromiseQuote promise={data} className="mt-8 px-5 lg:mt-0 lg:px-0 lg:[grid-area:quote]" />
        <EvidenceList evidence={data.evidence} className="mt-8 px-5 lg:mt-0 lg:px-0 lg:[grid-area:evidence]" />
        <GlossaryHelp terms={terms} className="mx-5 mt-8 lg:mx-0 lg:mt-0 lg:[grid-area:glossary]" />
        <ExpertComments comments={data.comments ?? []} className="mt-8 px-5 lg:mt-0 lg:px-0 lg:[grid-area:comments]" />
        <div className="mt-8 px-5 lg:mt-0 lg:px-0 lg:[grid-area:feedback]">
          <a
            href={promiseFeedbackHref(data.slug)}
            className="flex w-full items-center gap-3.5 rounded-3xl bg-white p-4 text-left ring-1 ring-line transition hover:ring-brand/40"
          >
            <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-coral-soft text-coral-ink">
              <FlagIcon className="size-6" />
            </span>
            <span className="flex-1">
              <span className="block text-base font-bold text-ink">Nesúhlasíš s výsledkom?</span>
              <span className="block text-[13px] text-muted">Daj nám vedieť, skontrolujeme to.</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 text-muted" />
          </a>
        </div>
      </div>
    </article>
  )
}
