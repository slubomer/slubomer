import type { ReactNode } from 'react'
import { AdjustmentsHorizontalIcon } from '@heroicons/react/20/solid'
import { StatePanel, type StateAction } from './StatePanel'

export type EmptyStateProps = {
  title?: string
  message?: string
  /** e.g. { label: 'Zrušiť filtre', onClick } */
  action?: StateAction
  icon?: ReactNode
  className?: string
}

// Figma: empty result on the "Sľuby" screen.
export function EmptyState({
  title = 'Nič sme nenašli',
  message = 'Skús iné slovo alebo zruš filtre.',
  action,
  icon = <AdjustmentsHorizontalIcon />,
  className,
}: EmptyStateProps) {
  return <StatePanel icon={icon} iconTone="bg-sun-soft text-sun-ink" title={title} message={message} action={action} role="status" className={className} />
}
