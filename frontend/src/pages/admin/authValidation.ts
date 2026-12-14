import { PASSWORD_MIN_LENGTH } from '../../api/auth'

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateCredentials(email: string, password: string): { email?: string; password?: string } {
  const errors: { email?: string; password?: string } = {}
  if (!email.trim()) errors.email = 'Zadaj e-mail.'
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Zadaj platnú e-mailovú adresu.'
  if (!password) errors.password = 'Zadaj heslo.'
  return errors
}

/** Codes from authenticator apps: 6 digits; spaces (as some apps show them) are ignored. */
export function normalizeTotpCode(code: string): string {
  return code.replace(/\s+/g, '')
}

export function validateTotpCode(code: string): string | undefined {
  const digits = normalizeTotpCode(code)
  if (!digits) return 'Zadaj kód z aplikácie.'
  if (!/^\d{6}$/.test(digits)) return 'Kód má 6 číslic.'
  return undefined
}

export type PasswordForm = { current: string; next: string; repeat: string }

/** Same limits as the backend (min. 12 characters); the rest helps the user before sending. */
export function validatePasswordChange({ current, next, repeat }: PasswordForm): Partial<Record<keyof PasswordForm, string>> {
  const errors: Partial<Record<keyof PasswordForm, string>> = {}
  if (!current) errors.current = 'Zadaj súčasné heslo.'
  if (next.length < PASSWORD_MIN_LENGTH) errors.next = `Nové heslo musí mať aspoň ${PASSWORD_MIN_LENGTH} znakov.`
  else if (next.length > 128) errors.next = 'Nové heslo môže mať najviac 128 znakov.'
  else if (current && next === current) errors.next = 'Nové heslo sa musí líšiť od súčasného.'
  if (!errors.next && repeat !== next) errors.repeat = 'Heslá sa nezhodujú.'
  return errors
}
