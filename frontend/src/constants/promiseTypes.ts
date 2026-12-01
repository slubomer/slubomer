import type { PromiseType } from '../api/types'

/** Promise types as in the backend `PromiseType` enum, with Slovak labels from the Figma filter. */
export const promiseTypeList: { key: PromiseType; label: string }[] = [
  { key: 'konkretny', label: 'Konkrétny' },
  { key: 'zakon', label: 'Zákon' },
  { key: 'stavba', label: 'Stavba' },
  { key: 'vagny', label: 'Vágny' },
]

export function isPromiseType(value: unknown): value is PromiseType {
  return typeof value === 'string' && promiseTypeList.some(type => type.key === value)
}
