import type { VerdictKey } from '../constants/verdicts'

// API models live in src/api/types.ts; these aliases keep the shorter UI names.
export type {
  CategoryOut as Category,
  PromiseDetail,
  PromiseListItem,
  PromiseType,
  SubjectOut as Subject,
} from '../api/types'

/** Verdict counts per political subject, used by the charts. */
export type SubjectStats = {
  /** Display name in charts (short name when the subject has one). */
  subject: string
  /** Full name, for screen readers and the data table. */
  fullName?: string
  total: number
} & Record<VerdictKey, number>
