import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { TrashIcon } from '@heroicons/react/20/solid'
import { DocumentMagnifyingGlassIcon } from '@heroicons/react/24/outline'
import type { GlossaryTermAdmin } from '../../../api/admin'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { Input } from '../../../components/ui/Input'
import { Notice } from '../../../components/ui/Notice'
import { StatePanel } from '../../../components/ui/StatePanel'
import { Textarea } from '../../../components/ui/Textarea'
import { termPattern } from '../../../lib/promiseDetail'
import { navigate } from '../../../nav'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { setFlash } from '../flash'
import { useAdminAction } from '../useAdminAction'
import { useAdminResource } from '../useAdminResource'
import { BackLink } from '../users/BackLink'
import {
  EXAMPLE_MAX,
  glossaryErrorsFromApi,
  glossaryFieldOrder,
  glossaryValuesFrom,
  LONG_MAX,
  NAME_MAX,
  SHORT_MAX,
  SOURCE_NAME_MAX,
  toGlossaryInput,
  toGlossaryUpdate,
  URL_MAX,
  validateGlossaryForm,
  type GlossaryFormErrors,
  type GlossaryFormValues,
} from './glossaryForm'
import { adminGlossaryListLocation, rememberOpenedTerm } from './glossaryRoutes'
import { parseStems, STEM_LINE_MAX, STEMS_MAX } from './glossaryStems'

/** Limits of the `reason` query parameter of `DELETE /admin/glossary/{id}`. */
export const REASON_MIN = 3
export const REASON_MAX = 1000
const SAMPLE_MAX = 500

/** `#/admin/slovnik/novy` and `#/admin/slovnik/{id}`: the form of a new term, or of an existing one. */
export function GlossaryFormPage({ id }: { id?: number }) {
  if (id === undefined) return <GlossaryForm />
  return <ExistingTerm id={id} />
}

/** The backend has no single-term call by id, so the edit form finds the term in the whole glossary. */
function ExistingTerm({ id }: { id: number }) {
  const terms = useAdminResource((api, signal) => api.listGlossaryTerms({ signal }))
  return (
    <AdminResource resource={terms} loadingTitle="Načítavam pojem…" errorTitle="Pojem sa nepodarilo načítať">
      {list => {
        const term = list.find(item => item.id === id)
        return term ? <GlossaryForm term={term} /> : <GlossaryTermNotFound />
      }}
    </AdminResource>
  )
}

export function GlossaryTermNotFound() {
  return (
    <StatePanel
      icon={<DocumentMagnifyingGlassIcon />}
      iconTone="bg-sun-soft text-sun-ink"
      title="Pojem sa nenašiel"
      message="Adresa nevedie na žiadny pojem. Možno ho niekto medzitým odstránil."
      action={{
        label: 'Na slovník pojmov',
        onClick: () => navigate(adminGlossaryListLocation()),
      }}
    />
  )
}

