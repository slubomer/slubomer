import { useEffect, useState } from 'react'
import { ArrowLeftIcon, ArrowTopRightOnSquareIcon, CheckBadgeIcon, PencilSquareIcon } from '@heroicons/react/20/solid'
import type { PromiseAdminDetail, VerdictAdmin } from '../../../api/admin'
import { isApiError } from '../../../api/errors'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { DetailList } from '../../../components/ui/DetailList'
import { Notice } from '../../../components/ui/Notice'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { promiseStates, verdictStates } from '../../../constants/promiseStates'
import { verdictList } from '../../../constants/verdicts'
import { formatDateTime } from '../../../lib/dates'
import { navigate } from '../../../nav'
import { canVerifyVerdicts } from '../adminAccess'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { setFlash } from '../flash'
import { REASON_MAX } from '../promises/promiseForm'
import { DocumentLink, EvidenceList, VerdictList } from '../promises/PromiseRecords'
import { adminPromiseHref } from '../promises/promiseRoutes'
import { PromiseNotFound } from '../promises/PromiseNotFound'
import { useAdminAction } from '../useAdminAction'
import { useAdminResource } from '../useAdminResource'
import { VerdictAuthorship, VerdictValueBadge } from './VerdictLabels'
import { adminVerdictsListLocation } from './verdictRoutes'
import { changesValue, isCorrection, toVerifyInput, validateVerify, verifyErrorsFromApi, verifyValuesFrom, type VerifyErrors, type VerifyValues } from './verifyForm'

/** A promise of this section that does not exist; the button leads back to the verdicts. */
export function VerdictPromiseNotFound() {
  return <PromiseNotFound listLabel="Na verdikty na overenie" listLocation={adminVerdictsListLocation} />
}

/** The versions a political scientist can verify: the public one, or a draft waiting for review. */
export function currentVerdicts(verdicts: readonly VerdictAdmin[]): VerdictAdmin[] {
  // Drafts first: they are what the public does not see yet.
  return verdicts.filter(verdict => verdict.state === 'navrh').concat(verdicts.filter(verdict => verdict.state === 'publikovany'))
}

