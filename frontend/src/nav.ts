import { promiseFiltersToParams, type PromiseFilters } from './lib/promiseFilters'

export const tabs = [
  { id: 'home', path: '/', label: 'Prehľad' },
  { id: 'promises', path: '/sluby', label: 'Sľuby' },
  { id: 'how', path: '/ako-to-funguje', label: 'Ako to funguje' },
  { id: 'glossary', path: '/slovnik', label: 'Slovník' },
] as const

const routes = [...tabs, { id: 'data', path: '/otvorene-data', label: 'Otvorené dáta' }] as const
export type Page = (typeof routes)[number]['id']

/** Path part of a hash like `#/sluby/abc?q=x` → `/sluby/abc`. */
export function hashPath(hash: string): string {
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

/** Link to the promise list with optional search, filters and page (see lib/promiseFilters). */
export function promisesHref(filters?: Partial<PromiseFilters>): string {
  const search = promiseFiltersToParams(filters ?? {}).toString()
  return search ? `${pageHref('promises')}?${search}` : pageHref('promises')
}

/** Query parameters of a hash like `#/sluby?q=dane` (empty when there are none). */
export function hashQuery(hash: string): URLSearchParams {
  const index = hash.indexOf('?')
  return new URLSearchParams(index >= 0 ? hash.slice(index + 1) : '')
}

/**
 * Goes to an in-app link. `replace` changes the current history entry instead of adding one
 * (e.g. while typing in search), so Back does not step through every letter.
 */
export function navigate(href: string, { replace = false }: { replace?: boolean } = {}): void {
  if (window.location.hash === href) return
  if (replace) {
    window.history.replaceState(window.history.state, '', href)
    // replaceState does not fire hashchange; tell the listeners ourselves.
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = href
  }
}

/** Link to a promise detail. */
export function promiseHref(slug: string): string {
  return `${pageHref('promises')}/${encodeURIComponent(slug)}`
}

/** Link to the feedback form of a promise ("Našiel si chybu?"). */
export function promiseFeedbackHref(slug: string): string {
  return `${promiseHref(slug)}/namietka`
}

/** What the Sľuby tab shows for a hash: the list, a promise detail or its feedback form. */
export type PromisesRoute = { view: 'list' } | { view: 'detail'; slug: string } | { view: 'feedback'; slug: string }

export function promisesRoute(hash: string): PromisesRoute {
  const [, section, slug, sub] = hashPath(hash).split('/')
  if (section !== 'sluby' || !slug) return { view: 'list' }
  const decoded = decodeURIComponent(slug)
  return sub === 'namietka' ? { view: 'feedback', slug: decoded } : { view: 'detail', slug: decoded }
}

/** Link to one term of the public glossary: `#/slovnik/<slug>` opens the list with its explanation. */
export function glossaryTermHref(slug: string): string {
  return `${pageHref('glossary')}/${encodeURIComponent(slug)}`
}

/** The term a `#/slovnik/<slug>` hash opens, or null for the list (and for anything deeper or broken). */
export function glossarySlugFromHash(hash: string): string | null {
  const [, section, slug, ...rest] = hashPath(hash).split('/')
  if (section !== 'slovnik' || !slug || rest.length > 0) return null
  try {
    return decodeURIComponent(slug)
  } catch {
    return null
  }
}

// The last list URL (with its filters), so "Späť" from a detail returns to the same list.
let lastListHref: string | null = null

export function rememberListLocation(hash: string): void {
  if (promisesRoute(hash).view === 'list') lastListHref = hash || pageHref('promises')
}

export function listLocation(): string {
  return lastListHref ?? pageHref('promises')
}

/*
 * Editorial admin area (`#/admin/…`). Not in the public navigation: the team opens it directly.
 */
export type AdminView = 'home' | 'login' | 'account' | 'totp' | 'promises' | 'verdicts' | 'documents' | 'categories' | 'glossary' | 'audit' | 'system'

const adminPaths: Record<AdminView, string> = {
  home: '/admin',
  login: '/admin/prihlasenie',
  account: '/admin/ucet',
  totp: '/admin/2fa',
  promises: '/admin/sluby',
  verdicts: '/admin/overovanie',
  documents: '/admin/dokumenty',
  categories: '/admin/kategorie',
  glossary: '/admin/slovnik',
  audit: '/admin/audit',
  system: '/admin/sprava',
}

export function isAdminHash(hash: string): boolean {
  const path = hashPath(hash)
  return path === '/admin' || path.startsWith('/admin/')
}

/**
 * Admin view for a hash. Sub-paths belong to their section (`#/admin/sluby/12` → promises),
 * unknown ones fall back to the admin home.
 */
export function adminView(hash: string): AdminView {
  const path = hashPath(hash)
  const views = Object.keys(adminPaths) as AdminView[]
  return (
    views.find(view => adminPaths[view] === path) ??
    views.find(view => view !== 'home' && path.startsWith(`${adminPaths[view]}/`)) ??
    'home'
  )
}

/**
 * Link to an admin view. The login page may carry `spat` – where to go after logging in
 * (only admin paths, so the parameter can't send anyone elsewhere).
 */
export function adminHref(view: AdminView, returnTo?: AdminView): string {
  const href = `#${adminPaths[view]}`
  return view === 'login' && returnTo && returnTo !== 'login' ? `${href}?spat=${returnTo}` : href
}

/** The `spat` view of a login hash, if it names a known admin view. */
export function adminReturnTo(hash: string): AdminView | null {
  const value = hashQuery(hash).get('spat')
  return value && value !== 'login' && Object.hasOwn(adminPaths, value) ? (value as AdminView) : null
}
