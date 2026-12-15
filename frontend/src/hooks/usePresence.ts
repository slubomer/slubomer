import { useEffect, useState } from 'react'

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Keeps an element on the page while its closing animation plays:
 * - `mounted` – render it at all (true from opening until the exit animation has finished),
 * - `closing` – it is on its way out; use the exit animation and make it inert.
 * With "reduce motion" switched on in the system there is no animation, so it goes at once.
 */
export function usePresence(open: boolean, exitMs: number): { mounted: boolean; closing: boolean } {
  const [mounted, setMounted] = useState(open)

  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }
    const timer = setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : exitMs)
    return () => clearTimeout(timer)
  }, [open, exitMs])

  return { mounted: open || mounted, closing: !open && mounted }
}
