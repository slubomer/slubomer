import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeftIcon } from '@heroicons/react/20/solid'
import type { CategoryAdmin, PromiseAdminDetail } from '../../../api/admin'
import type { DocumentOut, PromiseType, SubjectWithCount } from '../../../api/types'
import { useCurrentUser } from '../../../auth/AuthProvider'
import type { ApiResource } from '../../../hooks/useApiResource'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Notice } from '../../../components/ui/Notice'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { promiseTypeList } from '../../../constants/promiseTypes'
import { navigate } from '../../../nav'
import { canEditPromises } from '../adminAccess'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { NoAccessState } from '../components/NoAccessState'
import { setFlash } from '../flash'
import { useAdminAction } from '../useAdminAction'
import { useAdminResource } from '../useAdminResource'
import {
  formValuesFrom,
  needsReason,
  promiseFormErrorsFromApi,
  REASON_MAX,
  TITLE_MAX,
  toCreateInput,
  toUpdateInput,
  validatePromiseForm,
  type PromiseFormErrors,
  type PromiseFormValues,
} from './promiseForm'
import { PromiseNotFound } from './PromiseNotFound'
import { adminPromiseHref, adminPromisesListLocation } from './promiseRoutes'

type Lists = { subjects: SubjectWithCount[]; categories: CategoryAdmin[]; documents: DocumentOut[] }

/**
 * `#/admin/sluby/novy` and `#/admin/sluby/{id}/upravit` – the editor's form (no Figma screen;
 * built from the app's form parts). The political scientist only reads promises, so the form is
 * not offered to them at all (the backend would refuse it too).
 */
export function PromiseFormPage({ id }: { id?: number }) {
  const user = useCurrentUser()
  if (!canEditPromises(user)) return <NoAccessState message="Sľuby pridáva a upravuje redaktor. Tvoj účet ich môže len čítať." />
  return id === undefined ? <NewPromise /> : <EditPromise id={id} />
}

/** The three lists the form picks from, as one resource: the form waits for all of them and shows one error. */
function useLists(): ApiResource<Lists> {
  const subjects = useAdminResource((api, signal) => api.listSubjects({ signal }))
  const categories = useAdminResource((api, signal) => api.listCategories({ signal }))
  const documents = useAdminResource((api, signal) => api.listDocuments({ signal }))
  const all = [subjects, categories, documents]
  const reload = () => all.forEach(resource => resource.status === 'error' && resource.reload())
  if (subjects.status === 'error') return { ...subjects, reload }
  if (categories.status === 'error') return { ...categories, reload }
  if (documents.status === 'error') return { ...documents, reload }
  if (subjects.status === 'success' && categories.status === 'success' && documents.status === 'success') {
    return { status: 'success', data: { subjects: subjects.data, categories: categories.data, documents: documents.data }, reload }
  }
  return { status: 'loading', reload }
}

function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline">
      <ArrowLeftIcon aria-hidden="true" className="size-5" />
      {children}
    </a>
  )
}

function NewPromise() {
  const lists = useLists()
  return (
    <>
      <BackLink href={adminPromisesListLocation()}>Späť na zoznam sľubov</BackLink>
      <div className="mt-2">
        <AdminPageTitle title="Nový sľub">Uloží sa ako návrh. Na verejnom webe sa zobrazí až po schválení.</AdminPageTitle>
      </div>
      <div className="mt-8">
        <AdminResource resource={lists} loadingTitle="Pripravujem formulár…" errorTitle="Formulár sa nepodarilo pripraviť">
          {data => <PromiseForm lists={data} />}
        </AdminResource>
      </div>
    </>
  )
}

function EditPromise({ id }: { id: number }) {
  const promise = useAdminResource((api, signal) => api.getPromise(id, { signal }), [id])
  const lists = useLists()
  return (
    <>
      <BackLink href={adminPromiseHref(id)}>Späť na detail sľubu</BackLink>
      <div className="mt-2">
        <AdminResource resource={promise} loadingTitle="Načítavam sľub…" errorTitle="Sľub sa nepodarilo načítať" notFound={<PromiseNotFound />}>
          {data => (
            <>
              <AdminPageTitle title="Upraviť sľub">{data.title}</AdminPageTitle>
              <div className="mt-8">
                <AdminResource resource={lists} loadingTitle="Pripravujem formulár…" errorTitle="Formulár sa nepodarilo pripraviť">
                  {listData => <PromiseForm lists={listData} original={data} />}
                </AdminResource>
              </div>
            </>
          )}
        </AdminResource>
      </div>
    </>
  )
}

/** Field order, for moving focus to the first field with an error. */
const fieldOrder: (keyof PromiseFormValues)[] = ['subject', 'title', 'description', 'category', 'type', 'documentId', 'page', 'quote', 'reason']

