/**
 * Photo for a promise category: `public/assets/<category slug>.jpg`
 * (e.g. `skolstvo.jpg` for "Školstvo"). A new category only needs a new file.
 * Where no file exists, PromiseCard / DetailHeader fall back to the plain placeholder.
 */
export function categoryImageUrl(slug: string | null | undefined): string | undefined {
  return slug ? `/assets/${encodeURIComponent(slug)}.jpg` : undefined
}
