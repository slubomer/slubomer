import { useEffect, useRef, useState } from 'react'
import { ArrowLeftIcon, ArrowTopRightOnSquareIcon, CheckIcon, NoSymbolIcon, PencilSquareIcon, SparklesIcon } from '@heroicons/react/20/solid'
import type { PromiseAdminDetail } from '../../../api/admin'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Badge } from '../../../components/ui/Badge'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { DetailList } from '../../../components/ui/DetailList'
import { Notice } from '../../../components/ui/Notice'
import { Textarea } from '../../../components/ui/Textarea'
import { promiseStates } from '../../../constants/promiseStates'
import { promiseTypeList } from '../../../constants/promiseTypes'
import { formatDateTime } from '../../../lib/dates'
import { promiseHref } from '../../../nav'
import { canEditPromises } from '../adminAccess'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useFlash } from '../flash'
import { useAdminAction } from '../useAdminAction'
import { useAdminResource } from '../useAdminResource'
import { ChangeHistory } from './ChangeHistory'
import { REASON_MAX, REASON_MIN } from './promiseForm'
import { PromiseNotFound } from './PromiseNotFound'
import { isExplained } from './commentAuthors'
import { PromiseComments } from './PromiseComments'
import { DocumentLink, EvidenceList, VerdictList } from './PromiseRecords'
import { adminPromisesListLocation, editPromiseHref } from './promiseRoutes'
import { AddEvidenceForm } from './AddEvidenceForm'
import { DeleteEvidenceAction } from './DeleteEvidenceAction'

const typeLabels = Object.fromEntries(promiseTypeList.map(type => [type.key, type.label]))

/** What a promise still lacks before it may go public (`SOURCE_FIELDS` in the backend). */
export function missingForApproval(promise: Pick<PromiseAdminDetail, 'quote' | 'page' | 'document'>): string[] {
  return [promise.quote === null && 'doslovná citácia', promise.page === null && 'strana', promise.document === null && 'dokument'].filter(
    (item): item is string => Boolean(item),
  )
}