/** `#/admin/overovanie/{promiseId}` – the promise, its current verdict with reasons and evidence, the history, and verification. */
export function VerdictDetailPage({ promiseId }: { promiseId: number }) {
  const user = useCurrentUser()
  const verifier = canVerifyVerdicts(user)
  const promise = useAdminResource((api, signal) => api.getPromise(promiseId, { signal }), [promiseId], { keepPreviousData: true })

  const [verdict, setVerdict] = useState<VerdictAdmin | null>(null)
  const [promiseState, setPromiseState] = useState<PromiseAdminDetail['state']>('schvaleny')
  const [values, setValues] = useState<VerifyValues>({ value: '', explanation: '', reason: '' })
  const [errors, setErrors] = useState<VerifyErrors>({})
  const verify = useAdminAction((api, id: number, input: ReturnType<typeof toVerifyInput>) => api.verifyVerdict(id, input))

  const open = (data: PromiseAdminDetail, current: VerdictAdmin) => {
    verify.reset()
    setErrors({})
    setValues(verifyValuesFrom(current))
    setPromiseState(data.state)
    setVerdict(current)
  }
  const change = (patch: Partial<VerifyValues>) => setValues(previous => ({ ...previous, ...patch }))

  const confirm = async () => {
    if (!verdict) return
    const found = validateVerify(values, verdict)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const correction = isCorrection(values, verdict)
    const result = await verify.run(verdict.id, toVerifyInput(values, verdict))
    if (result) {
      setFlash(correction ? `Verdikt k sľubu „${result.title}“ je opravený a overený politológom.` : `Verdikt k sľubu „${result.title}“ je overený politológom.`)
      // Back to the same list, loaded again: the verified verdict leaves "Čakajú na overenie".
      navigate(adminVerdictsListLocation())
    }
  }
  // 409: someone changed the verdict meanwhile (a newer version, or already verified). Show the current state.
  const conflict = isApiError(verify.error) && verify.error.kind === 'http' && verify.error.status === 409
  const reloadPromise = promise.reload
  useEffect(() => {
    if (conflict) reloadPromise()
  }, [conflict, reloadPromise])
  // The action's failure, read on every render so a new attempt replaces the old message.
  const apiErrors = verify.error ? verifyErrorsFromApi(verify.error) : {}
  const shown = { ...errors, ...apiErrors }
  const correction = verdict ? isCorrection(values, verdict) : false
  const valueOptions: SelectOption<VerifyValues['value']>[] = [
    ...(verdict && !values.value ? [{ value: '' as const, label: 'Vyber verdikt' }] : []),
    ...verdictList.map(item => ({ value: item.key, label: item.label })),
  ]

  return (
    <>
      <a href={adminVerdictsListLocation()} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline">
        <ArrowLeftIcon aria-hidden="true" className="size-5" />
        Späť na verdikty na overenie
      </a>

      <div className="mt-2">
        <AdminResource resource={promise} loadingTitle="Načítavam sľub…" errorTitle="Sľub sa nepodarilo načítať" notFound={<VerdictPromiseNotFound />}>
          {data => {
            const state = promiseStates[data.state]
            const current = currentVerdicts(data.verdicts)
            return (
              <>
                <AdminPageTitle title={data.title}>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={state.tone}>Sľub: {state.label}</Badge>
                    <span>{data.subject.name}</span>
                  </span>
                </AdminPageTitle>

                {data.state !== 'schvaleny' && (
                  <Notice tone="info" className="mt-5">
                    Sľub ešte nie je schválený, preto verejnosť nevidí ani jeho verdikt. Overený verdikt sa zobrazí, až keď redaktor sľub schváli.
                  </Notice>
                )}
                {!verifier && (
                  <Notice tone="info" className="mt-5">
                    Verdikty overuje len politológ. Ty tu vidíš ich odôvodnenie, dôkazy a históriu.
                  </Notice>
                )}

                <div className="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
                  <div className="flex flex-col gap-4">
                    <AdminCard
                      title={current.length > 1 ? 'Verdikty na posúdenie' : 'Verdikt na posúdenie'}
                      // One verdict: its version sits next to the heading. Two (a draft and the public one): each row shows its own.
                      aside={current.length === 1 ? `verzia ${current[0].version}` : undefined}
                    >
                      {current.length === 0 ? (
                        <p className="text-[15px] text-muted">Sľub zatiaľ nemá verdikt, ktorý by sa dal overiť.</p>
                      ) : (
                        <ul className="flex flex-col divide-y divide-line">
                          {current.map(item => (
                            <li key={item.id} className="py-5 first:pt-0 last:pb-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <VerdictValueBadge value={item.value} />
                                <Badge tone={verdictStates[item.state].tone}>{verdictStates[item.state].label}</Badge>
                                {current.length > 1 && <span className="ml-auto text-[13px] text-muted">verzia {item.version}</span>}
                              </div>
                              <VerdictAuthorship verdict={item} variant="chips" className="mt-3" />
                              <h3 className="mt-5 text-[15px] font-semibold text-muted">Odôvodnenie</h3>
                              <p className="mt-1 text-[15px] whitespace-pre-line">{item.explanation}</p>
                              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                                {verifier && (
                                  <Button
                                    size="sm"
                                    variant={item.verified ? 'outline' : 'primary'}
                                    leftIcon={item.verified ? <PencilSquareIcon /> : <CheckBadgeIcon />}
                                    onClick={() => open(data, item)}
                                  >
                                    {item.verified ? 'Opraviť verdikt' : 'Overiť verdikt'}
                                  </Button>
                                )}
                                <p className="ml-auto text-right text-[13px] text-muted">
                                  {item.published_at ? `Zverejnený ${formatDateTime(item.published_at)}` : 'Verejnosť ho zatiaľ nevidí.'}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </AdminCard>

                    <AdminCard title="Dôkazy" count={data.evidence.length}>
                      <EvidenceList items={data.evidence} />
                    </AdminCard>
                  </div>

                  <div className="flex flex-col gap-4">
                    <AdminCard title="Hodnotený sľub">
                      <p className="text-[17px] leading-relaxed font-medium whitespace-pre-line text-ink">{data.description}</p>
                      <DetailList
                        className="mt-5"
                        items={[
                          { label: 'Subjekt', value: data.subject.name },
                          { label: 'Kategória', value: data.category?.label ?? <span className="font-normal text-muted">Bez kategórie</span> },
                          { label: 'Zdroj', value: data.document ? <DocumentLink document={data.document} /> : <span className="font-normal text-muted">Neuvedený</span> },
                          { label: 'Strana', value: data.page ?? <span className="font-normal text-muted">Neuvedená</span> },
                        ]}
                      />
                      {data.quote && <blockquote className="mt-4 border-l-2 border-brand/40 pl-3 text-[15px] italic">„{data.quote}“</blockquote>}
                      <a href={adminPromiseHref(data.id)} className="mt-4 inline-flex items-center gap-1 text-[15px] font-semibold text-brand underline underline-offset-4">
                        Otvoriť v správe sľubov
                        <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4" />
                      </a>
                    </AdminCard>

                    <AdminCard title="História verzií verdiktu">
                      <VerdictList items={data.verdicts} />
                    </AdminCard>
                  </div>
                </div>
              </>
            )
          }}
        </AdminResource>
      </div>

      <ConfirmDialog
        open={verdict !== null}
        onClose={() => setVerdict(null)}
        title={verdict?.verified ? 'Opraviť overený verdikt' : 'Overiť verdikt'}
        message={
          <>
            Vznikne nová verzia verdiktu s označením „Overený politológom“
            {promiseState === 'schvaleny' ? ' a hneď sa zobrazí na verejnom webe' : ''}. Doterajšia verzia ostane v histórii a overenie sa zapíše do auditnej stopy.
          </>
        }
        confirmLabel={correction ? 'Opraviť a overiť' : 'Overiť verdikt'}
        onConfirm={confirm}
        busy={verify.busy}
        error={shown.form ?? null}
      >
        <div className="flex flex-col gap-4">
          <Select
            label="Verdikt"
            options={valueOptions}
            value={values.value}
            onChange={value => change({ value })}
            error={shown.value}
            hint={verdict && changesValue(values, verdict) ? 'Meníš hodnotu verdiktu.' : undefined}
          />
          <Textarea
            label="Odôvodnenie verdiktu"
            hint="Zobrazí sa verejnosti pri verdikte."
            value={values.explanation}
            onChange={event => change({ explanation: event.target.value })}
            error={shown.explanation}
            rows={5}
          />
          <Textarea
            label="Zdôvodnenie overenia"
            hint="Prečo verdikt potvrdzuješ alebo meníš. Zapíše sa do histórie verzií a auditnej stopy."
            value={values.reason}
            onChange={event => change({ reason: event.target.value })}
            error={shown.reason}
            maxLength={REASON_MAX}
            rows={3}
            data-autofocus
          />
        </div>
      </ConfirmDialog>
    </>
  )
}
