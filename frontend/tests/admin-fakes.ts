/**
 * Fakes for the admin area tests: accounts of each type and an in-memory stand-in for
 * backend/app/api/routes/auth.py with its Slovak error texts.
 */
import assert from 'node:assert/strict'
import { waitFor } from '@testing-library/react'
import type {
  AdminApi,
  AuditEntry,
  CategoryAdmin,
  EvidenceAdmin,
  GlossaryTermAdmin,
  PromiseAdminDetail,
  PromiseAdminItem,
  PromiseUpdateInput,
  TeamMember,
  VerdictAdmin,
  VerdictQueueItem,
} from '../src/api/admin.ts'
import { authDetails, type AuthApi, type AuthUser } from '../src/api/auth.ts'
import { ApiError, httpErrorMessage } from '../src/api/errors.ts'
import type { DocumentOut, SubjectWithCount } from '../src/api/types.ts'

export const SECRET = 'JBSWY3DPEHPK3PXP'
export const GOOD_CODE = '123456'

export type Account = AuthUser & { password: string }

export const politolog = (extra: Partial<Account> = {}): Account => ({
  id: 2,
  email: 'jana@slubomer.sk',
  name: 'Jana',
  role: 'overovatel',
  is_active: true,
  totp_enabled: false,
  last_login_at: '2026-12-10T08:30:00Z',
  password: 'dlhe-tajne-heslo',
  ...extra,
})

export const admin = (extra: Partial<Account> = {}): Account => politolog({ id: 1, email: 'admin@slubomer.sk', name: 'Admin', role: 'admin', ...extra })
export const redaktor = (extra: Partial<Account> = {}): Account => politolog({ id: 3, email: 'peter@slubomer.sk', name: 'Peter', role: 'redaktor', ...extra })

export const httpError = (status: number, detail: string) => new ApiError(httpErrorMessage(status, detail), { kind: 'http', status, detail })

/** In-memory stand-in for the auth API. `calls` lists the requests in order; `expire()` ends the session on the "server". */
export function fakeBackend(account: Account, { loggedIn = false } = {}) {
  let session = loggedIn
  let pendingSecret: string | null = null
  const calls: string[] = []
  const user = (): AuthUser => ({
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    is_active: account.is_active,
    totp_enabled: account.totp_enabled,
    last_login_at: account.last_login_at,
  })
  const requireSession = () => {
    if (!session) throw httpError(401, authDetails.loginRequired)
  }

  const api: AuthApi = {
    login: async ({ email, password, totpCode }) => {
      calls.push('login')
      if (email !== account.email || password !== account.password) throw httpError(401, 'Nesprávny e-mail alebo heslo')
      if (account.totp_enabled) {
        if (!totpCode) throw httpError(401, authDetails.totpRequired)
        if (totpCode !== GOOD_CODE) throw httpError(401, authDetails.invalidTotp)
      }
      session = true
      return user()
    },
    logout: async () => {
      calls.push('logout')
      session = false
    },
    me: async () => {
      calls.push('me')
      requireSession()
      return user()
    },
    startTotpSetup: async () => {
      calls.push('2fa/setup')
      requireSession()
      pendingSecret = SECRET
      return { secret: SECRET, otpauth_uri: `otpauth://totp/Slubomer:${account.email}?secret=${SECRET}&issuer=Slubomer` }
    },
    confirmTotp: async code => {
      calls.push('2fa/confirm')
      requireSession()
      if (!pendingSecret) throw httpError(400, 'Najprv spusti nastavenie 2FA')
      if (code !== GOOD_CODE) throw httpError(400, authDetails.invalidTotp)
      account.totp_enabled = true
    },
    changePassword: async (current, next) => {
      calls.push('password')
      requireSession()
      if (current !== account.password) throw httpError(401, 'Súčasné heslo nie je správne')
      account.password = next
      return user()
    },
  }
  return { api, calls, account, user, isLoggedIn: () => session, expire: () => (session = false) }
}

export type FakeBackend = ReturnType<typeof fakeBackend>

export function openAt(hash: string) {
  window.history.replaceState(null, '', `/${hash}`)
}

export const hashIs = (expected: string) => waitFor(() => assert.equal(window.location.hash, expected))

