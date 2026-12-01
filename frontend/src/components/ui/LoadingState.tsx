import { Spinner } from './Spinner'
import { StatePanel, type StateAction } from './StatePanel'

export type LoadingStateProps = {
  title?: string
  message?: string
  /** Optional, e.g. { label: 'Zrušiť', onClick } */
  action?: StateAction
  className?: string
}

/** Not in Figma – built from the empty-state panel so all three states look alike. */
export function LoadingState({ title = 'Načítavam…', message, action, className }: LoadingStateProps) {
  return (
    <StatePanel
      icon={<Spinner />}
      iconTone="bg-mint text-brand"
      title={title}
      message={message}
      action={action}
      actionVariant="outline"
      role="status"
      busy
      className={className}
    />
  )
}
