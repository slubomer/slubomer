import type { CategoryAdmin, CategoryInput } from '../../../api/admin'
import { isApiError } from '../../../api/errors'
import { actionErrorMessage } from '../useAdminAction'

/** Limits of `CategoryCreate` in backend/app/schemas/admin.py. */
export const LABEL_MAX = 100
export const TAGLINE_MAX = 200

export type CategoryFormValues = { label: string; tagline: string }
export type CategoryFormErrors = Partial<Record<keyof CategoryFormValues, string>>

export function categoryValuesFrom(category?: CategoryAdmin): CategoryFormValues {
  return { label: category?.label ?? '', tagline: category?.tagline ?? '' }
}

export function validateCategoryForm(values: CategoryFormValues): CategoryFormErrors {
  const errors: CategoryFormErrors = {}
  const label = values.label.trim()
  if (!label) errors.label = 'Napíš názov kategórie.'
  else if (label.length > LABEL_MAX) errors.label = `Názov môže mať najviac ${LABEL_MAX} znakov.`
  if (values.tagline.trim().length > TAGLINE_MAX) errors.tagline = `Popis môže mať najviac ${TAGLINE_MAX} znakov.`
  return errors
}

export function toCategoryInput(values: CategoryFormValues): CategoryInput {
  return { label: values.label.trim(), tagline: values.tagline.trim() || null }
}

/** Only what changed, for `PATCH /admin/categories/{id}`; empty when nothing did. */
export function toCategoryUpdate(values: CategoryFormValues, category: CategoryAdmin): Partial<CategoryInput> {
  const next = toCategoryInput(values)
  const changes: Partial<CategoryInput> = {}
  if (next.label !== category.label) changes.label = next.label
  if (next.tagline !== category.tagline) changes.tagline = next.tagline
  return changes
}

/** A refused save: pydantic's list marks the fields, a taken name (409) goes to the name field. */
export function categoryErrorsFromApi(error: unknown): { fields: CategoryFormErrors; message: string } {
  const fields: CategoryFormErrors = {}
  if (isApiError(error) && error.kind === 'http' && error.status === 422 && Array.isArray(error.detail)) {
    for (const item of error.detail as { loc?: unknown[] }[]) {
      const field = Array.isArray(item?.loc) ? String(item.loc[item.loc.length - 1]) : ''
      if (field === 'label' || field === 'tagline') fields[field] = 'Skontroluj túto hodnotu.'
    }
    return { fields, message: 'Niektoré údaje nie sú platné. Oprav označené polia.' }
  }
  if (isApiError(error) && error.kind === 'http' && error.status === 409) {
    fields.label = 'Kategória s takým názvom už existuje.'
    return { fields, message: 'Kategória sa neuložila. Kategória s takým názvom už existuje.' }
  }
  return { fields, message: actionErrorMessage(error) }
}
