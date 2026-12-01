export const tabs = [
  { id: 'home', path: '/', label: 'Prehľad' },
  { id: 'promises', path: '/sluby', label: 'Sľuby' },
  { id: 'how', path: '/ako-to-funguje', label: 'Ako to funguje' },
  { id: 'glossary', path: '/slovnik', label: 'Slovník' },
] as const

const routes = [...tabs, { id: 'data', path: '/otvorene-data', label: 'Otvorené dáta' }] as const
export type Page = (typeof routes)[number]['id']

/** Path part of a hash like `#/sluby/abc?q=x` → `/sluby/abc`. */
function hashPath(hash: string): string {
  const path = hash.replace(/^#/, '').split('?')[0]
  return path.length > 1 ? path.replace(/\/+$/, '') : path || '/'
}

/** Page for a hash; sub-paths (e.g. `#/sluby/<slug>`) and `?query` belong to their page. */
export function pageFromHash(hash: string): Page {
  const path = hashPath(hash)
  const exact = routes.find(route => route.path === path)
  if (exact) return exact.id
  return routes.find(route => route.path !== '/' && path.startsWith(`${route.path}/`))?.id ?? 'home'
}

export function pageHref(page: Page): string {
  return `#${routes.find(route => route.id === page)!.path}`
}

export function pageLabel(page: Page): string {
  return routes.find(route => route.id === page)!.label
}

/** Link to the promise list, optionally with a search query. */
export function promisesHref(query?: { q?: string }): string {
  const q = query?.q?.trim()
  return q ? `${pageHref('promises')}?${new URLSearchParams({ q })}` : pageHref('promises')
}

/** Link to a promise detail. */
export function promiseHref(slug: string): string {
  return `${pageHref('promises')}/${encodeURIComponent(slug)}`
}
