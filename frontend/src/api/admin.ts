/**
 * Editorial admin API (`/admin/…` in backend/app/api/routes/admin_*.py).
 *
 * Every call needs the session cookie and the right role (see app/api/deps.py):
 * 401 "Prihlás sa" = no valid session, 403 = this account type may not do it.
 * The section screens add their calls here as they are built.
 */
import type { AuthUser, UserRole } from './auth'
import { createSessionClient, type ApiClient, type RequestOptions } from './client'
import type { ApiVerdictValue, CategoryOut, DocumentOut, EvidenceRole, GlossaryTermOut, Page, PromiseType, SubjectOut, SubjectWithCount, VoteOut } from './types'

type CallOptions = Pick<RequestOptions, 'signal' | 'timeoutMs'>

/** `UserOut` – the same shape as the logged-in user. */
export type TeamMember = AuthUser

/** `UserCreate` (schemas/user.py): the admin sets the first password; 2FA the person sets up themselves. */
export type UserCreateInput = { email: string; name: string; role: UserRole; password: string }

/**
 * `UserUpdate`: only the sent fields change. A new `password` or `is_active: false` logs the person
 * out everywhere; a new password also unlocks an account locked after failed logins. The e-mail can't change.
 */
export type UserUpdateInput = Partial<{ name: string; role: UserRole; is_active: boolean; password: string }>

// --- Promises (schemas/admin.py) ------------------------------------------------

/** `PromiseState`: a draft is not public yet, a rejected promise is hidden for good. */
export type PromiseState = 'navrh' | 'schvaleny' | 'zamietnuty'

/** `VerdictState`: where a verdict version is in the review flow. */
export type VerdictState = 'navrh' | 'vrateny' | 'publikovany' | 'nahradeny'

export type PromiseAdminItem = {
  id: number
  slug: string
  title: string
  state: PromiseState
  type: PromiseType | null
  ai_generated: boolean
  subject: SubjectOut
  category: CategoryOut | null
  created_at: string
}

export type EvidenceAdmin = {
  id: number
  role: EvidenceRole
  page: number | null
  quote: string | null
  vote: VoteOut | null
  ai_generated: boolean
  document: DocumentOut
}

/** Every verdict version, including drafts the public never sees. */
export type VerdictAdmin = {
  id: number
  version: number
  value: ApiVerdictValue
  explanation: string
  state: VerdictState
  confidence: number | null
  ai_generated: boolean
  /** Verified by a political scientist ("overený politológom"); the text may still be the AI's. */
  verified: boolean
  reviewer_role: string | null
  review_reason: string | null
  created_at: string
  published_at: string | null
}

export type CommentAdmin = {
  id: number
  author_id: number | null
  author_role: string
  text: string
  created_at: string
  updated_at: string | null
}

export type PromiseAdminDetail = PromiseAdminItem & {
  description: string
  quote: string | null
  page: number | null
  document: DocumentOut | null
  evidence: EvidenceAdmin[]
  /** Newest first. */
  verdicts: VerdictAdmin[]
  /** Oldest first. */
  comments: CommentAdmin[]
}

/** Query of `GET /admin/promises`. */
export type AdminPromiseQuery = {
  q?: string
  subject?: string
  category?: string
  state?: PromiseState
  without_category?: boolean
  page?: number
  page_size?: number
}

/** `PromiseCreate`: subject and category by slug; a new promise starts as a draft. */
export type PromiseCreateInput = {
  subject: string
  title: string
  description: string
  category: string | null
  type: PromiseType | null
  document_id: number | null
  quote: string | null
  page: number | null
}

/** `PromiseUpdate`: only the sent fields change. Changing a filled-in quote or page needs `reason`. */
export type PromiseUpdateInput = Partial<PromiseCreateInput> & { reason?: string }


// --- Verdict verification (schemas/verdict.py) ------------------------------------

/** One row of `GET /admin/verdicts`: the current verdict (published or draft) of a promise. */
export type VerdictQueueItem = {
  id: number
  version: number
  value: ApiVerdictValue
  explanation: string
  state: VerdictState
  confidence: number | null
  ai_generated: boolean
  verified: boolean
  reviewer_role: string | null
  published_at: string | null
  promise: { id: number; slug: string; title: string; subject: SubjectOut }
}

/** `oldest` = oldest first, `confidence` = the least certain AI verdicts first. */
export type VerdictQueueSort = 'oldest' | 'confidence'

/** The states `GET /admin/verdicts` lists: only current verdicts. */
export type CurrentVerdictState = Extract<VerdictState, 'publikovany' | 'navrh'>

/** Query of `GET /admin/verdicts`. */
export type AdminVerdictQuery = {
  verified?: boolean
  value?: ApiVerdictValue
  state?: CurrentVerdictState
  subject?: string
  sort?: VerdictQueueSort
  page?: number
  page_size?: number
}

