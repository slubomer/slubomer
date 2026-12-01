import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** Current `location.hash`, re-rendering on every change (also query-only changes like `?page=2`). */
export function useLocationHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash, () => '')
}
