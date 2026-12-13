import { ShieldCheckIcon, ShieldExclamationIcon } from '@heroicons/react/20/solid'
import { ButtonLink } from '../../../components/ui/Button'
import { adminHref } from '../../../nav'

/** Whether 2FA is on; when it is off, a link to turn it on. */
export function TwoFactorStatus({ enabled }: { enabled: boolean }) {
  if (enabled) {
    return (
      <p className="flex items-start gap-2.5 text-[15px]">
        <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-leaf-ink" />
        <span>
          <strong className="font-bold text-leaf-ink">Zapnuté.</strong> Pri prihlásení zadávaš aj kód z aplikácie.
        </span>
      </p>
    )
  }
  return (
    <>
      <p className="flex items-start gap-2.5 text-[15px]">
        <ShieldExclamationIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-sun-ink" />
        <span>
          <strong className="font-bold text-sun-deep">Vypnuté.</strong> Odporúčame ho zapnúť – ukradnuté heslo potom nestačí.
        </span>
      </p>
      <ButtonLink href={adminHref('totp')} variant="secondary" size="sm" className="mt-4">
        Zapnúť 2FA
      </ButtonLink>
    </>
  )
}
