import { useEffect, useRef, useState } from 'react'
import { QrCodeIcon } from '@heroicons/react/20/solid'
import { authDetails, authErrorMessage, needsTotpSetup, type TotpSetup } from '../../api/auth'
import { isApiError } from '../../api/errors'
import { useAuth, useCurrentUser } from '../../auth/AuthProvider'
import { Button } from '../../components/ui/Button'
import { Notice } from '../../components/ui/Notice'
import { normalizeTotpCode, validateTotpCode } from './authValidation'
import { AdminPageTitle } from './components/AdminPageTitle'
import { CodeCheckStatus } from './components/CodeCheckStatus'
import { SetupStep } from './components/SetupStep'
import { TotpCodeInput, type TotpCodeInputHandle } from './components/TotpCodeInput'
import { TotpEnabledPanel } from './components/TotpEnabledPanel'
import { TotpQrCode } from './components/TotpQrCode'

/** `#/admin/2fa` – turn on two-factor login (required for admins). */
export function TotpSetupPage() {
  const { api, updateUser, handleSessionError } = useAuth()
  const user = useCurrentUser()
  const forced = needsTotpSetup(user)
  const [setup, setSetup] = useState<TotpSetup | null>(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)
  const codeRef = useRef<TotpCodeInputHandle>(null)

  useEffect(() => {
    if (setup) codeRef.current?.focus()
  }, [setup])

  const start = async () => {
    setStarting(true)
    setStartError(null)
    try {
      setSetup(await api.startTotpSetup())
    } catch (error) {
      if (!handleSessionError(error)) setStartError(authErrorMessage(error))
    } finally {
      setStarting(false)
    }
  }

  // `value` is passed in, because the auto-submit after the 6th digit runs before the state with that digit renders.
  const confirm = async (value: string) => {
    if (confirming) return
    const invalid = validateTotpCode(value)
    setCodeError(invalid)
    if (invalid) return codeRef.current?.focus()

    setConfirming(true)
    try {
      await api.confirmTotp(normalizeTotpCode(value))
      setDone(true)
      updateUser({ ...user, totp_enabled: true })
    } catch (error) {
      if (handleSessionError(error)) return
      setCodeError(
        isApiError(error) && error.detailText === authDetails.invalidTotp
          ? 'Nesprávny kód. Skontroluj čas v telefóne a skús aktuálny kód.'
          : authErrorMessage(error),
      )
      setCode('')
      codeRef.current?.focus()
    } finally {
      setConfirming(false)
    }
  }

  if (done || user.totp_enabled) return <TotpEnabledPanel justEnabled={done} />

  return (
    <div className="mx-auto max-w-[720px]">
      <AdminPageTitle title="Dvojfázové overenie">
        Okrem hesla budeš pri prihlásení zadávať aj kód z telefónu. Ukradnuté heslo potom nestačí.
      </AdminPageTitle>

      {forced && (
        <Notice tone="warning" className="mt-5">
          Ako administrátor musíš mať dvojfázové overenie zapnuté. Bez neho sa do správy nedostaneš.
        </Notice>
      )}

      <ol className="mt-6 flex flex-col gap-3">
        <SetupStep n={1} title="Nainštaluj si overovaciu aplikáciu">
          <p className="text-[15px] text-muted">Napríklad Google Authenticator, Microsoft Authenticator alebo Aegis.</p>
        </SetupStep>

        <SetupStep n={2} title="Naskenuj QR kód">
          {setup ? (
            <TotpQrCode setup={setup} />
          ) : (
            <>
              <p className="text-[15px] text-muted">Kód vytvoríme len pre teba. Nikomu ho neukazuj.</p>
              <Button variant="secondary" size="sm" loading={starting} onClick={start} leftIcon={<QrCodeIcon />} className="mt-4">
                Zobraziť QR kód
              </Button>
              {startError && (
                <Notice tone="error" role="alert" className="mt-3">
                  {startError}
                </Notice>
              )}
            </>
          )}
        </SetupStep>

        <SetupStep n={3} title="Over kód z aplikácie">
          {/* No button: the 6th digit sends the code and turns 2FA on. */}
          <TotpCodeInput
            ref={codeRef}
            hideLabel
            hint="Po zadaní poslednej číslice sa kód overí sám."
            disabled={!setup}
            value={code}
            onChange={setCode}
            onComplete={full => void confirm(full)}
            error={codeError}
            className="max-w-[400px]"
          />
          <CodeCheckStatus busy={confirming} className="mt-3" />
        </SetupStep>
      </ol>
    </div>
  )
}
