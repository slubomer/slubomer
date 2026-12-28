import { useEffect, useRef, useState } from 'react'
import { PencilSquareIcon, PlusIcon } from '@heroicons/react/20/solid'
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import type { CategoryAdmin } from '../../../api/admin'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { DataTable, type DataTableColumn } from '../../../components/ui/DataTable'
import { Input } from '../../../components/ui/Input'
import { Notice } from '../../../components/ui/Notice'
import { StatePanel } from '../../../components/ui/StatePanel'
import { Textarea } from '../../../components/ui/Textarea'
import { useLocationHash } from '../../../hooks/useLocationHash'
import { pluralize } from '../../../lib/plural'
import { adminHref, hashPath, navigate } from '../../../nav'
import { canEditCategories } from '../adminAccess'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useAdminAction } from '../useAdminAction'
import { useAdminResource } from '../useAdminResource'
import {
  categoryErrorsFromApi,
  categoryValuesFrom,
  LABEL_MAX,
  TAGLINE_MAX,
  toCategoryInput,
  toCategoryUpdate,
  validateCategoryForm,
  type CategoryFormErrors,
  type CategoryFormValues,
} from './categoryForm'

const pluralCategories = (count: number) => pluralize(count, ['kategória', 'kategórie', 'kategórií'])

/** `#/admin/kategorie` – one page; anything below it is a wrong address. */
export function CategoriesSection() {
  const path = hashPath(useLocationHash())
  if (path.split('/').filter(Boolean).length > 2) {
    return (
      <StatePanel
        icon={<MagnifyingGlassIcon />}
        iconTone="bg-sun-soft text-sun-ink"
        title="Stránka sa nenašla"
        message="Adresa nevedie na žiadnu časť správy kategórií."
        action={{ label: 'Na zoznam kategórií', onClick: () => navigate(adminHref('categories')) }}
      />
    )
  }
  return <CategoryListPage />
}

/** Which dialog is open: a new category, or the one being edited. */
type Editing = { mode: 'new' } | { mode: 'edit'; category: CategoryAdmin } | null

/**
 * The categories promises are sorted into (F-16). The editor adds and renames them; the political
 * scientist only reads. The backend can't delete a category, and its slug stays after a rename,
 * so `?category=…` links keep working.
 */
export function CategoryListPage() {
  const user = useCurrentUser()
  const canEdit = canEditCategories(user)
  const categories = useAdminResource((api, signal) => api.listCategories({ signal }), [], { keepPreviousData: true })
  const [editing, setEditing] = useState<Editing>(null)
  const [done, setDone] = useState<string | null>(null)

  const columns: DataTableColumn<CategoryAdmin>[] = [
    { key: 'label', header: 'Názov', primary: true, className: 'min-w-[180px]', cell: category => <span className="font-semibold">{category.label}</span> },
    {
      key: 'tagline',
      header: 'Popis',
      className: 'min-w-[240px]',
      cell: category => category.tagline ?? <span className="text-muted">Bez popisu</span>,
    },
    { key: 'slug', header: 'Adresa', cell: category => <code className="text-sm text-muted">{category.slug}</code> },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: 'Akcie',
            alignEnd: true,
            cell: (category: CategoryAdmin) => (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<PencilSquareIcon />}
                aria-label={`Upraviť kategóriu ${category.label}`}
                onClick={() => {
                  setDone(null)
                  setEditing({ mode: 'edit', category })
                }}
              >
                Upraviť
              </Button>
            ),
          },
        ]
      : []),
  ]

  const saved = (message: string) => {
    setEditing(null)
    setDone(message)
    categories.reload()
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <AdminPageTitle title="Kategórie">Témy, do ktorých sa triedia sľuby. Kategória sa nedá zmazať, len premenovať.</AdminPageTitle>
        </div>
        {canEdit && (
          <Button
            leftIcon={<PlusIcon />}
            size="sm"
            className="px-5"
            onClick={() => {
              setDone(null)
              setEditing({ mode: 'new' })
            }}
          >
            Pridať kategóriu
          </Button>
        )}
      </div>

      {!canEdit && (
        <Notice tone="info" className="mt-6">
          Kategórie pridáva a upravuje redaktor. Ty ich môžeš len prezerať.
        </Notice>
      )}
      {done && (
        <Notice tone="success" role="status" className="mt-6">
          {done}
        </Notice>
      )}

      <div className="mt-6">
        <AdminResource resource={categories} loadingTitle="Načítavam kategórie…" errorTitle="Kategórie sa nepodarilo načítať">
          {list => (
            <>
              <p className="mb-3 text-sm text-muted">{pluralCategories(list.length)}</p>
              <DataTable
                caption="Kategórie sľubov"
                columns={columns}
                rows={list}
                rowKey={category => category.id}
                emptyText="Zatiaľ tu nie je žiadna kategória."
                stackOnMobile
                busy={categories.status === 'loading'}
              />
            </>
          )}
        </AdminResource>
      </div>

      {editing && (
        <CategoryDialog
          key={editing.mode === 'edit' ? editing.category.id : 'new'}
          category={editing.mode === 'edit' ? editing.category : undefined}
          onClose={() => setEditing(null)}
          onSaved={saved}
        />
      )}
    </>
  )
}

