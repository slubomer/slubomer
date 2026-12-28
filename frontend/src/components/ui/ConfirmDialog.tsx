import type { FormEvent, ReactNode } from 'react'
import { Button } from './Button'
import { Notice } from './Notice'
import { Sheet } from './Sheet'

export type ConfirmDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  /** What will happen, in one or two sentences. */
  message: ReactNode
  confirmLabel: string
  /** `danger`: a red confirm button, for deleting something. */
  confirmVariant?: 'primary' | 'danger'
  cancelLabel?: string
  /** Called on confirm (also on Enter in a field); the dialog stays open while `busy`. */
  onConfirm: () => void
  busy?: boolean
  /** Why the action failed, shown above the buttons. */
  error?: string | null
  /** Extra fields, e.g. a required reason. Mark the one to focus with `data-autofocus`. */
  children?: ReactNode
}

/**
 * "Are you sure?" step for actions with consequences (approve, reject …), built on Sheet:
 * a dialog centred on every screen over a full-screen blurred backdrop. Focus starts on a field marked
 * `data-autofocus`, otherwise on "Zrušiť" – never on the action itself.
 */
export function ConfirmDialog({ open, onClose, title, message, confirmLabel, confirmVariant = 'primary', cancelLabel = 'Zrušiť', onConfirm, busy = false, error, children }: ConfirmDialogProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!busy) onConfirm()
  }
  return (
    <Sheet open={open} onClose={busy ? () => {} : onClose} title={title} initialFocus="[data-autofocus]" variant="dialog">
      <form onSubmit={submit} noValidate>
        <div className="text-[15px] text-muted">{message}</div>
        {children && <div className="mt-5">{children}</div>}
        {error && (
          <Notice tone="error" role="alert" className="mt-5">
            {error}
          </Notice>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy} data-autofocus>
            {cancelLabel}
          </Button>
          <Button type="submit" size="sm" variant={confirmVariant} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
