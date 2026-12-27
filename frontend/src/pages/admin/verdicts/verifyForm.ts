import type { VerdictAdmin, VerifyVerdictInput } from '../../../api/admin'
import { isApiError } from '../../../api/errors'
import { toVerdictKey } from '../../../api/verdicts'
import type { VerdictKey } from '../../../constants/verdicts'
import { REASON_MAX, REASON_MIN } from '../promises/promiseForm'
import { actionErrorMessage } from '../useAdminAction'

/** What the political scientist fills in: the (possibly corrected) verdict and the reason for the check. */
export type VerifyValues = {
  /** Only a public value can be verified; '' = not chosen yet (the AI said "nedostatok informácií"). */
  value: VerdictKey | ''
  explanation: string
  reason: string
}

export type VerifyErrors = Partial<Record<keyof VerifyValues | 'form', string>>

type Verdict = Pick<VerdictAdmin, 'value' | 'explanation' | 'verified'>

/** The form starts with the verdict as it is, so confirming it needs only the reason. */
export function verifyValuesFrom(verdict: Verdict): VerifyValues {
  return { value: toVerdictKey(verdict.value) ?? '', explanation: verdict.explanation, reason: '' }
}

/** Does the form change the value? A value not chosen yet is no change. */
export function changesValue(values: VerifyValues, verdict: Verdict): boolean {
  return values.value !== '' && values.value !== verdict.value
}

/** Does the form change the value or the explanation (a correction, not just a confirmation)? */
export function isCorrection(values: VerifyValues, verdict: Verdict): boolean {
  return changesValue(values, verdict) || values.explanation.trim() !== verdict.explanation
}

/** The backend rules of `VerifyRequest` and `verdict_service.verify`, checked before sending. */
export function validateVerify(values: VerifyValues, verdict: Verdict): VerifyErrors {
  const errors: VerifyErrors = {}
  if (!values.value) errors.value = 'Vyber verdikt. „Nedostatok informácií“ sa nezverejňuje.'
  if (!values.explanation.trim()) errors.explanation = 'Napíš odôvodnenie verdiktu.'
  const reason = values.reason.trim()
  if (reason.length < REASON_MIN) errors.reason = 'Napíš, prečo verdikt potvrdzuješ alebo meníš (aspoň 3 znaky).'
  else if (reason.length > REASON_MAX) errors.reason = `Zdôvodnenie môže mať najviac ${REASON_MAX} znakov.`
  if (verdict.verified && !isCorrection(values, verdict)) errors.form = 'Verdikt už je overený politológom. Ak ho chceš opraviť, zmeň verdikt alebo odôvodnenie.'
  return errors
}

/** The request: the reason always, the value and explanation only when they change. */
export function toVerifyInput(values: VerifyValues, verdict: Verdict): VerifyVerdictInput {
  const input: VerifyVerdictInput = { reason: values.reason.trim() }
  const explanation = values.explanation.trim()
  if (values.value && changesValue(values, verdict)) input.value = values.value
  if (explanation !== verdict.explanation) input.explanation = explanation
  return input
}

const fieldsByName: Record<string, keyof VerifyValues> = { reason: 'reason', value: 'value', explanation: 'explanation' }

/**
 * A refused verification on the form: pydantic's list (422) marks the fields, the service's own
 * Slovak text ("Overenie potrebuje dôkaz …", "Verdikt už je overený …") goes above the buttons.
 */
export function verifyErrorsFromApi(error: unknown): VerifyErrors {
  if (isApiError(error) && error.kind === 'http' && error.status === 422 && Array.isArray(error.detail)) {
    const errors: VerifyErrors = {}
    for (const item of error.detail as { loc?: unknown[] }[]) {
      const field = fieldsByName[String(item.loc?.at(-1))]
      if (field) errors[field] = 'Skontroluj túto hodnotu.'
    }
    errors.form = 'Niektoré údaje nie sú platné. Oprav označené polia.'
    return errors
  }
  return { form: actionErrorMessage(error) }
}
