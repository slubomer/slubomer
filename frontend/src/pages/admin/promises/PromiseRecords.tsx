import { ArrowTopRightOnSquareIcon, SparklesIcon } from '@heroicons/react/20/solid'
import type { EvidenceAdmin, VerdictAdmin } from '../../../api/admin'
import type { DocumentOut } from '../../../api/types'
import { toVerdictKey } from '../../../api/verdicts'
import { Badge } from '../../../components/ui/Badge'
import { VerdictBadge } from '../../../components/ui/VerdictBadge'
import { verdictStates } from '../../../constants/promiseStates'
import { formatDateTime } from '../../../lib/dates'
import { safeDocumentUrl } from '../documents/documentUtils'
import type { ReactNode } from 'react'

const evidenceRoles = { zdroj: 'Zdroj sľubu', podklad: 'Podklad verdiktu' } as const

function AiNote() {
  return (
    <span className="inline-flex items-center gap-1 text-[13px] text-muted">
      <SparklesIcon aria-hidden="true" className="size-4 text-lilac" />
      Návrh od AI
    </span>
  )
}

/** A document's title, as a link to the original when it has a web address. */
export function DocumentLink({
                                 document,
                             }: {
    document: DocumentOut
}) {
    const url = safeDocumentUrl(document.url)

    if (!url) {
        return <>{document.title}</>
    }

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-baseline gap-1 text-brand underline underline-offset-4"
        >
            {document.title}

            <ArrowTopRightOnSquareIcon
                aria-hidden="true"
                className="size-4 shrink-0 self-center"
            />

            <span className="sr-only">
                (otvorí sa v novom okne)
            </span>
        </a>
    )
}

function Empty({ children }: { children: string }) {
  return <p className="text-[15px] text-muted">{children}</p>
}

/** Evidence of a promise, with optional editorial actions. */
export function EvidenceList({
                                 items,
                                 renderAction,
                             }: {
    items: readonly EvidenceAdmin[]
    renderAction?: (item: EvidenceAdmin) => ReactNode
}) {
    if (items.length === 0) {
        return <Empty>Zatiaľ bez dôkazov.</Empty>
    }

    return (
        <ul className="flex flex-col gap-4">
            {items.map(item => (
                <li
                    key={item.id}
                    className="rounded-2xl bg-paper p-4"
                >
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-muted">
                        {evidenceRoles[item.role]}

                        {item.page && (
                            <span>
                                · strana {item.page}
                            </span>
                        )}

                        {item.ai_generated && <AiNote />}
                    </p>

                    <p className="mt-1 text-[15px] font-semibold">
                        <DocumentLink
                            document={item.document}
                        />
                    </p>

                    {item.quote && (
                        <blockquote className="mt-2 border-l-2 border-brand/40 pl-3 text-[15px] italic">
                            „{item.quote}“
                        </blockquote>
                    )}

                    {item.vote && (
                        <p className="mt-2 text-sm text-muted">
                            Hlasovanie: {item.vote.faza} – {item.vote.vysledok}.
                            Za strana {item.vote.strana_za} z {item.vote.clenov_strany},
                            spolu za {item.vote.celkom_za} z{' '}
                            {item.vote.pritomnych} prítomných.
                        </p>
                    )}

                    {renderAction?.(item)}
                </li>
            ))}
        </ul>
    )
}

/** Every verdict version, drafts included (newest first). */
export function VerdictList({ items }: { items: readonly VerdictAdmin[] }) {
  if (items.length === 0) return <Empty>Zatiaľ bez verdiktu.</Empty>
  return (
    <ol className="flex flex-col gap-4">
      {items.map(item => {
        const key = toVerdictKey(item.value)
        const state = verdictStates[item.state]
        return (
          <li key={item.id} className="rounded-2xl bg-paper p-4">
            <div className="flex flex-wrap items-center gap-2">
              {key ? <VerdictBadge verdict={key} size="sm" /> : <Badge tone="neutral">Nedostatok informácií</Badge>}
              <Badge tone={state.tone}>{state.label}</Badge>
              <span className="text-[13px] text-muted">verzia {item.version}</span>
              {item.ai_generated && <AiNote />}
            </div>
            <p className="mt-2 text-[15px]">{item.explanation}</p>
            <p className="mt-2 text-[13px] text-muted">
              {formatDateTime(item.created_at)}
              {item.confidence !== null && ` · istota AI ${Math.round(item.confidence * 100)} %`}
              {item.reviewer_role && ` · posúdil: ${item.reviewer_role}`}
            </p>
            {item.review_reason && (
              <p className="mt-1 text-sm">
                <span className="font-semibold">Dôvod posúdenia:</span> {item.review_reason}
              </p>
            )}
          </li>
        )
      })}
    </ol>
  )
}
