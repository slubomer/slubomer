import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { XMarkIcon } from '@heroicons/react/20/solid'
import { useModalDialog } from '../../hooks/useModalDialog'
import { IconButton } from './IconButton'

export type SheetProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/**
 * Figma: Sheet – mobile bottom sheet (modal dialog).
 * Escape and the close button close it, Tab stays inside, focus returns to the opener.
 * Rendered into <body>, so `position: fixed` is not clipped by a parent with backdrop-filter.
 */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // Focus the selected option if there is one, otherwise the first focusable element.
  useModalDialog(open, panelRef, onClose, '[aria-checked="true"]')

  if (!open) return null
  return createPortal(
    // Phone: bottom sheet. Desktop: centered dialog (Figma Sheet, lg:*).
    <div className="fixed inset-0 z-50 mx-auto flex max-w-[480px] flex-col justify-end lg:max-w-none lg:items-center lg:justify-center lg:p-6">
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-ink/45 backdrop-blur-[2px] motion-safe:animate-fade-in" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[88dvh] overflow-y-auto rounded-t-[28px] bg-white px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] motion-safe:animate-sheet-up lg:w-full lg:max-w-[620px] lg:rounded-3xl lg:p-7 lg:motion-safe:animate-fade-in"
      >
        <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line lg:hidden" />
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
