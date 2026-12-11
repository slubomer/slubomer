import { Spinner } from '../../../components/ui/Spinner'
import { cx } from '../../../lib/cx'

/**
 * Live status under the 2FA code boxes. The code is sent on its own after the 6th digit
 * (there is no button with a spinner), so this tells the user – and screen readers – that it is being checked.
 */
export function CodeCheckStatus({ busy, className }: { busy: boolean; className?: string }) {
  return (
    <p role="status" className={cx('flex min-h-5 items-center gap-2 text-sm font-semibold text-muted', className)}>
      {busy && (
        <>
          <Spinner className="size-4" />
          Overujem kód…
        </>
      )}
    </p>
  )
}
