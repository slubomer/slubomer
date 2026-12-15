import { useState } from 'react'
import { ArrowRightStartOnRectangleIcon } from '@heroicons/react/20/solid'
import { authErrorMessage } from '../../../api/auth'
import { useAuth } from '../../../auth/AuthProvider'
import { Button } from '../../../components/ui/Button'

/** Logs out; a failure is passed up (`onError`) so the layout can show it outside the header. */
export function LogoutButton({ onError, className }: { onError: (message: string | null) => void; className?: string }) {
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
    <Button variant="outline" size="sm" loading={busy} leftIcon={<ArrowRightStartOnRectangleIcon />} onClick={onClick} className={className}>
      Odhlásiť sa
    </Button>
  )
}