/** `VerifyRequest`: the reason is required; send `value` or `explanation` only to correct them. */
export type VerifyVerdictInput = { reason: string; value?: ApiVerdictValue; explanation?: string }

// --- Promise import (schemas/promise_import.py) ------------------

export type PromiseImportVote = {
  faza: string
  vysledok: string
  strana_za: number
  clenov_strany: number
  celkom_za: number
  pritomnych: number
}

export type PromiseImportEvidence = {
  typ: 'hlasovanie' | 'uznesenie_vlady' | 'zmluva' | 'tender' | 'zakon'
  zdroj: string
  datum?: string | null
  hlasovanie?: PromiseImportVote | null
}

export type PromiseImportItem = {
  strana: string
  nazov: string
  telo: string
  citacia?: string | null
  strana_programu?: number | null
  zdroj?: string | null
  program_url?: string | null
  tema?: string | null
  typ?: PromiseType | null
  stav?:
      | 'splnene'
      | 'ciastocne'
      | 'porusene'
      | 'nesplnene'
      | 'nedostatok_informacii'
      | null
  zdovodnenie?: string | null
  confidence?: number | null
  vyhodnotenie?: PromiseImportEvidence[]
}

export type PromiseImportFile = {
  meta?: Record<string, unknown> & {
    schema_verzia?: string | null
    generovane_ai?: boolean
    aktualizovane?: string | null
  }
  sluby: PromiseImportItem[]
}

export type PromiseImportResult = {
  created: number
  updated: number
  skipped: number
  verdicts: number
  evidence: number
}


/** `CategoryAdminOut` (`GET /admin/categories`). */
export type CategoryAdmin = CategoryOut & { id: number }

/** `CategoryCreate` / `CategoryUpdate`: the slug comes from the first name and never changes. */
export type CategoryInput = { label: string; tagline: string | null }

// --- Glossary (schemas/admin.py) -------------------------------------------------

/** `GlossaryTermAdminOut` (`GET /admin/glossary`). */
export type GlossaryTermAdmin = GlossaryTermOut & { id: number }

/**
 * `GlossaryTermCreate` / `GlossaryTermUpdate`. `stems` are regex sources the public promise page
 * uses to highlight the term (see `glossaryStems.ts`); empty = only the exact name (abbreviations).
 */
export type GlossaryTermInput = {
  name: string
  short: string
  long: string | null
  example: string | null
  wiki_url: string | null
  source_name: string | null
  stems: string[]
}

// --- Audit log (schemas/audit.py) -------------------------------------------------

export type AuditEntry = {
  id: number
  /** null = the system (import, command line). */
  actor: { id: number; name: string } | null
  action: string
  entity: string
  entity_id: number | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  reason: string | null
  created_at: string
}

