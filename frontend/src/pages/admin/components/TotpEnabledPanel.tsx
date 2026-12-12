import { useEffect, useRef } from 'react'
import { ShieldCheckIcon } from '@heroicons/react/20/solid'
import { ButtonLink } from '../../../components/ui/Button'
import { adminHref } from '../../../nav'

/**
 * Shown when 2FA is on: right after turning it on (`justEnabled`, heading gets focus)
 * or when the user opens the setup page with 2FA already on.
 */
export function TotpEnabledPanel({ justEnabled }: { justEnabled: boolean }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (justEnabled) headingRef.current?.focus()
  }, [justEnabled])

  return (
    <section className="mx-auto max-w-[560px] rounded-3xl bg-white p-6 text-center ring-1 ring-line lg:p-8">
      <span aria-hidden="true" className="mx-auto flex size-14 items-center justify-center rounded-full bg-leaf-soft text-leaf-ink">
        <ShieldCheckIcon className="size-7" />
      </span>
      <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-2xl font-bold outline-none">
        {justEnabled ? 'Dvojfázové overenie je zapnuté' : 'Dvojfázové overenie už máš zapnuté'}
      </h1>
      <p className="mt-1.5 text-[15px] text-muted">Pri každom prihlásení zadáš okrem hesla aj kód z aplikácie.</p>
      <ButtonLink href={adminHref(justEnabled ? 'home' : 'account')} size="sm" className="mt-6">
        {justEnabled ? 'Pokračovať do redakcie' : 'Späť na môj účet'}
      </ButtonLink>
    </section>
  )
}