function PromiseForm({ lists, original }: { lists: Lists; original?: PromiseAdminDetail }) {
  const [values, setValues] = useState(() => formValuesFrom(original))
  const [errors, setErrors] = useState<PromiseFormErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)

  const save = useAdminAction((api, input: ReturnType<typeof toCreateInput> | ReturnType<typeof toUpdateInput>) =>
    original ? api.updatePromise(original.id, input) : api.createPromise(input as ReturnType<typeof toCreateInput>),
  )

  // A failed save: errors at the fields, the backend's message above the buttons.
  useEffect(() => {
    if (!save.error) return
    const mapped = promiseFormErrorsFromApi(save.error)
    setErrors(mapped.fields)
    setMessage(mapped.message)
  }, [save.error])
  useEffect(() => {
    if (message) messageRef.current?.focus()
  }, [message])

  const set = <K extends keyof PromiseFormValues>(key: K, value: PromiseFormValues[K]) => {
    setValues(current => ({ ...current, [key]: value }))
    if (errors[key]) setErrors(current => ({ ...current, [key]: undefined }))
  }

  const reasonNeeded = needsReason(values, original)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setMessage(null)
    const found = validatePromiseForm(values, original)
    setErrors(found)
    const first = fieldOrder.find(key => found[key])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    if (original) {
      const changes = toUpdateInput(values, original)
      if (Object.keys(changes).length === 0) {
        setMessage('Žiadne zmeny na uloženie.')
        return
      }
      const saved = await save.run(changes)
      if (saved) {
        setFlash('Zmeny sú uložené.')
        navigate(adminPromiseHref(saved.id))
      }
    } else {
      const saved = await save.run(toCreateInput(values))
      if (saved) {
        setFlash('Sľub je pridaný ako návrh.')
        navigate(adminPromiseHref(saved.id), { replace: true })
      }
    }
  }

  const subjectOptions: SelectOption<string>[] = [
    { value: '', label: 'Vyber subjekt' },
    ...lists.subjects.map(subject => ({ value: subject.slug, label: subject.short_name ? `${subject.short_name} – ${subject.name}` : subject.name })),
  ]
  const categoryOptions: SelectOption<string>[] = [{ value: '', label: 'Bez kategórie' }, ...lists.categories.map(category => ({ value: category.slug, label: category.label }))]
  const typeOptions: SelectOption<PromiseType | ''>[] = [{ value: '', label: 'Neurčený' }, ...promiseTypeList.map(type => ({ value: type.key, label: type.label }))]
  const documentOptions: SelectOption<string>[] = [{ value: '', label: 'Bez dokumentu' }, ...lists.documents.map(document => ({ value: String(document.id), label: document.title }))]

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex max-w-[760px] flex-col gap-4">
      <AdminCard title="Sľub">
        <div className="flex flex-col gap-5">
          <Select label="Politický subjekt" name="subject" options={subjectOptions} value={values.subject} onChange={value => set('subject', value)} error={errors.subject} />
          <Input
            label="Názov"
            name="title"
            hint="Krátko a zrozumiteľne, napr. Zvýšime minimálnu mzdu na 60 % priemernej."
            value={values.title}
            onChange={event => set('title', event.target.value)}
            maxLength={TITLE_MAX}
            error={errors.title}
          />
          <Textarea
            label="Popis"
            name="description"
            hint="Čo presne strana sľúbila, vlastnými slovami."
            value={values.description}
            onChange={event => set('description', event.target.value)}
            rows={5}
            error={errors.description}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Kategória" name="category" optional options={categoryOptions} value={values.category} onChange={value => set('category', value)} error={errors.category} />
            <Select label="Typ sľubu" name="type" optional options={typeOptions} value={values.type} onChange={value => set('type', value)} error={errors.type} />
          </div>
        </div>
      </AdminCard>

      <AdminCard title="Zdroj sľubu">
        <p className="-mt-2 mb-5 text-sm text-muted">Dokument, strana a doslovná citácia sú potrebné na schválenie.</p>
        <div className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-[1fr_140px]">
            <Select label="Dokument" name="documentId" optional options={documentOptions} value={values.documentId} onChange={value => set('documentId', value)} error={errors.documentId} />
            <Input label="Strana" name="page" optional inputMode="numeric" value={values.page} onChange={event => set('page', event.target.value)} error={errors.page} />
          </div>
          <Textarea
            label="Doslovná citácia"
            name="quote"
            optional
            hint="Presne tak, ako je v dokumente."
            value={values.quote}
            onChange={event => set('quote', event.target.value)}
            rows={4}
            error={errors.quote}
          />
          {reasonNeeded && (
            <Textarea
              label="Zdôvodnenie zmeny citácie alebo strany"
              name="reason"
              hint="Povinné pri zmene už vyplnenej citácie alebo strany. Zapíše sa do auditnej stopy."
              value={values.reason}
              onChange={event => set('reason', event.target.value)}
              maxLength={REASON_MAX}
              rows={3}
              error={errors.reason}
            />
          )}
        </div>
      </AdminCard>

      {message && (
        <div ref={messageRef} tabIndex={-1} className="rounded-2xl outline-none">
          <Notice tone="error" role="alert">
            {message}
          </Notice>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <ButtonLink href={original ? adminPromiseHref(original.id) : adminPromisesListLocation()} variant="outline" size="sm">
          Zrušiť
        </ButtonLink>
        <Button type="submit" size="sm" loading={save.busy}>
          {original ? 'Uložiť zmeny' : 'Pridať sľub'}
        </Button>
      </div>
    </form>
  )
}
