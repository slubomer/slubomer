import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { cx } from '../../lib/cx'

export type ScrollAreaProps = {
  /** How many records stay fully visible before the list scrolls. */
  visibleItems?: number
  /** Name of the scroll region for screen readers, e.g. "História zmien". */
  label: string
  /** One list element (<ul>/<ol>); its children are the records. */
  children: ReactNode
  className?: string
  ref?: Ref<HTMLDivElement>
}

/** How much of the next record peeks out under the last visible one, so it is clear there is more. */
const PEEK_PX = 28

/**
 * A list that shows its first `visibleItems` records and scrolls the rest (history, comments).
 * The height is measured from the records themselves, so records of any length fit; it is
 * measured again whenever the list changes size (a new record, an opened editor).
 * While it scrolls it is a focusable, named region, so the keyboard can scroll it too.
 */
export function ScrollArea({ visibleItems = 3, label, children, className, ref }: ScrollAreaProps) {
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [maxHeight, setMaxHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const list = box?.firstElementChild
    if (!box || !list) return
    const measure = () => {
      const items = list.children
      if (items.length <= visibleItems) return setMaxHeight(null)
      const last = items[visibleItems - 1].getBoundingClientRect()
      const top = list.getBoundingClientRect().top
      // Layout without sizes (tests): leave the list as it is.
      setMaxHeight(last.bottom > top ? Math.ceil(last.bottom - top) + PEEK_PX : null)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [visibleItems])

  const scrolls = maxHeight !== null
  return (
    <div
      ref={node => {
        boxRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      role={scrolls ? 'region' : undefined}
      aria-label={scrolls ? label : undefined}
      tabIndex={scrolls ? 0 : undefined}
      style={scrolls ? { maxHeight } : undefined}
      className={cx(
        scrolls && '-mr-2 overflow-y-auto overscroll-contain rounded-2xl pr-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand',
        className,
      )}
    >
      {children}
    </div>
  )
}