/** A team account as `GET /admin/users` returns it. */
export const member = (account: Account): TeamMember => ({
  id: account.id,
  email: account.email,
  name: account.name,
  role: account.role,
  is_active: account.is_active,
  totp_enabled: account.totp_enabled,
  last_login_at: account.last_login_at,
})

// --- Editorial data (subjects, categories, documents, promises) -----------------------

export const subjects: SubjectWithCount[] = [
  { slug: 'smer-sd', name: 'SMER – sociálna demokracia', short_name: 'SMER-SD', promise_count: 2 },
  { slug: 'ps', name: 'Progresívne Slovensko', short_name: 'PS', promise_count: 1 },
]

export const categories: CategoryAdmin[] = [
  { id: 1, slug: 'zdravotnictvo', label: 'Zdravotníctvo', tagline: 'Nemocnice a lekári' },
  { id: 2, slug: 'dane', label: 'Dane', tagline: 'Dane a odvody' },
]

/** Glossary terms: one with stems, an abbreviation (no stems) and one with every field. */
export function sampleGlossary(): GlossaryTermAdmin[] {
  return [
    {
      id: 1,
      slug: 'dlhova-brzda',
      name: 'Dlhová brzda',
      short: 'Zákon, ktorý obmedzuje, koľko si štát môže požičať.',
      long: null,
      example: null,
      wiki_url: null,
      source_name: null,
      stems: ['dlhov\\p{L}*\\s+brzd'],
    },
    { id: 2, slug: 'dph', name: 'DPH', short: 'Daň z pridanej hodnoty, ktorú platíme pri nákupe.', long: null, example: null, wiki_url: null, source_name: null, stems: [] },
    {
      id: 3,
      slug: 'statny-rozpocet',
      name: 'Štátny rozpočet',
      short: 'Plán príjmov a výdavkov štátu na jeden rok.',
      long: 'Schvaľuje ho parlament ako zákon.',
      example: 'Rozpočet na rok 2027 počíta so schodkom.',
      wiki_url: 'https://sk.wikipedia.org/wiki/%C5%A0t%C3%A1tny_rozpo%C4%8Det',
      source_name: 'Wikipédia: Štátny rozpočet',
      stems: ['rozpoč'],
    },
  ]
}

/** Close enough to app.core.text.slugify for the fakes: no diacritics, lower case, words joined by "-". */
const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const documents: DocumentOut[] = [
  { id: 10, kind: 'program', title: 'Volebný program SMER-SD 2023', url: 'https://example.sk/smer.pdf', published_at: '2023-08-01' },
  { id: 11, kind: 'program', title: 'Volebný program PS 2023', url: null, published_at: '2023-08-02' },
]

/** A promise as the admin detail returns it; `extra` overrides any field. */
export function promiseDetail(extra: Partial<PromiseAdminDetail> = {}): PromiseAdminDetail {
  return {
    id: 1,
    slug: 'nemocnica-v-kazdom-okrese',
    title: 'Nemocnica v každom okrese',
    state: 'navrh',
    type: 'konkretny',
    ai_generated: false,
    subject: { slug: 'smer-sd', name: 'SMER – sociálna demokracia', short_name: 'SMER-SD' },
    category: { slug: 'zdravotnictvo', label: 'Zdravotníctvo', tagline: 'Nemocnice a lekári' },
    created_at: '2026-11-02T09:00:00Z',
    description: 'Strana sľúbila zachovať nemocnicu v každom okrese.',
    quote: null,
    page: null,
    document: null,
    evidence: [],
    verdicts: [],
    comments: [],
    ...extra,
  }
}

/** Three promises: a draft without a source, a draft ready to approve and an approved one without a category. */
export function samplePromises(): PromiseAdminDetail[] {
  return [
    promiseDetail(),
    promiseDetail({
      id: 2,
      slug: 'nizsie-dane',
      title: 'Nižšie dane pre živnostníkov',
      type: 'zakon',
      category: { slug: 'dane', label: 'Dane', tagline: 'Dane a odvody' },
      description: 'Znížiť daň pre malých živnostníkov.',
      quote: 'Znížime daň z príjmu živnostníkov na 15 %.',
      page: 12,
      document: documents[0],
      ai_generated: true,
    }),
    promiseDetail({
      id: 3,
      slug: 'digitalny-urad',
      title: 'Digitálny úrad',
      state: 'schvaleny',
      type: null,
      subject: { slug: 'ps', name: 'Progresívne Slovensko', short_name: 'PS' },
      category: null,
      description: 'Všetky úradné služby online.',
      quote: 'Každý úkon vybavíte cez internet.',
      page: 4,
      document: documents[1],
    }),
  ]
}