function GlossaryForm({ term }: { term?: GlossaryTermAdmin }) {
  const [values, setValues] = useState<GlossaryFormValues>(() => glossaryValuesFrom(term))
  const [errors, setErrors] = useState<GlossaryFormErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)
  const listHref = adminGlossaryListLocation()
  // An existing term can be saved only after a change; a new one always (the check says what's missing).
  const initial = useMemo(() => glossaryValuesFrom(term), [term])
  const changed = !term || glossaryFieldOrder.some(key => values[key] !== initial[key])
  const save = useAdminAction((api, values: GlossaryFormValues) =>
    term ? api.updateGlossaryTerm(term.id, toGlossaryUpdate(values, term)) : api.createGlossaryTerm(toGlossaryInput(values)),
  )

  useEffect(() => {
    if (!save.error) return
    const mapped = glossaryErrorsFromApi(save.error)
    setErrors(mapped.fields)
    setMessage(mapped.message)
  }, [save.error])
  useEffect(() => {
    if (message) messageRef.current?.focus()
  }, [message])

  const set = (key: keyof GlossaryFormValues, value: string) => {
    setValues(current => ({ ...current, [key]: value }))
    if (errors[key]) setErrors(current => ({ ...current, [key]: undefined }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setMessage(null)
    const found = validateGlossaryForm(values, term)
    setErrors(found)
    const first = glossaryFieldOrder.find(key => found[key])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    // Only spaces changed: back to the list without a request.
    if (term && Object.keys(toGlossaryUpdate(values, term)).length === 0) return navigate(listHref)
    const result = await save.run(values)
    if (result) {
      setFlash(term ? `Pojem ${result.name} je uložený.` : `Pojem ${result.name} je pridaný do slovníka.`)
      rememberOpenedTerm(result.id)
      navigate(listHref)
    }
  }

  return (
    <>
      <BackLink href={listHref}>Späť na slovník</BackLink>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminPageTitle title={term ? term.name : 'Nový pojem'}>{term ? undefined : 'Pojem sa zvýrazní na stránke každého sľubu, v ktorom sa nájde.'}</AdminPageTitle>
        </div>
        {/* Above the form; the save button submits it through its form attribute. */}
        <div className="flex flex-wrap items-center gap-3">
          {term && (
            <Button variant="danger" size="sm" leftIcon={<TrashIcon />} onClick={() => setDeleting(true)}>
              Odstrániť pojem
            </Button>
          )}
          <Button type="submit" form={formId} size="sm" className="px-5" loading={save.busy} disabled={!changed}>
            {term ? 'Uložiť pojem' : 'Pridať pojem'}
          </Button>
        </div>
      </div>

      <form id={formId} ref={formRef} onSubmit={submit} noValidate className="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
        {message && (
          <div ref={messageRef} tabIndex={-1} className="rounded-2xl outline-none lg:col-span-2">
            <Notice tone="error" role="alert">
              {message}
            </Notice>
          </div>
        )}

        <AdminCard title="Vysvetlenie">
          <div className="flex flex-col gap-5">
            <Input label="Pojem" name="name" autoComplete="off" value={values.name} onChange={event => set('name', event.target.value)} maxLength={NAME_MAX} error={errors.name} />
            <Textarea
              label="Krátke vysvetlenie"
              name="short"
              rows={3}
              value={values.short}
              onChange={event => set('short', event.target.value)}
              maxLength={SHORT_MAX}
              showCount
              error={errors.short}
            />
            <Textarea
              label="Rozšírené vysvetlenie"
              name="long"
              optional="end"
              rows={6}
              value={values.long}
              onChange={event => set('long', event.target.value)}
              maxLength={LONG_MAX}
              showCount
              error={errors.long}
            />
          </div>
        </AdminCard>

        <div className="flex flex-col gap-4">
          <AdminCard title="Príklad a odkaz">
            <div className="flex flex-col gap-5">
              <Textarea
                label="Príklad"
                name="example"
                optional="end"
                rows={2}
                value={values.example}
                onChange={event => set('example', event.target.value)}
                maxLength={EXAMPLE_MAX}
                showCount
                error={errors.example}
              />
              <Input
                label="Názov zdroja"
                name="sourceName"
                optional="end"
                autoComplete="off"
                placeholder="Napr. Wikipédia: Štátny rozpočet"
                value={values.sourceName}
                onChange={event => set('sourceName', event.target.value)}
                maxLength={SOURCE_NAME_MAX}
                error={errors.sourceName}
              />
              <Input
                label="Odkaz na viac informácií"
                name="wikiUrl"
                type="url"
                optional="end"
                autoComplete="off"
                spellCheck={false}
                value={values.wikiUrl}
                onChange={event => set('wikiUrl', event.target.value)}
                maxLength={URL_MAX}
                error={errors.wikiUrl}
              />
            </div>
          </AdminCard>

          <AdminCard title="Rozpoznávanie v sľuboch">
            <StemsField values={values} term={term} error={errors.stems} onChange={value => set('stems', value)} />
          </AdminCard>
        </div>

      </form>

      {term && deleting && <DeleteTermDialog term={term} onClose={() => setDeleting(false)} />}
    </>
  )
}

/**
 * Word starts, one phrase per line (see glossaryStems.ts), and a test sentence that shows what the
 * public promise page will highlight – with the same pattern the page builds.
 */
function StemsField({ values, term, error, onChange }: { values: GlossaryFormValues; term?: GlossaryTermAdmin; error?: string; onChange: (value: string) => void }) {
  const [sample, setSample] = useState('')
  const resultId = useId()
  const result = useMemo(() => {
    if (!sample.trim() || !values.name.trim()) return null
    const stems = parseStems(values.stems, term?.stems)
    if ('error' in stems) return { tone: 'muted' as const, text: 'Najprv oprav slovné základy.' }
    const match = termPattern({
      name: values.name.trim(),
      stems: stems.stems,
    })?.exec(sample)
    return match ? { tone: 'found' as const, text: `Zvýrazní sa: „${match[0]}“` } : { tone: 'muted' as const, text: 'V tejto vete sa pojem nenájde.' }
  }, [sample, values.name, values.stems, term?.stems])

  return (
    <div className="flex flex-col gap-5">
      <Textarea
        label="Slovné základy"
        name="stems"
        optional="end"
        rows={3}
        spellCheck={false}
        hint={`Začiatky slov, ktoré nájdu aj skloňované tvary. Jeden výraz na riadok, najviac ${STEMS_MAX}, napr. „rozpoč“ alebo „dlhov brzd“. Bez základov sa hľadá len presný názov (vhodné pre skratky).`}
        value={values.stems}
        onChange={event => onChange(event.target.value)}
        maxLength={STEMS_MAX * (STEM_LINE_MAX + 1)}
        error={error}
      />
      <div>
        <Input
          label="Vyskúšaj na vete"
          name="sample"
          optional="end"
          autoComplete="off"
          placeholder="Napr. Vláda schváli vyrovnaný rozpočet."
          value={sample}
          onChange={event => setSample(event.target.value)}
          maxLength={SAMPLE_MAX}
          aria-describedby={resultId}
        />
        <p id={resultId} role="status" className={result?.tone === 'found' ? 'mt-2 text-sm font-semibold text-leaf-ink' : 'mt-2 text-sm text-muted'}>
          {result?.text ?? ''}
        </p>
      </div>
    </div>
  )
}

/**
 * Deleting takes two steps: the reason, then a separate "are you sure?" that shows it again.
 * Only the second step's red button deletes; "Späť" returns to the reason with the text kept.
 */
function DeleteTermDialog({ term, onClose }: { term: GlossaryTermAdmin; onClose: () => void }) {
  const [step, setStep] = useState<'reason' | 'confirm'>('reason')
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string>()
  const remove = useAdminAction((api, reason: string) => api.deleteGlossaryTerm(term.id, reason).then(() => true))

  const next = () => {
    const value = reason.trim()
    if (value.length < REASON_MIN) return setReasonError(`Napíš dôvod, aspoň ${REASON_MIN} znaky.`)
    if (value.length > REASON_MAX) return setReasonError(`Dôvod môže mať najviac ${REASON_MAX} znakov.`)
    remove.reset()
    setStep('confirm')
  }

  const confirm = async () => {
    if (await remove.run(reason.trim())) {
      setFlash(`Pojem ${term.name} je odstránený zo slovníka.`)
      rememberOpenedTerm(null)
      navigate(adminGlossaryListLocation())
    }
  }

  // Each step has its own key: a new dialog, so focus starts on its safe choice again
  // (otherwise focus would stay on the button that just turned into "Áno, odstrániť").
  if (step === 'confirm') {
    return (
      <ConfirmDialog
        key="confirm"
        open
        onClose={() => setStep('reason')}
        title={`Naozaj odstrániť pojem ${term.name}?`}
        message={
          <>
            <p>Pojem zmizne zo slovníka aj zo stránok sľubov hneď po potvrdení.</p>
            <p className="mt-3">
              Dôvod: <q className="text-ink">{reason.trim()}</q>
            </p>
          </>
        }
        confirmLabel="Áno, odstrániť"
        confirmVariant="danger"
        cancelLabel="Späť"
        onConfirm={confirm}
        busy={remove.busy}
        error={remove.message}
      />
    )
  }

  return (
    <ConfirmDialog
      key="reason"
      open
      onClose={onClose}
      title="Odstrániť pojem?"
      message={`Pojem ${term.name} zmizne zo slovníka aj zo stránok sľubov. Celý sa uloží do auditu, takže sa dá obnoviť, a import ho už nepridá späť.`}
      confirmLabel="Pokračovať"
      onConfirm={next}
    >
      <Textarea
        label="Dôvod odstránenia"
        name="reason"
        rows={3}
        hint="Uloží sa do auditu."
        value={reason}
        onChange={event => {
          setReason(event.target.value)
          setReasonError(undefined)
        }}
        maxLength={REASON_MAX}
        error={reasonError}
        data-autofocus
      />
    </ConfirmDialog>
  )
}
