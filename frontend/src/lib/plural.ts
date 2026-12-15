/**
 * Slovak count with the right word form: `pluralize(n, ['sľub', 'sľuby', 'sľubov'])`
 * → 1 sľub, 2–4 sľuby, 0 and 5+ sľubov.
 */
export function pluralize(count: number, [one, few, many]: readonly [string, string, string]): string {
  const word = count === 1 ? one : count >= 2 && count <= 4 ? few : many
  return `${count} ${word}`
}