/** A verdict version as the admin detail returns it: by default a published AI verdict nobody verified yet. */
export function verdict(extra: Partial<VerdictAdmin> = {}): VerdictAdmin {
  return {
    id: 100,
    version: 1,
    value: 'splnene',
    explanation: 'Zákon prijali a platí.',
    state: 'publikovany',
    confidence: 0.8,
    ai_generated: true,
    verified: false,
    reviewer_role: null,
    review_reason: null,
    created_at: '2026-12-01T09:00:00Z',
    published_at: '2026-12-01T09:00:00Z',
    ...extra,
  }
}

const lawEvidence: EvidenceAdmin = {
  id: 500,
  role: 'podklad',
  page: null,
  quote: null,
  vote: null,
  ai_generated: true,
  document: { id: 20, kind: 'zakon', title: 'Zákon č. 123/2026 Z. z.', url: 'https://example.sk/zakon', published_at: '2026-03-01' },
}

/**
 * Promises with verdicts for the verification screens:
 * 1 an approved promise with a published AI verdict and evidence from a law (can be verified),
 * 2 a draft promise whose AI verdict is a draft without evidence (can't be verified as it is),
 * 3 an approved promise whose verdict a political scientist already verified, plus a newer AI draft.
 */
export function verdictPromises(): PromiseAdminDetail[] {
  return [
    promiseDetail({
      id: 1,
      state: 'schvaleny',
      quote: 'Zachováme nemocnicu v každom okrese.',
      page: 7,
      document: documents[0],
      evidence: [lawEvidence],
      verdicts: [verdict({ id: 101, confidence: 0.55 }), verdict({ id: 100, version: 0, state: 'nahradeny', value: 'nesplnene', explanation: 'Zatiaľ nič.' })],
    }),
    promiseDetail({
      id: 2,
      slug: 'nizsie-dane',
      title: 'Nižšie dane pre živnostníkov',
      verdicts: [verdict({ id: 201, value: 'nedostatok_informacii', state: 'navrh', published_at: null, confidence: 0.3, explanation: 'Nenašli sa údaje.' })],
    }),
    promiseDetail({
      id: 3,
      slug: 'digitalny-urad',
      title: 'Digitálny úrad',
      state: 'schvaleny',
      subject: { slug: 'ps', name: 'Progresívne Slovensko', short_name: 'PS' },
      evidence: [{ ...lawEvidence, id: 501 }],
      verdicts: [
        verdict({ id: 302, version: 3, value: 'ciastocne', state: 'navrh', published_at: null, confidence: 0.9, explanation: 'Časť služieb je online.' }),
        verdict({ id: 301, version: 2, verified: true, ai_generated: false, confidence: null, reviewer_role: 'politológ', review_reason: 'Overené v zbierke zákonov.' }),
      ],
    }),
  ]
}

const toItem = ({ id, slug, title, state, type, ai_generated, subject, category, created_at }: PromiseAdminDetail): PromiseAdminItem => ({
  id,
  slug,
  title,
  state,
  type,
  ai_generated,
  subject,
  category,
  created_at,
})

const forbidden = () => httpError(403, 'Na túto akciu nemáš oprávnenie')
const invalid = (field: string) => new ApiError('Údaje nie sú platné.', { kind: 'http', status: 422, detail: [{ loc: ['body', field], msg: 'invalid', type: 'value_error' }] })

/**
 * Stand-in for the admin routes (admin_users.py, admin_promises.py, admin_audit.py …) on top of
 * `fakeBackend`: the same session, the same role rules (deps.py) and the promise rules of
 * promise_admin_service.py with their Slovak texts. `calls` lists the requests, `failNext` makes
 * the next call fail, `promises` and `audit` are the "database".
 */
