import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/20/solid'
import { useModalDialog } from '../../hooks/useModalDialog'
import { cx } from '../../lib/cx'
import { IconButton } from './IconButton'

export type SheetProps = {
  open: boolean
  onClose: () => void
  title: string
  /** Where focus goes first (a CSS selector); by default the selected option. */
  initialFocus?: string
  /**
   * `sheet` (default): a bottom sheet on phones, a centered dialog on desktop (Figma Sheet).
   * `dialog`: centered on every screen – for short "are you sure?" steps of an action.
   */
  variant?: 'sheet' | 'dialog'
  children: ReactNode
}

/**
 * Figma: Sheet – mobile bottom sheet (modal dialog), or a centered dialog with `variant="dialog"`.
 * The dimmed, blurred backdrop always covers the whole screen; a click on it closes the dialog.
 * Escape and the close button close it, Tab stays inside, focus returns to the opener.
 * Rendered into <body>, so `position: fixed` is not clipped by a parent with backdrop-filter.
 */
export function Sheet({ open, onClose, title, initialFocus = '[aria-checked="true"]', variant = 'sheet', children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // Focus `initialFocus` if it matches, otherwise the first focusable element.
  useModalDialog(open, panelRef, onClose, initialFocus)

  if (!open) return null
  return createPortal(
    <div
      className={cx(
        'fixed inset-0 z-50 flex flex-col',
        // Sheet – phone: at the bottom; desktop: centered (Figma Sheet, lg:*). Dialog – centered everywhere.
        variant === 'sheet' ? 'justify-end lg:items-center lg:justify-center lg:p-6' : 'items-center justify-center p-4 sm:p-6',
      )}
    >
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-ink/45 backdrop-blur-[2px] motion-safe:animate-fade-in" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          'relative w-full overflow-y-auto bg-white',
          variant === 'sheet'
            ? 'mx-auto max-h-[88dvh] max-w-[480px] rounded-t-[28px] px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] motion-safe:animate-sheet-up lg:max-w-[620px] lg:rounded-3xl lg:p-7 lg:motion-safe:animate-fade-in'
            : 'max-h-[calc(100dvh-2rem)] max-w-[520px] rounded-3xl p-5 motion-safe:animate-fade-in sm:p-7',
        )}
      >
        {variant === 'sheet' && <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line lg:hidden" />}
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold leading-tight text-ink">
            {title}
          </h2>
          <IconButton label="Zavrieť" icon={<XMarkIcon />} variant="soft" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
