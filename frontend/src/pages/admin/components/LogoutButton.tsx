import { useState } from 'react'
import { ArrowRightStartOnRectangleIcon } from '@heroicons/react/20/solid'
import { authErrorMessage } from '../../../api/auth'
import { useAuth } from '../../../auth/AuthProvider'
import { Spinner } from '../../../components/ui/Spinner'

/** Logs out; a failure is passed up (`onError`) so the layout can show it outside the header. */
export function LogoutButton({ onError }: { onError: (message: string | null) => void }) {
  const { logout } = useAuth()
  const [busy, setBusy] = useState(false)

  const onClick = async () => {
    setBusy(true)
    onError(null)
    try {
      await logout()
    } catch (failure) {
      setBusy(false)
      onError(`Odhlásenie sa nepodarilo. ${authErrorMessage(failure)}`)
    }
  }

  return (
    // On phones only the icon fits next to the logo; the text stays for screen readers.
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy || undefined}
      className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-3 text-[15px] font-bold text-ink ring-1 ring-line transition hover:ring-brand/40 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 sm:px-4"
    >
      {busy ? <Spinner /> : <ArrowRightStartOnRectangleIcon aria-hidden="true" className="size-5" />}
      <span className="sr-only sm:not-sr-only">Odhlásiť sa</span>
    </button>
  )
}