export function fakeAdminApi(
  backend: FakeBackend,
  team: TeamMember[] = [],
  promises: PromiseAdminDetail[] = samplePromises(),
  glossary: GlossaryTermAdmin[] = sampleGlossary(),
) {
  const calls: string[] = []
  /** Copies, so a test that adds or renames one doesn't change the next test's data. */
  const categoryRows: CategoryAdmin[] = categories.map(category => ({ ...category }))
  const bySkName = <T,>(rows: T[], name: (row: T) => string) => [...rows].sort((a, b) => name(a).localeCompare(name(b), 'sk'))
  const failures: ApiError[] = []
  const audit: AuditEntry[] = []
  /** Passwords set by the admin, and the accounts whose sessions were ended (by id). */
  const passwords = new Map<number, string>()
  const loggedOut: number[] = []
  let nextId = Math.max(0, ...promises.map(promise => promise.id)) + 1

  /** Like `require_role` in deps.py: logged in, the role (admin always, but only with 2FA). */
  const allow = (call: string, roles: readonly string[]) => {
    calls.push(call)
    const failure = failures.shift()
    if (failure) throw failure
    if (!backend.isLoggedIn()) throw httpError(401, authDetails.loginRequired)
    const { role, totp_enabled } = backend.account
    if (role === 'admin') {
      if (!totp_enabled) throw httpError(403, 'Admin musí mať zapnutú 2FA (POST /api/v1/auth/2fa/setup)')
      return
    }
    if (!roles.includes(role)) throw forbidden()
  }
  const editorial = ['redaktor', 'overovatel']
  const editor = ['redaktor']
  const verifier = ['overovatel']
  let nextCommentId = Math.max(0, ...promises.flatMap(promise => promise.comments.map(comment => comment.id))) + 1

  /** Like comment_service._own_comment: the comment of this promise, only for its author or an admin. */
  const ownComment = (promise: PromiseAdminDetail, commentId: number) => {
    const comment = promise.comments.find(item => item.id === commentId)
    if (!comment) throw httpError(404, 'Komentár sa nenašiel')
    if (backend.account.role !== 'admin' && comment.author_id !== backend.account.id) throw httpError(403, 'Upraviť alebo zmazať môžeš len svoj komentár')
    return comment
  }
  const commentText = (text: string) => {
    if (!text.trim()) throw invalid('text')
    return text.trim()
  }

  const find = (id: number) => {
    const promise = promises.find(item => item.id === id)
    if (!promise) throw httpError(404, 'Sľub sa nenašiel')
    return promise
  }
  const log = (action: string, id: number, before: Record<string, unknown> | null, after: Record<string, unknown> | null, reason: string | null = null) =>
    audit.unshift({ id: audit.length + 1, actor: { id: backend.account.id, name: backend.account.name }, action, entity: 'promise', entity_id: id, before, after, reason, created_at: '2026-12-12T10:00:00Z' })

  const resolve = (input: PromiseUpdateInput, promise: PromiseAdminDetail) => {
    if ('subject' in input) {
      const subject = subjects.find(item => item.slug === input.subject)
      if (!subject) throw httpError(422, `Neznámy subjekt '${input.subject}'`)
      promise.subject = { slug: subject.slug, name: subject.name, short_name: subject.short_name }
    }
    if ('category' in input) {
      const category = input.category ? categories.find(item => item.slug === input.category) : null
      if (input.category && !category) throw httpError(422, `Neznáma kategória '${input.category}'`)
      promise.category = category ? { slug: category.slug, label: category.label, tagline: category.tagline } : null
    }
    if ('document_id' in input) {
      const document = input.document_id ? documents.find(item => item.id === input.document_id) : null
      if (input.document_id && !document) throw httpError(422, `Neznámy dokument ${input.document_id}`)
      promise.document = document ?? null
    }
    for (const key of ['title', 'description', 'type', 'quote', 'page'] as const) {
      if (key in input) Object.assign(promise, { [key]: input[key] })
    }
  }

  const api: AdminApi = {
    listUsers: async () => {
      allow('users', [])
      return team.map(item => ({ ...item }))
    },
    // Like user_service.create_user / update_user, with the limits of schemas/user.py.
    createUser: async input => {
      allow(`create user ${input.email}`, [])
      const email = input.email.trim().toLowerCase()
      if (input.password.length < 12) throw invalid('password')
      if (!input.name.trim()) throw invalid('name')
      if ([...team, backend.account].some(item => item.email === email)) throw httpError(409, 'Používateľ s týmto e-mailom už existuje')
      const created: TeamMember = { id: Math.max(0, ...team.map(item => item.id), backend.account.id) + 1, email, name: input.name.trim(), role: input.role, is_active: true, totp_enabled: false, last_login_at: null }
      team.push(created)
      passwords.set(created.id, input.password)
      return { ...created }
    },
    updateUser: async (id, input) => {
      allow(`update user ${id} ${Object.keys(input).sort().join(',')}`, [])
      const target = team.find(item => item.id === id)
      if (!target) throw httpError(404, 'Používateľ sa nenašiel')
      if (id === backend.account.id && (input.is_active === false || (input.role && input.role !== 'admin')))
        throw httpError(403, 'Vlastný účet si nemôžeš deaktivovať ani odobrať rolu admina')
      if (input.password !== undefined && input.password.length < 12) throw invalid('password')
      if (input.name !== undefined) target.name = input.name.trim()
      if (input.role) target.role = input.role
      if (input.is_active !== undefined) target.is_active = input.is_active
      if (input.password !== undefined) passwords.set(id, input.password)
      // A deactivated account or a new password ends every session of that person.
      if (input.is_active === false || input.password !== undefined) loggedOut.push(id)
      if (id === backend.account.id && input.name !== undefined) backend.account.name = target.name
      return { ...target }
    },
    listPromises: async query => {
      allow(`promises?${new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)])).toString()}`, editorial)
      const q = query.q?.toLowerCase()
      const found = promises.filter(
        promise =>
          (!query.state || promise.state === query.state) &&
          (!query.subject || promise.subject.slug === query.subject) &&
          (!query.category || promise.category?.slug === query.category) &&
          (!query.without_category || promise.category === null) &&
          (!q || `${promise.title} ${promise.description}`.toLowerCase().includes(q)),
      )
      const page = query.page ?? 1
      const size = query.page_size ?? 50
      return { items: found.slice((page - 1) * size, page * size).map(toItem), total: found.length, page, page_size: size }
    },
    getPromise: async id => {
      allow(`promise ${id}`, editorial)
      return structuredClone(find(id))
    },
    createPromise: async input => {
      allow('create', editor)
      if (!input.title.trim()) throw invalid('title')
      const promise = promiseDetail({ id: nextId++, slug: `novy-${nextId}`, title: input.title, description: input.description, category: null, type: null, ai_generated: false })
      resolve(input, promise)
      promises.push(promise)
      log('create', promise.id, null, { title: promise.title })
      return structuredClone(promise)
    },
    importPromises: async input => {
      allow('import promises', editor)

      return {
        created: 0,
        updated: 0,
        skipped: input.sluby.length,
        verdicts: 0,
        evidence: 0,
      }
    },
    updatePromise: async (id, input) => {
      allow(`update ${id}`, editor)
      const promise = find(id)
      const { reason, ...fields } = input
      for (const key of ['quote', 'page'] as const) {
        if (key in fields && promise[key] !== null && fields[key] !== promise[key] && !reason) throw httpError(422, `Zmena poľa '${key}' potrebuje zdôvodnenie (reason)`)
      }
      const before: Record<string, unknown> = {}
      const after: Record<string, unknown> = {}
      for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
        before[key] = key === 'subject' ? promise.subject.slug : key === 'category' ? (promise.category?.slug ?? null) : key === 'document_id' ? (promise.document?.id ?? null) : promise[key]
        after[key] = fields[key]
      }
      resolve(fields, promise)
      log('update', id, before, after, reason ?? null)
      return structuredClone(promise)
    },
    approvePromise: async id => {
      allow(`approve ${id}`, editor)
      const promise = find(id)
      if (promise.state === 'schvaleny') throw httpError(409, "Sľub už je v stave 'schvaleny'")
      const missing = [promise.quote === null && 'doslovná citácia', promise.page === null && 'strana', promise.document === null && 'dokument'].filter(Boolean)
      if (missing.length) throw httpError(422, `Pred schválením doplň: ${missing.join(', ')}`)
      log('approve', id, { state: promise.state }, { state: 'schvaleny' })
      promise.state = 'schvaleny'
      return structuredClone(promise)
    },
    rejectPromise: async (id, reason) => {
      allow(`reject ${id}`, editor)
      const promise = find(id)
      if (promise.state === 'zamietnuty') throw httpError(409, "Sľub už je v stave 'zamietnuty'")
      log('reject', id, { state: promise.state }, { state: 'zamietnuty' }, reason)
      promise.state = 'zamietnuty'
      return structuredClone(promise)
    },
    addComment: async (id, text) => {
      allow(`comment ${id}`, verifier)
      const promise = find(id)
      promise.comments.push({
        id: nextCommentId++,
        author_id: backend.account.id,
        author_role: backend.account.role === 'admin' ? 'redakcia' : 'politológ',
        text: commentText(text),
        created_at: '2026-12-12T11:00:00Z',
        updated_at: null,
      })
      return structuredClone(promise)
    },
    updateComment: async (id, commentId, text) => {
      allow(`edit comment ${commentId}`, verifier)
      const comment = ownComment(find(id), commentId)
      comment.text = commentText(text)
      comment.updated_at = '2026-12-12T12:00:00Z'
      return structuredClone(find(id))
    },
    deleteComment: async (id, commentId) => {
      allow(`delete comment ${commentId}`, verifier)
      const promise = find(id)
      ownComment(promise, commentId)
      promise.comments = promise.comments.filter(comment => comment.id !== commentId)
      return structuredClone(promise)
    },
    promiseHistory: async id => {
      allow(`history ${id}`, editorial)
      const items = audit.filter(entry => entry.entity_id === id)
      return { items, total: items.length, page: 1, page_size: 100 }
    },
    // The audit log knows every team member who changed something (here: the team and the logged-in account).
    latestChangeBy: async actorId => {
      allow(`audit by ${actorId}`, editorial)
      const person = [...team, backend.account].find(item => item.id === actorId)
      const items: AuditEntry[] = person
        ? [{ id: 1000 + actorId, actor: { id: person.id, name: person.name }, action: 'create', entity: 'promise_comment', entity_id: 1, before: null, after: {}, reason: null, created_at: '2026-12-01T10:00:00Z' }]
        : []
      return { items, total: items.length, page: 1, page_size: 1 }
    },
    // Like verdict_service.queue: the current verdicts (published or draft) with the filters and the sort order.
    listVerdicts: async query => {
      allow(`verdicts?${new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)])).toString()}`, editorial)
      const rows = promises.flatMap(promise =>
        promise.verdicts
          .filter(item => item.state === 'publikovany' || item.state === 'navrh')
          .map((item): VerdictQueueItem => ({
            id: item.id,
            version: item.version,
            value: item.value,
            explanation: item.explanation,
            state: item.state,
            confidence: item.confidence,
            ai_generated: item.ai_generated,
            verified: item.verified,
            reviewer_role: item.reviewer_role,
            published_at: item.published_at,
            promise: { id: promise.id, slug: promise.slug, title: promise.title, subject: promise.subject },
          })),
      )
      const found = rows
        .filter(
          row =>
            (query.verified === undefined || row.verified === query.verified) &&
            (!query.value || row.value === query.value) &&
            (!query.state || row.state === query.state) &&
            (!query.subject || row.promise.subject.slug === query.subject),
        )
        .sort((a, b) => (query.sort === 'confidence' ? (a.confidence ?? 2) - (b.confidence ?? 2) : 0) || a.id - b.id)
      const page = query.page ?? 1
      const size = query.page_size ?? 50
      return { items: found.slice((page - 1) * size, page * size), total: found.length, page, page_size: size }
    },
    // Like verdict_service.verify, with its Slovak texts.
    verifyVerdict: async (id, input) => {
      allow(`verify ${id}`, verifier)
      if (backend.account.role !== 'overovatel') throw httpError(403, 'Overiť verdikt môže len politológ (overovateľ)')
      if (input.reason.trim().length < 3) throw invalid('reason')
      const promise = promises.find(item => item.verdicts.some(version => version.id === id))
      const current = promise?.verdicts.find(version => version.id === id)
      if (!promise || !current) throw httpError(404, 'Verdikt sa nenašiel')
      if (current.state !== 'publikovany' && current.state !== 'navrh') throw httpError(409, 'Overiť sa dá len aktuálny verdikt (publikovaný alebo návrh)')
      const value = input.value ?? current.value
      const explanation = input.explanation ?? current.explanation
      const changed = value !== current.value || explanation !== current.explanation
      if (current.verified && !changed) throw httpError(409, 'Verdikt už je overený politológom')
      const supporting = promise.evidence.filter(item => item.role === 'podklad')
      if (value === 'nedostatok_informacii') throw httpError(422, `Hodnota '${value}' sa nikdy nepublikuje`)
      if (value !== 'nesplnene' && supporting.length === 0) throw httpError(422, 'Verdikt potrebuje aspoň jeden dôkaz')
      if (value !== 'nesplnene' && !supporting.some(item => item.document.kind !== 'web'))
        throw httpError(422, 'Overenie potrebuje dôkaz z publikovaného dokumentu (zákon, uznesenie, zmluva, hlasovanie); článok z médií nestačí')
      for (const version of promise.verdicts) if (version.state === 'publikovany' || version.state === 'navrh') version.state = 'nahradeny'
      promise.verdicts.unshift({
        id: Math.max(...promises.flatMap(item => item.verdicts.map(version => version.id))) + 1,
        version: Math.max(...promise.verdicts.map(version => version.version)) + 1,
        value,
        explanation,
        state: 'publikovany',
        confidence: changed ? null : current.confidence,
        ai_generated: current.ai_generated && !changed,
        verified: true,
        reviewer_role: 'politológ',
        review_reason: input.reason.trim(),
        created_at: '2026-12-12T13:00:00Z',
        published_at: '2026-12-12T13:00:00Z',
      })
      return structuredClone(promise)
    },
    listDocuments: async () => {
      allow('documents', editorial)
      return documents
    },
    listCategories: async () => {
      allow('categories', editorial)
      return bySkName(categoryRows, category => category.label)
    },
    // catalog_service.create_category / update_category
    createCategory: async input => {
      allow('create-category', editor)
      const slug = slugify(input.label)
      if (categoryRows.some(category => category.slug === slug)) throw httpError(409, `Kategória '${slug}' už existuje`)
      const category: CategoryAdmin = { id: Math.max(0, ...categoryRows.map(item => item.id)) + 1, slug, label: input.label.trim(), tagline: input.tagline }
      categoryRows.push(category)
      return category
    },
    updateCategory: async (id, input) => {
      allow(`update-category:${id}`, editor)
      const category = categoryRows.find(item => item.id === id)
      if (!category) throw httpError(404, 'Kategória sa nenašla')
      if ('label' in input && !input.label) throw invalid('label')
      Object.assign(category, input)
      return { ...category }
    },
    // glossary_service: the whole editorial team may change the glossary
    listGlossaryTerms: async () => {
      allow('glossary', editorial)
      return bySkName(glossary, term => term.name)
    },
    createGlossaryTerm: async input => {
      allow('create-term', editorial)
      const slug = slugify(input.name)
      if (glossary.some(term => term.slug === slug)) throw httpError(409, `Pojem '${slug}' už v slovníku je`)
      const term: GlossaryTermAdmin = { id: Math.max(0, ...glossary.map(item => item.id)) + 1, slug, ...input }
      glossary.push(term)
      return term
    },
    updateGlossaryTerm: async (id, input) => {
      allow(`update-term:${id}`, editorial)
      const term = glossary.find(item => item.id === id)
      if (!term) throw httpError(404, 'Pojem sa nenašiel')
      for (const field of ['name', 'short', 'stems'] as const) if (field in input && input[field] == null) throw httpError(422, `Pole '${field}' nemôže byť prázdne`)
      Object.assign(term, input)
      return { ...term }
    },
    deleteGlossaryTerm: async (id, reason) => {
      allow(`delete-term:${id}`, editorial)
      if (reason.length < 3 || reason.length > 1000) throw invalid('reason')
      const index = glossary.findIndex(item => item.id === id)
      if (index < 0) throw httpError(404, 'Pojem sa nenašiel')
      glossary.splice(index, 1)
    },
    // Public in the backend; it still goes through `calls` and `failNext`.
    listSubjects: async () => {
      calls.push('subjects')
      const failure = failures.shift()
      if (failure) throw failure
      return subjects
    },
  }
  return { api, calls, audit, promises, team, passwords, loggedOut, categories: categoryRows, glossary, failNext: (error: ApiError) => failures.push(error) }
}