/** Adds a category, or renames one (`category`). Only what changed is sent. */
function CategoryDialog({ category, onClose, onSaved }: { category?: CategoryAdmin; onClose: () => void; onSaved: (message: string) => void }) {
  const [values, setValues] = useState<CategoryFormValues>(() => categoryValuesFrom(category))
  const [errors, setErrors] = useState<CategoryFormErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const fieldsRef = useRef<HTMLDivElement>(null)
  const save = useAdminAction((api, values: CategoryFormValues) =>
    category ? api.updateCategory(category.id, toCategoryUpdate(values, category)) : api.createCategory(toCategoryInput(values)),
  )

  useEffect(() => {
    if (!save.error) return
    const mapped = categoryErrorsFromApi(save.error)
    setErrors(mapped.fields)
    setMessage(mapped.message)
  }, [save.error])

  const set = (key: keyof CategoryFormValues, value: string) => {
    setValues(current => ({ ...current, [key]: value }))
    if (errors[key]) setErrors(current => ({ ...current, [key]: undefined }))
  }

  const confirm = async () => {
    setMessage(null)
    const found = validateCategoryForm(values)
    setErrors(found)
    const first = (['label', 'tagline'] as const).find(key => found[key])
    if (first) {
      fieldsRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    // Nothing changed: nothing to send.
    if (category && Object.keys(toCategoryUpdate(values, category)).length === 0) return onClose()
    const result = await save.run(values)
    if (result) onSaved(category ? `Kategória ${result.label} je uložená.` : `Kategória ${result.label} je pridaná.`)
  }

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={category ? 'Upraviť kategóriu' : 'Nová kategória'}
      message={
        category
          ? 'Adresa kategórie ostane rovnaká, odkazy na ňu budú fungovať aj po premenovaní.'
          : 'Adresa kategórie vznikne z názvu a neskôr sa už nezmení.'
      }
      confirmLabel={category ? 'Uložiť kategóriu' : 'Pridať kategóriu'}
      onConfirm={confirm}
      busy={save.busy}
      error={message}
    >
      <div ref={fieldsRef} className="flex flex-col gap-5">
        <Input label="Názov" name="label" autoComplete="off" value={values.label} onChange={event => set('label', event.target.value)} maxLength={LABEL_MAX} error={errors.label} data-autofocus />
        <Textarea
          label="Popis"
          name="tagline"
          optional
          rows={3}
          hint="Jedna veta o tom, čo do kategórie patrí."
          value={values.tagline}
          onChange={event => set('tagline', event.target.value)}
          maxLength={TAGLINE_MAX}
          showCount
          error={errors.tagline}
        />
      </div>
    </ConfirmDialog>
  )
}
