import { useState } from 'react'
import { ArrowTopRightOnSquareIcon, ChevronRightIcon, DocumentTextIcon, ScaleIcon } from '@heroicons/react/20/solid'
import type { EvidenceOut } from '../../api/types'
import { ButtonLink } from '../../components/ui/Button'
import { SectionTitle } from '../../components/ui/SectionTitle'
import { Sheet } from '../../components/ui/Sheet'
import { cx } from '../../lib/cx'
import { documentKindLabels, formatDate } from '../../lib/promiseDetail'

const roles = {
  zdroj: { title: 'Zdroj sľubu', icon: DocumentTextIcon, tone: 'bg-sky-soft text-sky-ink' },
  podklad: { title: 'Podklad k hodnoteniu', icon: ScaleIcon, tone: 'bg-lilac-soft text-lilac' },
} as const

function meta(evidence: EvidenceOut): string {
  return [documentKindLabels[evidence.document.kind], evidence.page ? `strana ${evidence.page}` : null].filter(Boolean).join(' · ')
}

/** Figma Detail: "Dôkazy" – evidence cards; each opens a preview of the document. */
export function EvidenceList({ evidence, className }: { evidence: EvidenceOut[]; className?: string }) {
  const [open, setOpen] = useState<EvidenceOut | null>(null)
  return (
    <section className={className}>
      <SectionTitle>Dôkazy</SectionTitle>
      {evidence.length === 0 ? (
        <p className="rounded-3xl bg-white p-5 text-[15px] text-muted ring-1 ring-line">Zatiaľ sa nenašiel žiadny dôkaz, že sa plnenie začalo.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {evidence.map((item, index) => {
            const role = roles[item.role]
            return (
              <li key={`${item.document.id}-${index}`}>
                <button
                  type="button"
                  onClick={() => setOpen(item)}
                  className="flex w-full items-center gap-3.5 rounded-3xl bg-white p-3.5 text-left ring-1 ring-line transition hover:ring-brand/40 active:scale-[0.99]"
                >
                  <span aria-hidden="true" className={cx('flex size-12 shrink-0 items-center justify-center rounded-2xl', role.tone)}>
                    <role.icon className="size-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold text-ink">{role.title}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {item.document.title} · {meta(item)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand">
                    Otvoriť
                    <ChevronRightIcon aria-hidden="true" className="size-4.5" />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open?.document.title ?? ''}>
        {open && <EvidencePreview evidence={open} />}
      </Sheet>
    </section>
  )
}

function EvidencePreview({ evidence }: { evidence: EvidenceOut }) {
  const published = formatDate(evidence.document.published_at)
  return (
    <div>
      <p className="text-sm text-muted">
        {roles[evidence.role].title} · {meta(evidence)}
        {published && ` · ${published}`}
      </p>
      {evidence.quote && (
        <blockquote className="mt-5 rounded-2xl border-l-4 border-brand bg-paper p-4 text-base font-medium leading-snug text-ink">„{evidence.quote}“</blockquote>
      )}
      {evidence.vote && (
        <dl className="mt-5 grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-2xl bg-paper p-3">
            <dt className="text-muted">Výsledok hlasovania</dt>
            <dd className="font-bold text-ink">{evidence.vote.vysledok}</dd>
          </div>
          <div className="rounded-2xl bg-paper p-3">
            <dt className="text-muted">Fáza</dt>
            <dd className="font-bold text-ink">{evidence.vote.faza.replace(/_/g, ' ')}</dd>
          </div>
          <div className="rounded-2xl bg-paper p-3">
            <dt className="text-muted">Poslanci strany za</dt>
            <dd className="font-bold text-ink">
              {evidence.vote.strana_za} z {evidence.vote.clenov_strany}
            </dd>
          </div>
          <div className="rounded-2xl bg-paper p-3">
            <dt className="text-muted">Všetci za / prítomní</dt>
            <dd className="font-bold text-ink">
              {evidence.vote.celkom_za} / {evidence.vote.pritomnych}
            </dd>
          </div>
        </dl>
      )}
      {evidence.ai_generated && <p className="mt-4 text-[13px] text-muted">Dôkaz vyhľadala AI.</p>}
      {evidence.document.url ? (
        <ButtonLink href={evidence.document.url} target="_blank" rel="noreferrer" variant="secondary" fullWidth rightIcon={<ArrowTopRightOnSquareIcon />} className="mt-6">
          Otvoriť dokument
        </ButtonLink>
      ) : (
        <p className="mt-6 text-[13px] text-muted">Odkaz na dokument zatiaľ nie je k dispozícii.</p>
      )}
    </div>
  )
}