export function createAdminApi(client: ApiClient = createSessionClient()) {
  return {
    /** `GET /admin/users` – all team accounts. Admin only (with 2FA). */
    listUsers: (options?: CallOptions) => client.get<TeamMember[]>('/admin/users', options),

    /** `POST /admin/users` – a new team account. 409 when the e-mail is taken. */
    createUser: (input: UserCreateInput) => client.post<TeamMember>('/admin/users', input),

    /** `PATCH /admin/users/{id}` – name, role, active state or a new password. 403 for taking away your own access. */
    updateUser: (id: number, input: UserUpdateInput) => client.patch<TeamMember>(`/admin/users/${id}`, input),

    /** `GET /admin/promises` – drafts and rejected ones too, oldest first. Editor and political scientist. */
    listPromises: (query: AdminPromiseQuery, options?: CallOptions) =>
      client.get<Page<PromiseAdminItem>>('/admin/promises', { ...options, query: { ...query, without_category: query.without_category || undefined } }),

    /** `GET /admin/promises/{id}` – with evidence, every verdict version and comments. */
    getPromise: (id: number, options?: CallOptions) => client.get<PromiseAdminDetail>(`/admin/promises/${id}`, options),

    /** `POST /admin/promises` – a new draft. Editor only. */
    createPromise: (input: PromiseCreateInput) => client.post<PromiseAdminDetail>('/admin/promises', input),

    /** POST /admin/promises/import – imports promises, verdicts and evidence. */
    importPromises: (
        input: PromiseImportFile,
        options?: CallOptions,
    ) =>
        client.post<PromiseImportResult>(
            '/admin/promises/import',
            input,
            options,
        ),

    /** `PATCH /admin/promises/{id}` – only the sent fields. Editor only. */
    updatePromise: (id: number, input: PromiseUpdateInput) => client.patch<PromiseAdminDetail>(`/admin/promises/${id}`, input),

    /** `POST /admin/promises/{id}/approve` – shows it on the public web; needs the quote, page and document. */
    approvePromise: (id: number) => client.post<PromiseAdminDetail>(`/admin/promises/${id}/approve`),

    /** `POST /admin/promises/{id}/reject` – hides it from the public; the reason goes to the audit log. */
    rejectPromise: (id: number, reason: string) => client.post<PromiseAdminDetail>(`/admin/promises/${id}/reject`, { reason }),

    /** `POST /admin/promises/{id}/comments` – a public comment (shown with the role only). Political scientist only. */
    addComment: (id: number, text: string) => client.post<PromiseAdminDetail>(`/admin/promises/${id}/comments`, { text }),

    /** `PATCH /admin/promises/{id}/comments/{commentId}` – only the author (or an admin). */
    updateComment: (id: number, commentId: number, text: string) =>
      client.patch<PromiseAdminDetail>(`/admin/promises/${id}/comments/${commentId}`, { text }),

    /** `DELETE /admin/promises/{id}/comments/{commentId}` – only the author (or an admin). */
    deleteComment: (id: number, commentId: number) => client.delete<PromiseAdminDetail>(`/admin/promises/${id}/comments/${commentId}`),

    /** `GET /admin/audit` for one promise – its change history, newest first. */
    promiseHistory: (id: number, options?: CallOptions) =>
      client.get<Page<AuditEntry>>('/admin/audit', { ...options, query: { entity: 'promise', entity_id: id, page_size: 100 } }),

    /**
     * `GET /admin/audit?actor_id=…` – the newest change by one person. Its `actor.name` is how the
     * editorial team learns a comment author's name (comments carry only the id and the public role).
     */
    latestChangeBy: (actorId: number, options?: CallOptions) =>
      client.get<Page<AuditEntry>>('/admin/audit', { ...options, query: { actor_id: actorId, page_size: 1 } }),

    /** `GET /admin/verdicts` – current verdicts for the political scientist. Editor and political scientist. */
    listVerdicts: (query: AdminVerdictQuery, options?: CallOptions) => client.get<Page<VerdictQueueItem>>('/admin/verdicts', { ...options, query }),

    /**
     * `POST /admin/verdicts/{id}/verify` – a new published version "overený politológom". Political scientist
     * only (an admin gets 403). 409 for an old version, or one already verified without a change; 422 without
     * evidence from a published document (except `nesplnene`).
     */
    verifyVerdict: (id: number, input: VerifyVerdictInput) => client.post<PromiseAdminDetail>(`/admin/verdicts/${id}/verify`, input),

    /** `GET /admin/documents` – sources to quote from, newest first. */
    listDocuments: (options?: CallOptions) => client.get<DocumentOut[]>('/admin/documents', options),

    /** `GET /admin/categories` – sorted by name. Editor and political scientist. */
    listCategories: (options?: CallOptions) => client.get<CategoryAdmin[]>('/admin/categories', options),

    /** `POST /admin/categories` – editor only. 409 when a category with the same slug exists. */
    createCategory: (input: CategoryInput) => client.post<CategoryAdmin>('/admin/categories', input),

    /** `PATCH /admin/categories/{id}` – name and description; the slug stays. Editor only. (Categories can't be deleted.) */
    updateCategory: (id: number, input: Partial<CategoryInput>) => client.patch<CategoryAdmin>(`/admin/categories/${id}`, input),

    /** `GET /admin/glossary` – every term, alphabetical. The whole editorial team. */
    listGlossaryTerms: (options?: CallOptions) => client.get<GlossaryTermAdmin[]>('/admin/glossary', options),

    /** `POST /admin/glossary` – editor and political scientist. 409 when a term with the same slug exists. */
    createGlossaryTerm: (input: GlossaryTermInput) => client.post<GlossaryTermAdmin>('/admin/glossary', input),

    /** `PATCH /admin/glossary/{id}` – only the sent fields; the slug stays, so links keep working. */
    updateGlossaryTerm: (id: number, input: Partial<GlossaryTermInput>) => client.patch<GlossaryTermAdmin>(`/admin/glossary/${id}`, input),

    /** `DELETE /admin/glossary/{id}?reason=…` – the reason (3–1000 characters) and the whole term go to the audit log. */
    deleteGlossaryTerm: (id: number, reason: string) => client.delete<void>(`/admin/glossary/${id}`, { query: { reason } }),

    /** `GET /subjects` (public) – the political subjects. */
    listSubjects: (options?: CallOptions) => client.get<SubjectWithCount[]>('/subjects', options),
  }
}

export type AdminApi = ReturnType<typeof createAdminApi>

/** Shared instance using `VITE_API_URL`. */
export const adminApi = createAdminApi()
