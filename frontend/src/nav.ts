export const tabs = [
  { id: 'home', path: '/', label: 'Prehľad' },
  { id: 'promises', path: '/sluby', label: 'Sľuby' },
  { id: 'how', path: '/ako-to-funguje', label: 'Ako to funguje' },
  { id: 'glossary', path: '/slovnik', label: 'Slovník' },
] as const

const routes = [...tabs, { id: 'data', path: '/otvorene-data', label: 'Otvorené dáta' }] as const
export type Page = (typeof routes)[number]['id']

export function pageFromHash(hash: string): Page {
  return routes.find(route => `#${route.path}` === hash)?.id ?? 'home'
}

export function pageHref(page: Page): string {
  return `#${routes.find(route => route.id === page)!.path}`
}

export function pageLabel(page: Page): string {
  return routes.find(route => route.id === page)!.label
}
