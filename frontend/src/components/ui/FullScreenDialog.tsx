import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/20/solid'
import { useModalDialog } from '../../hooks/useModalDialog'
import { usePresence } from '../../hooks/usePresence'
import { cx } from '../../lib/cx'
import { IconButton } from './IconButton'

export type FullScreenDialogProps = {
  open: boolean
  onClose: () => void
  /** Name of the dialog for screen readers (the visible top row shows `header`). */
  title: string
  /** Left part of the top row, e.g. the logo. */
  header?: ReactNode
  /** Label of the close button. */
  closeLabel?: string
  /** Where focus goes first (a CSS selector), e.g. the current page's link. */
  initialFocus?: string
  /**
   * Classes for the panel, including its background (default white). Passed as a whole,
   * because in Tailwind v4 a second background class would not reliably win.
   */
  className?: string
  children: ReactNode
}

/** Length of the slide-out animation (`--animate-drawer-out` in index.css). */
export const MENU_EXIT_MS = 240

/**
 * Modal dialog over the whole screen, e.g. the navigation menu on phones and tablets.
 * It slides in from the right edge and slides back out when closed (not with "reduce motion").
 * Its top row has the same height as the page's top bar, with the close button where the
 * opening button was. Escape and the close button close it, Tab stays inside and focus
 * returns to the button that opened it.
 */
export function FullScreenDialog({ open, onClose, title, header, closeLabel = 'Zavrieť', initialFocus, className = 'bg-white', children }: FullScreenDialogProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  useModalDialog(open, panelRef, onClose, initialFocus)
  const { mounted, closing } = usePresence(open, MENU_EXIT_MS)

  if (!mounted) return null
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      // While sliding out it is already closed: no clicks, no focus, hidden from screen readers.
      inert={closing}
      className={cx(
        'fixed inset-0 z-50 flex flex-col overflow-y-auto shadow-panel',
        closing ? 'motion-safe:animate-drawer-out' : 'motion-safe:animate-drawer-in',
        className,
      )}
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line/70 px-5 pt-[env(safe-area-inset-top)]">
        {header}
        <IconButton label={closeLabel} icon={<XMarkIcon />} onClick={onClose} className="ml-auto" />
      </div>
      <div className="flex flex-1 flex-col px-5 pt-6 pb-[calc(24px+env(safe-area-inset-bottom))]">{children}</div>
    </div>,
    document.body,
  )
}
