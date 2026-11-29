import type { VerdictKey } from '../constants/verdicts'

/** Mirrors the backend `PromiseListItem` schema (`backend/app/schemas/promise.py`). */
export type Subject = {
  slug: string
  name: string
  short_name: string | null
}

export type Category = {
  slug: string
  label: string
  tagline: string | null
}

export type PromiseType = 'konkretny' | 'zakon' | 'stavba' | 'vagny'

export type PromiseListItem = {
  slug: string
  title: string
  type: PromiseType | null
  subject: Subject
  category: Category | null
  verdict: {
    value: VerdictKey
    explanation: string
    published_at: string | null
  } | null
}

/** Verdict counts per political subject, used by the charts. */
export type SubjectStats = {
  subject: string
  total: number
} & Record<VerdictKey, number>
