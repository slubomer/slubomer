import { ArrowPathIcon, ExclamationTriangleIcon } from '@heroicons/react/20/solid'
import { StatePanel, type StateAction } from './StatePanel'

export type ErrorStateProps = {
  title?: string
  message?: string
  /** Shortcut for the usual "Skúsiť znova" action. */
  onRetry?: () => void
  /** Custom action; takes precedence over onRetry. */
  action?: StateAction
  className?: string
}

/** Not in Figma – built from the empty-state panel with the coral accent. */
export function ErrorState({
  title = 'Niečo sa pokazilo',
  message = 'Údaje sa nepodarilo načítať. Skús to o chvíľu znova.',
  onRetry,
  action,
  className,
}: ErrorStateProps) {
  const resolved = action ?? (onRetry ? { label: 'Skúsiť znova', onClick: onRetry, icon: <ArrowPathIcon /> } : undefined)
  return (
    <StatePanel
      icon={<ExclamationTriangleIcon />}
      iconTone="bg-coral-soft text-coral-ink"
      title={title}
      message={message}
      action={resolved}
      actionVariant="primary"
      role="alert"
      className={className}
    />
  )
}
