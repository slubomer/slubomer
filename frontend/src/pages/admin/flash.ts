import { useEffect, useState } from 'react'

/*
 * A one-time success message for the next admin page, e.g. "Sľub je uložený." after the form
 * sends the browser to the detail. Kept in memory only; the page that shows it clears it.
 */
let pending: string | null = null

export function setFlash(message: string): void {
  pending = message
}

/**
 * The waiting message for this page, shown once. It is read during the first render and cleared
 * in an effect, so React's double render in development does not lose it.
 */
export function useFlash(): [string | null, (message: string | null) => void] {
  const [message, setMessage] = useState(() => pending)
  useEffect(() => {
    pending = null
  }, [])
  return [message, setMessage]
}
