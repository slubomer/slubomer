import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Button, type ButtonVariant } from './Button'

export type StateAction = {
  label: string
  onClick: () => void
  icon?: ReactNode
}

export type StatePanelProps = {
  icon: ReactNode
  /** Classes for the round icon tile (background + text color). */
  iconTone: string
  title: string
  message?: string
  action?: StateAction
  actionVariant?: ButtonVariant
  role?: 'status' | 'alert'
  busy?: boolean
  className?: string
}

/** Shared shell of Loading/Empty/Error states (Figma: "Nič sme nenašli" panel). */
export function StatePanel({ icon, iconTone, title, message, action, actionVariant = 'secondary', role, busy, className }: StatePanelProps) {
  return (
    <div
      role={role}
      aria-live={role === 'status' ? 'polite' : undefined}
      aria-busy={busy || undefined}
      className={cx('rounded-3xl bg-white px-6 py-10 text-center ring-1 ring-line', className)}
    >
      <span aria-hidden="true" className={cx('mx-auto flex size-14 items-center justify-center rounded-full [&>svg]:size-7', iconTone)}>
        {icon}
      </span>
      <p className="mt-4 text-lg font-bold text-ink">{title}</p>
      {message && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{message}</p>}
      {action && (
        <Button variant={actionVariant} size="sm" onClick={action.onClick} leftIcon={action.icon} className="mt-5">
          {action.label}
        </Button>
      )}
    </div>
  )
}
