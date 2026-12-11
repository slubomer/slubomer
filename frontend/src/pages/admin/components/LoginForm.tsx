import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeftIcon, LockClosedIcon } from '@heroicons/react/20/solid'
import { authDetails, authErrorMessage, isTotpRequired } from '../../../api/auth'
import { isApiError } from '../../../api/errors'
import { useAuth } from '../../../auth/AuthProvider'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Notice, type NoticeTone } from '../../../components/ui/Notice'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { normalizeTotpCode, validateCredentials, validateTotpCode } from '../authValidation'
import { CodeCheckStatus } from './CodeCheckStatus'
import { ForgotPassword } from './ForgotPassword'
import { TotpCodeInput, type TotpCodeInputHandle } from './TotpCodeInput'

type Errors = { email?: string; password?: string; code?: string }

/** Why the user landed on the login page (set by AdminApp). */
export type LoginNotice = 'expired' | 'logged-out'

const notices: Record<LoginNotice, { tone: NoticeTone; text: string }> = {
  expired: { tone: 'warning', text: 'Platnosť prihlásenia vypršala. Prihlás sa znova.' },
  'logged-out': { tone: 'info', text: 'Odhlásenie prebehlo úspešne.' },
}

const copy = {
  credentials: { title: 'Vitaj späť!', text: 'Prihlásenie do redakcie Sľubomeru.' },
  totp: { title: 'Dvojfázové overenie', text: 'Zadaj 6-miestny kód z overovacej aplikácie v telefóne.' },
} as const

/** Email + password, then the 2FA code when the account has it on. AdminApp moves on once the user is logged in. */
export function LoginForm({ notice }: { notice?: LoginNotice }) {
  const { login } = useAuth()
  const [step, setStep] = useState<'credentials' | 'totp'>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<TotpCodeInputHandle>(null)

  useEffect(() => {
    if (step === 'totp') codeRef.current?.focus()
  }, [step])

  // `totpCode` is passed in, because the auto-submit after the 6th digit runs before the state with that digit renders.
  const attempt = async (totpCode: string) => {
    if (busy) return
    setFormError(null)

    if (step === 'credentials') {
      const found = validateCredentials(email, password)
      setErrors(found)
      if (found.email) return emailRef.current?.focus()
      if (found.password) return passwordRef.current?.focus()
    } else {
      const codeError = validateTotpCode(totpCode)
      setErrors({ code: codeError })
      if (codeError) return codeRef.current?.focus()
    }

    setBusy(true)
    try {
      await login({ email: email.trim(), password, totpCode: step === 'totp' ? normalizeTotpCode(totpCode) : undefined })
    } catch (error) {
      setBusy(false)
      if (step === 'credentials' && isTotpRequired(error)) {
        setStep('totp')
        return
      }
      if (step === 'totp' && isApiError(error) && error.detailText === authDetails.invalidTotp) {
        setErrors({ code: 'Nesprávny kód. Skontroluj čas v telefóne a skús aktuálny kód.' })
        setCode('')
        codeRef.current?.focus()
        return
      }
      setFormError(authErrorMessage(error))
      // There is no button in the 2FA step: clear the code, so typing it again sends it again.
      if (step === 'totp') {
        setCode('')
        codeRef.current?.focus()
      }
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void attempt(code)
  }

  const backToCredentials = () => {
    setStep('credentials')
    setCode('')
    setErrors({})
    setFormError(null)
    passwordRef.current?.focus()
  }

  const text = copy[step]
  const current = notice && step === 'credentials' ? notices[notice] : null
  return (
    <>
      <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-2xl bg-mint text-brand">
        <LockClosedIcon className="size-6" />
      </span>
      <h1 className="mt-5 text-[28px] font-bold leading-tight">{text.title}</h1>
      <p className="mt-2 text-[15px] text-muted">{text.text}</p>

      {current && (
        <Notice tone={current.tone} role="status" className="mt-6">
          {current.text}
        </Notice>
      )}

      <form noValidate onSubmit={submit} className="mt-7 flex flex-col gap-3.5">
        {/* Kept in the DOM in the 2FA step too, so password managers and the browser keep the values. */}
        <div className={step === 'credentials' ? 'flex flex-col gap-3.5' : 'hidden'}>
          <Input
            ref={emailRef}
            label="E-mail"
            type="email"
            autoComplete="username"
            value={email}
            onChange={event => setEmail(event.target.value)}
            error={errors.email}
          />
          <PasswordInput
            ref={passwordRef}
            label="Heslo"
            autoComplete="current-password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            error={errors.password}
          />
          <ForgotPassword />
        </div>

        {step === 'totp' && (
          <TotpCodeInput
            ref={codeRef}
            hint="Napríklad Google Authenticator, Microsoft Authenticator alebo Aegis."
            value={code}
            onChange={setCode}
            onComplete={full => void attempt(full)}
            error={errors.code}
          />
        )}

        {formError && (
          <Notice tone="error" role="alert">
            {formError}
          </Notice>
        )}

        {step === 'credentials' ? (
          <Button type="submit" loading={busy} fullWidth className="mt-2">
            Prihlásiť sa
          </Button>
        ) : (
          <>
            <CodeCheckStatus busy={busy} />
            <Button variant="ghost" onClick={backToCredentials} leftIcon={<ArrowLeftIcon />} className="self-center">
              Späť na e-mail a heslo
            </Button>
          </>
        )}
      </form>
    </>
  )
}