/** `#/admin/sluby/{id}` – the internal detail: data, source, evidence, verdicts, comments, history and the editor's actions. */
export function PromiseDetailPage({ id }: { id: number }) {
  const user = useCurrentUser()
  const editor = canEditPromises(user)
  const [historyVersion, setHistoryVersion] = useState(0)
  const promise = useAdminResource((api, signal) => api.getPromise(id, { signal }), [id], { keepPreviousData: true })
  const history = useAdminResource((api, signal) => api.promiseHistory(id, { signal }), [id, historyVersion], { keepPreviousData: true })
  const categories = useAdminResource((api, signal) => api.listCategories({ signal }))
  const documents = useAdminResource((api, signal) => api.listDocuments({ signal }))

  const [flash, setFlash] = useFlash()
  const flashRef = useRef<HTMLDivElement>(null)
  // The button that opened the dialog may be gone after the change: move focus to the message.
  useEffect(() => {
    if (flash) flashRef.current?.focus()
  }, [flash])

  const [dialog, setDialog] = useState<'approve' | 'reject' | null>(null)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const approve = useAdminAction(api => api.approvePromise(id))
  const reject = useAdminAction((api, text: string) => api.rejectPromise(id, text))

  const open = (which: 'approve' | 'reject') => {
    approve.reset()
    reject.reset()
    setReason('')
    setReasonError(null)
    setFlash(null)
    setDialog(which)
  }
  const refreshPromiseAndHistory = () => {
    promise.reload()
    setHistoryVersion(value => value + 1)
  }

  const done = (message: string) => {
    setDialog(null)
    setFlash(message)
    refreshPromiseAndHistory()
  }
  const confirmApprove = async () => {
    if (await approve.run()) done('Sľub je schválený a zobrazuje sa na verejnom webe.')
  }
  const confirmReject = async () => {
    const text = reason.trim()
    if (text.length < REASON_MIN) return setReasonError('Napíš dôvod zamietnutia (aspoň 3 znaky).')
    if (text.length > REASON_MAX) return setReasonError(`Dôvod môže mať najviac ${REASON_MAX} znakov.`)
    setReasonError(null)
    if (await reject.run(text)) done('Sľub je zamietnutý a verejnosť ho nevidí.')
  }

  return (
    <>
      <a href={adminPromisesListLocation()} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline">
        <ArrowLeftIcon aria-hidden="true" className="size-5" />
        Späť na zoznam sľubov
      </a>

      <div className="mt-2">
        <AdminResource resource={promise} loadingTitle="Načítavam sľub…" errorTitle="Sľub sa nepodarilo načítať" notFound={<PromiseNotFound />}>
          {data => {
            const state = promiseStates[data.state]
            const missing = missingForApproval(data)
            const canApprove = data.state !== 'schvaleny'
            const canReject = data.state !== 'zamietnuty'
            return (
              <>
                <AdminPageTitle title={data.title}>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={state.tone}>{state.label}</Badge>
                    {/* A political scientist commented on it; changes as soon as a comment is added or deleted. */}
                    {isExplained(data.comments) && <Badge tone="neutral">Dovysvetlený</Badge>}
                    <span>{data.subject.name}</span>
                    {data.ai_generated && (
                      <span className="inline-flex items-center gap-1">
                        · <SparklesIcon aria-hidden="true" className="size-4 text-lilac" /> Návrh od AI
                      </span>
                    )}
                  </span>
                </AdminPageTitle>

                {flash && (
                  <div ref={flashRef} tabIndex={-1} className="mt-5 rounded-2xl outline-none">
                    <Notice tone="success" role="status">
                      {flash}
                    </Notice>
                  </div>
                )}

                {editor ? (
                  <div className="mt-6 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-3">
                      <ButtonLink href={editPromiseHref(data.id)} variant="outline" size="sm" leftIcon={<PencilSquareIcon />}>
                        Upraviť
                      </ButtonLink>
                      {canApprove && (
                        <Button
                          size="sm"
                          leftIcon={<CheckIcon />}
                          onClick={() => open('approve')}
                          disabled={missing.length > 0}
                          aria-describedby={missing.length > 0 ? 'approve-missing' : undefined}
                        >
                          {data.state === 'zamietnuty' ? 'Obnoviť a schváliť' : 'Schváliť'}
                        </Button>
                      )}
                      {canReject && (
                        <Button variant="outline" size="sm" leftIcon={<NoSymbolIcon />} onClick={() => open('reject')}>
                          Zamietnuť
                        </Button>
                      )}
                    </div>
                    {canApprove && missing.length > 0 && (
                      <p id="approve-missing" className="text-sm text-muted">
                        Pred schválením doplň: {missing.join(', ')}.
                      </p>
                    )}
                  </div>
                ) : (
                  <Notice tone="info" className="mt-6">
                    Sľuby pridáva, upravuje a schvaľuje redaktor. Ty k nim píšeš komentáre v časti Komentáre politológov.
                  </Notice>
                )}

                <div className="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
                  <div className="flex flex-col gap-4">
                    <AdminCard title="Sľub">
                      <p className="text-[15px] whitespace-pre-line">{data.description}</p>
                      <DetailList
                        className="mt-5"
                        items={[
                          { label: 'Subjekt', value: data.subject.name },
                          { label: 'Kategória', value: data.category?.label ?? <span className="font-normal text-muted">Bez kategórie</span> },
                          { label: 'Typ', value: data.type ? typeLabels[data.type] : <span className="font-normal text-muted">Neurčený</span> },
                          { label: 'Stav', value: `${state.label} – ${state.hint}` },
                          { label: 'Pridaný', value: formatDateTime(data.created_at) },
                        ]}
                      />
                      {data.state === 'schvaleny' && (
                        <a href={promiseHref(data.slug)} className="mt-4 inline-flex items-center gap-1 text-[15px] font-semibold text-brand underline underline-offset-4">
                          Zobraziť na verejnom webe
                          <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4" />
                        </a>
                      )}
                    </AdminCard>

                    <AdminCard title="Zdroj sľubu">
                      <DetailList
                        items={[
                          { label: 'Dokument', value: data.document ? <DocumentLink document={data.document} /> : <Missing /> },
                          { label: 'Strana', value: data.page ?? <Missing /> },
                        ]}
                      />
                      <p className="mt-4 text-[15px] text-muted">Doslovná citácia</p>
                      {data.quote ? <blockquote className="mt-1 border-l-2 border-brand/40 pl-3 text-[15px] italic">„{data.quote}“</blockquote> : <Missing />}
                    </AdminCard>

                    <AdminCard title="História zmien">
                      <AdminResource resource={history} loadingTitle="Načítavam históriu…" errorTitle="Históriu sa nepodarilo načítať">
                        {page => <ChangeHistory entries={page.items} lookups={{ categories: categories.data ?? [], documents: documents.data ?? [] }} />}
                      </AdminResource>
                    </AdminCard>
                  </div>

                  <div className="flex flex-col gap-4">
                    <AdminCard title={`Dôkazy (${data.evidence.length})`}>
                      <EvidenceList
                          items={data.evidence}
                          renderAction={
                            editor
                                ? evidence => (
                                    <DeleteEvidenceAction
                                        promiseId={data.id}
                                        evidence={evidence}
                                        locked={
                                            evidence.role === 'podklad' &&
                                            data.verdicts.some(
                                                verdict =>
                                                    verdict.state === 'publikovany',
                                            )
                                        }
                                        onOpen={() => setFlash(null)}
                                        onDeleted={() =>
                                            done(
                                                'Dôkaz bol úspešne odstránený.',
                                            )
                                        }
                                        onRefresh={refreshPromiseAndHistory}
                                    />
                                )
                                : undefined
                          }
                      />

                      {editor && (
                          <AddEvidenceForm
                              promiseId={data.id}
                              documents={documents}
                              onAdded={() =>
                                  done('Dôkaz bol úspešne pridaný.')
                              }
                              onRefresh={refreshPromiseAndHistory}
                          />
                      )}
                    </AdminCard>
                    <AdminCard title="Verdikty">
                      <VerdictList items={data.verdicts} />
                    </AdminCard>
                    <AdminCard title="Komentáre politológov">
                      <PromiseComments promise={data} onChanged={promise.reload} />
                    </AdminCard>
                  </div>
                </div>
              </>
            )
          }}
        </AdminResource>
      </div>

      <ConfirmDialog
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        title="Schváliť sľub?"
        message="Sľub sa zobrazí na verejnom webe. Schválenie sa zapíše do auditnej stopy s tvojím menom."
        confirmLabel="Schváliť"
        onConfirm={confirmApprove}
        busy={approve.busy}
        error={approve.message}
      />
      <ConfirmDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        title="Zamietnuť sľub?"
        message="Verejnosť ho neuvidí, v redakcii ostane aj s dôvodom."
        confirmLabel="Zamietnuť"
        onConfirm={confirmReject}
        busy={reject.busy}
        error={reject.message}
      >
        <Textarea
          label="Dôvod zamietnutia"
          hint="Zapíše sa do auditnej stopy, napr. nejde o sľub alebo ide o duplicitu."
          value={reason}
          onChange={event => setReason(event.target.value)}
          error={reasonError ?? undefined}
          maxLength={REASON_MAX}
          rows={3}
          data-autofocus
        />
      </ConfirmDialog>
    </>
  )
}

function Missing() {
  return <span className="font-semibold text-sun-deep">Chýba</span>
}
