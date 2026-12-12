import { useRef, useState, type FormEvent } from 'react'
import { authErrorMessage, PASSWORD_MIN_LENGTH } from '../../../api/auth'
import { isApiError } from '../../../api/errors'
import { useAuth } from '../../../auth/AuthProvider'
import { Button } from '../../../components/ui/Button'
import { Notice } from '../../../components/ui/Notice'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { validatePasswordChange, type PasswordForm } from '../authValidation'

const empty: PasswordForm = { current: '', next: '', repeat: '' }

/** Current password + new password twice. The backend logs out the user's other sessions after a change. */
export function PasswordChangeForm() {
  const { api, updateUser, handleSessionError } = useAuth()
  const [form, setForm] = useState<PasswordForm>(empty)
  const [errors, setErrors] = useState<Partial<Record<keyof PasswordForm, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const refs = {
    current: useRef<HTMLInputElement>(null),
    next: useRef<HTMLInputElement>(null),
    repeat: useRef<HTMLInputElement>(null),
  }

  const set = (field: keyof PasswordForm, value: string) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setSaved(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    setSaved(false)
    const found = validatePasswordChange(form)
    setErrors(found)
    const first = (['current', 'next', 'repeat'] as const).find(field => found[field])
    if (first) return refs[first].current?.focus()

    setBusy(true)
    try {
      updateUser(await api.changePassword(form.current, form.next))
      setForm(empty)
      setSaved(true)
    } catch (error) {
      if (handleSessionError(error)) return
      // 401 here means the current password was wrong (not an expired session – that one is handled above).
      if (isApiError(error) && error.isUnauthorized) {
        setErrors({ current: authErrorMessage(error) })
        refs.current.current?.focus()
      } else {
        setFormError(authErrorMessage(error))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <PasswordInput
        ref={refs.current}
        label="Súčasné heslo"
        autoComplete="current-password"
        value={form.current}
        onChange={event => set('current', event.target.value)}
        error={errors.current}
      />
      <PasswordInput
        ref={refs.next}
        label="Nové heslo"
        autoComplete="new-password"
        hint={`Aspoň ${PASSWORD_MIN_LENGTH} znakov. Dlhé heslo je bezpečnejšie ako zložité.`}
        value={form.next}
        onChange={event => set('next', event.target.value)}
        error={errors.next}
      />
      <PasswordInput
        ref={refs.repeat}
        label="Nové heslo znova"
        autoComplete="new-password"
        value={form.repeat}
        onChange={event => set('repeat', event.target.value)}
        error={errors.repeat}
      />
      {formError && (
        <Notice tone="error" role="alert">
          {formError}
        </Notice>
      )}
      {/* Live region kept in the DOM, so the confirmation is announced when it appears. */}
      <div role="status" className="empty:hidden">
        {saved && <Notice tone="success">Heslo je zmenené. Na ostatných zariadeniach sa treba prihlásiť znova.</Notice>}
      </div>
      <Button type="submit" loading={busy} className="self-start">
        Zmeniť heslo
      </Button>
    </form>
  )
}
