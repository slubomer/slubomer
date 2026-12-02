/** Categories that share a photo with another one: slug → file name (without .jpg). */
const photoAliases: Record<string, string> = {
  // "Verejná správa" (sample data) uses the "Samospráva" photo.
  sprava: 'samosprava',
}

/**
 * Photo for a promise category: `public/assets/<category slug>.jpg`
 * (e.g. `skolstvo.jpg` for "Školstvo"). A new category only needs a new file.
 * Where no file exists, PromiseCard / DetailHeader fall back to the plain placeholder.
 */
export function categoryImageUrl(slug: string | null | undefined): string | undefined {
  if (!slug) return undefined
  return `/assets/${encodeURIComponent(photoAliases[slug] ?? slug)}.jpg`
}
