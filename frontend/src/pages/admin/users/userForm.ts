import { PASSWORD_MIN_LENGTH, roleLabels, type UserRole } from '../../../api/auth'
import { isApiError } from '../../../api/errors'
import { EMAIL_PATTERN } from '../authValidation'

/** Limits of `UserCreate` / `UserUpdate` in backend/app/schemas/user.py. */
export const NAME_MAX = 200
export const PASSWORD_MAX = 128

export const roleOrder: readonly UserRole[] = ['redaktor', 'overovatel', 'admin']

/** What each role may do (the groups in backend/app/api/deps.py), for the role picker and confirmations. */
export const roleDescriptions: Record<UserRole, string> = {
  redaktor: 'Pridáva, upravuje a schvaľuje sľuby, dokumenty a slovník.',
  overovatel: 'Redakčné dáta len číta a píše k sľubom komentáre.',
  admin: 'Môže všetko vrátane správy používateľov. Musí mať zapnutú 2FA.',
}

export const roleOptions = roleOrder.map(role => ({ value: role, label: roleLabels[role] }))

export function nameError(name: string): string | undefined {
  const value = name.trim()
  if (!value) return 'Zadaj meno a priezvisko.'
  if (value.length > NAME_MAX) return `Meno môže mať najviac ${NAME_MAX} znakov.`
  return undefined
}

export function emailError(email: string): string | undefined {
  const value = email.trim()
  if (!value) return 'Zadaj e-mail.'
  if (!EMAIL_PATTERN.test(value)) return 'Zadaj platnú e-mailovú adresu.'
  return undefined
}

/** Same rule as the backend's `Password`: long beats complex, so only the length counts. */
export function passwordError(password: string): string | undefined {
  if (!password) return 'Zadaj heslo alebo ho vygeneruj.'
  if (password.length < PASSWORD_MIN_LENGTH) return `Heslo musí mať aspoň ${PASSWORD_MIN_LENGTH} znakov.`
  if (password.length > PASSWORD_MAX) return `Heslo môže mať najviac ${PASSWORD_MAX} znakov.`
  return undefined
}

export type NewUserValues = { name: string; email: string; role: UserRole | ''; password: string }
export type NewUserErrors = Partial<Record<keyof NewUserValues, string>>

export const emptyNewUser: NewUserValues = { name: '', email: '', role: '', password: '' }

export function validateNewUser(values: NewUserValues): NewUserErrors {
  const errors: NewUserErrors = {
    name: nameError(values.name),
    email: emailError(values.email),
    role: values.role ? undefined : 'Vyber rolu.',
    password: passwordError(values.password),
  }
  return Object.fromEntries(Object.entries(errors).filter(([, text]) => text)) as NewUserErrors
}

// Letters and digits that can't be mistaken for each other when read out or copied by hand (no 0/O, 1/l/I).
const PASSWORD_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/**
 * A random password like `k7Qm-xR3t-Wp9a-Ze4n`: 16 characters from 56 (about 93 bits) in groups of four,
 * so it is easy to read out. Uses the browser's cryptographic generator; no modulo bias.
 */
export function generatePassword(random: (bytes: Uint8Array) => Uint8Array = bytes => crypto.getRandomValues(bytes)): string {
  const chars: string[] = []
  const limit = 256 - (256 % PASSWORD_ALPHABET.length)
  while (chars.length < 16) {
    for (const byte of random(new Uint8Array(32))) {
      if (byte < limit && chars.length < 16) chars.push(PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length])
    }
  }
  return [0, 4, 8, 12].map(start => chars.slice(start, start + 4).join('')).join('-')
}

const apiFields: Record<string, keyof NewUserValues> = { name: 'name', email: 'email', role: 'role', password: 'password' }

/**
 * A failed create or update, as field errors and one message. The backend's own Slovak texts are
 * kept: 409 "Používateľ s týmto e-mailom už existuje" (at the e-mail), 403 "Vlastný účet si nemôžeš…".
 */
export function userErrorsFromApi(error: unknown): { fields: NewUserErrors; message: string } {
  const fields: NewUserErrors = {}
  if (!isApiError(error)) return { fields, message: 'Niečo sa pokazilo. Skús to znova.' }
  if (Array.isArray(error.detail)) {
    for (const item of error.detail as { loc?: unknown[] }[]) {
      const field = Array.isArray(item?.loc) ? apiFields[String(item.loc[item.loc.length - 1])] : undefined
      if (field) fields[field] = 'Skontroluj túto hodnotu.'
    }
    return { fields, message: 'Niektoré údaje nie sú platné. Oprav označené polia.' }
  }
  const text = error.detailText
  if (error.status === 409 && text) {
    fields.email = text
    return { fields, message: 'Účet sa nevytvoril. Tento e-mail už má iný účet.' }
  }
  if (text && error.status >= 400 && error.status < 500) return { fields, message: text }
  return { fields, message: error.message }
}
