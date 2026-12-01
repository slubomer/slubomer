/** Category tag colors from the Figma prototype (bg + text pairs). */
export const categoryTones = {
  coral: 'bg-coral text-white',
  sun: 'bg-sun text-ink',
  sky: 'bg-sky text-white',
  lilac: 'bg-lilac text-white',
  neutral: 'bg-white text-ink',
} as const

export type CategoryTone = keyof typeof categoryTones
