/** Page numbers with gaps for the paginator, e.g. `1 … 4 5 6 … 10` (Figma Sľuby screen). */
export function pageItems(current: number, total: number): (number | 'gap')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = [...new Set([1, total, current - 1, current, current + 1])]
    .filter(n => n >= 1 && n <= total)
    .sort((a, b) => a - b)
  const items: (number | 'gap')[] = []
  pages.forEach((n, i) => {
    if (i > 0 && n - pages[i - 1] > 1) items.push('gap')
    items.push(n)
  })
  return items
}

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize))
}
