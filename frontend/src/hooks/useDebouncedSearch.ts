import { useEffect, useRef, useState } from 'react'

/**
 * Search text that lives in the URL: the field updates at once, `commit` (which changes the URL
 * and so starts the request) runs only after a short pause in typing. When the URL changes from
 * outside (Back, a link), the field shows its text.
 *
 *   const [query, setQuery] = useDebouncedSearch(filters.q, text => update({ q: text }, { replace: true }))
 */
export function useDebouncedSearch(committed: string, commit: (text: string) => void, delayMs = 300): [string, (text: string) => void] {
  const [query, setQuery] = useState(committed)
  const commitRef = useRef(commit)
  commitRef.current = commit

  useEffect(() => {
    // Keep what is being typed if it only differs by spaces at the ends.
    setQuery(current => (current.trim() === committed ? current : committed))
  }, [committed])

  useEffect(() => {
    const text = query.trim()
    if (text === committed) return
    const timer = setTimeout(() => commitRef.current(text), delayMs)
    return () => clearTimeout(timer)
    // Only typing restarts the timer, not a new `committed` caused by the commit itself.
  }, [query, delayMs])

  return [query, setQuery]
}
