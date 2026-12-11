import { useState, type FormEvent } from 'react'
import { ChatBubbleLeftEllipsisIcon, CheckIcon, ChevronLeftIcon, DocumentMagnifyingGlassIcon, PaperAirplaneIcon, ScaleIcon, SparklesIcon } from '@heroicons/react/20/solid'
import { api as defaultApi, type SlubomerApi } from '../api/endpoints'
import { promiseVerdictKey } from '../api/verdicts'
import { Button, ButtonLink } from '../components/ui/Button'
import { ErrorState } from '../components/ui/ErrorState'
import { Input } from '../components/ui/Input'
import { LoadingState } from '../components/ui/LoadingState'
import { Textarea } from '../components/ui/Textarea'
import { VerdictBadge } from '../components/ui/VerdictBadge'
import { verdicts, type VerdictKey } from '../constants/verdicts'
import { useApiResource } from '../hooks/useApiResource'
import { cx } from '../lib/cx'
import { listLocation, promiseHref } from '../nav'

/*
 * Figma screens "Objection" + "Sent": feedback on one promise.
 * The backend has no endpoint for feedback yet, so the form only validates and shows
 * the confirmation – nothing is sent (the page says so, as in the prototype).
 */

export const feedbackTypes = [
  { id: 'verdikt', label: 'Nesúhlasím s výsledkom', hint: 'Hodnotenie podľa mňa nesedí.', icon: ScaleIcon, tone: 'bg-coral-soft text-coral-ink' },
  { id: 'dokaz', label: 'Chýba alebo nesedí dôkaz', hint: 'Mám nový dokument alebo vidím chybu.', icon: DocumentMagnifyingGlassIcon, tone: 'bg-sky-soft text-sky-ink' },
  { id: 'citacia', label: 'Sľub je citovaný zle', hint: 'Znenie alebo zdroj nie je presný.', icon: ChatBubbleLeftEllipsisIcon, tone: 'bg-lilac-soft text-lilac' },
  { id: 'ine', label: 'Niečo iné', hint: 'Iná pripomienka k sľubu.', icon: SparklesIcon, tone: 'bg-sun-soft text-sun-ink' },
] as const

type FeedbackType = (typeof feedbackTypes)[number]['id']

export type FeedbackForm = { type: FeedbackType | null; text: string; link: string; email: string }

type Errors = Partial<Record<keyof FeedbackForm, string>>

/** Checks the form; messages in Slovak, keyed by field. */
export function validateFeedback(form: FeedbackForm): Errors {
  const errors: Errors = {}
  if (!form.type) errors.type = 'Vyber, čo nesedí.'
  if (form.text.trim().length < 10) errors.text = 'Napíš aspoň pár slov (najmenej 10 znakov).'
  if (form.link.trim() && !/^https?:\/\/\S+\.\S+/i.test(form.link.trim())) errors.link = 'Zadaj celú adresu, napríklad https://www.slov-lex.sk/…'
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Zadaj platnú e-mailovú adresu.'
  return errors
}

function Step({ n, title, optional, id }: { n: number; title: string; optional?: boolean; id?: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white">
        {n}
      </span>
      <h2 id={id} className="text-[17px] font-bold text-ink">
        {title}
      </h2>
      {optional && <span className="text-[13px] text-muted">nepovinné</span>}
    </div>
  )
}

/** "Upozornenie k sľubu": which promise this is about, with its current verdict clearly visible. */
function PromiseSummary({ title, verdict }: { title: string; verdict: VerdictKey | null }) {
  return (
    <div className="relative flex flex-col gap-3 overflow-hidden rounded-2xl bg-white py-3.5 pr-4 pl-5 ring-1 ring-line sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:mt-8">
      {/* Accent stripe in the verdict color (the badge carries the text, so color is never the only cue). */}
      {verdict && <span aria-hidden="true" className={cx('absolute inset-y-0 left-0 w-1.5', verdicts[verdict].solidBgClass)} />}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted">Upozornenie k sľubu</p>
        <p className="truncate text-[15px] font-bold text-ink">{title}</p>
      </div>
      {verdict && <VerdictBadge verdict={verdict} size="lg" className="shrink-0 self-start sm:self-center" />}
    </div>
  )
}

export type PromiseFeedbackApi = Pick<SlubomerApi, 'getPromise'>

export function PromiseFeedbackPage({ slug, api = defaultApi }: { slug: string; api?: PromiseFeedbackApi }) {
  const promise = useApiResource(signal => api.getPromise(slug, { signal }), [api, slug])
  const [form, setForm] = useState<FeedbackForm>({ type: null, text: '', link: '', email: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [sent, setSent] = useState(false)
  const set = (patch: Partial<FeedbackForm>) => {
    setForm(current => ({ ...current, ...patch }))
    // Fix the message as soon as the field is corrected.
    setErrors(current => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in patch))))
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateFeedback(form)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      // Move focus to the first problem so keyboard and screen reader users find it.
      const first = (['type', 'text', 'link', 'email'] as const).find(key => found[key])
      document.querySelector<HTMLElement>(first === 'type' ? '[role="radio"]' : `[name="${first}"]`)?.focus()
      return
    }
    setSent(true)
  }

  if (sent) return <FeedbackSent />

  const detailHref = promiseHref(slug)
  return (
    <>
      <header className="px-5 pt-2 pb-2 lg:bg-brand lg:px-0 lg:py-10 lg:text-white">
        <div className="desktop-container">
          <a href={detailHref} className="inline-flex h-10 items-center gap-1 rounded-full bg-white pl-2 pr-4 text-sm font-semibold text-ink ring-1 ring-line transition hover:ring-brand/40">
            <ChevronLeftIcon aria-hidden="true" className="size-5" />
            Späť na sľub
          </a>
          <h1 className="mt-4 text-[28px] font-bold leading-[1.15] lg:text-[34px]">Našiel si chybu?</h1>
          <p className="mt-1.5 text-[15px] text-muted lg:text-white/80">Každé upozornenie skontroluje človek.</p>
        </div>
      </header>

      <div className="mx-5 mt-4 lg:mx-auto lg:max-w-[900px]">
        {promise.status === 'loading' && <LoadingState title="Načítavam sľub…" />}
        {promise.status === 'error' && <ErrorState message={promise.error.message} onRetry={promise.error.isRetryable ? promise.reload : undefined} />}
        {promise.status === 'success' && <PromiseSummary title={promise.data.title} verdict={promiseVerdictKey(promise.data)} />}
      </div>

      <form noValidate onSubmit={submit} className="px-5 lg:mx-auto lg:max-w-[900px] lg:px-0">
        <section className="mt-8">
          <Step n={1} title="Čo nesedí?" id="feedback-type" />
          <div role="radiogroup" aria-labelledby="feedback-type" aria-describedby={errors.type ? 'feedback-type-error' : undefined} className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {feedbackTypes.map((type, index) => {
              const on = form.type === type.id
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on || (!form.type && index === 0) ? 0 : -1}
                  key={type.id}
                  onClick={() => set({ type: type.id })}
                  onKeyDown={event => {
                    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
                    if (!step) return
                    event.preventDefault()
                    const next = feedbackTypes[(index + step + feedbackTypes.length) % feedbackTypes.length]
                    set({ type: next.id })
                    ;(event.currentTarget.parentElement?.children[feedbackTypes.indexOf(next)] as HTMLElement | undefined)?.focus()
                  }}
                  className={cx('relative rounded-3xl bg-white p-3.5 text-left transition', on ? 'ring-2 ring-brand' : 'ring-1 ring-line hover:ring-brand/40', errors.type && !on && 'ring-coral-ink')}
                >
                  <span aria-hidden="true" className={cx('flex size-10 items-center justify-center rounded-2xl', type.tone)}>
                    <type.icon className="size-5" />
                  </span>
                  <span className="mt-3 block text-sm font-bold leading-tight text-ink">{type.label}</span>
                  <span className="mt-1 block text-xs leading-snug text-muted">{type.hint}</span>
                  {on && (
                    <span aria-hidden="true" className="absolute top-3 right-3 flex size-6 items-center justify-center rounded-full bg-brand text-white">
                      <CheckIcon className="size-4" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {errors.type && (
            <p id="feedback-type-error" className="mt-2 text-[13px] font-medium text-coral-ink">
              {errors.type}
            </p>
          )}
        </section>

        <section className="mt-8">
          <Step n={2} title="Čo je podľa teba zle?" />
          <Textarea name="text" label="Popis" hideLabel value={form.text} onChange={event => set({ text: event.target.value })} placeholder="Napíš to vlastnými slovami…" error={errors.text} />
        </section>

        <section className="mt-8">
          <Step n={3} title="Odkaz na dôkaz" optional />
          <Input name="link" label="Odkaz na dôkaz" hideLabel type="url" inputMode="url" value={form.link} onChange={event => set({ link: event.target.value })} placeholder="https://…" error={errors.link} />
        </section>

        <section className="mt-8">
          <Step n={4} title="Tvoj e-mail" optional />
          <Input
            name="email"
            label="Tvoj e-mail"
            hideLabel
            type="email"
            inputMode="email"
            autoComplete="email"
            value={form.email}
            onChange={event => set({ email: event.target.value })}
            placeholder="ty@email.sk"
            hint="Len ak chceš vedieť, ako to dopadlo."
            error={errors.email}
          />
        </section>

        <Button type="submit" fullWidth rightIcon={<PaperAirplaneIcon />} className="mt-8">
          Odoslať upozornenie
        </Button>
        <p className="mt-3 text-center text-xs text-muted">Ukážka – formulár zatiaľ nič neodosiela.</p>
      </form>
    </>
  )
}

/** Figma "Sent": confirmation with the next steps. */
function FeedbackSent() {
  const next = [
    { text: 'Redaktor si pozrie tvoje upozornenie.', tone: 'bg-coral text-white' },
    { text: 'Overovateľ skontroluje dôkazy.', tone: 'bg-sun text-ink' },
    { text: 'Ak treba, výsledok sa upraví.', tone: 'bg-sky text-white' },
  ]
  return (
    <section aria-labelledby="sent-title" className="px-5 pt-12 lg:mx-auto lg:max-w-[900px] lg:py-16">
      <div className="relative mx-auto flex size-40 items-center justify-center">
        <span aria-hidden="true" className="absolute top-2 left-4 size-5 rounded-full bg-sun" />
        <span aria-hidden="true" className="absolute top-8 right-2 size-3.5 rounded-full bg-coral" />
        <span aria-hidden="true" className="absolute bottom-4 left-1 size-3 rounded-full bg-sky" />
        <span aria-hidden="true" className="absolute right-6 bottom-1 size-4 rounded-full bg-lilac" />
        <span aria-hidden="true" className="flex size-24 items-center justify-center rounded-full bg-brand text-white shadow-brand">
          <CheckIcon className="size-12" />
        </span>
      </div>
      <h1 id="sent-title" tabIndex={-1} ref={element => element?.focus()} className="mt-6 text-center text-[28px] font-bold leading-tight text-ink outline-none">
        Vďaka za upozornenie!
      </h1>
      <p className="mt-2 text-center text-[15px] text-muted">V skutočnej aplikácii by sme ti tu potvrdili odoslanie.</p>

      <div className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-line lg:p-10">
        <h2 className="text-[17px] font-bold text-ink">Čo bude ďalej?</h2>
        <ol className="mt-4 flex flex-col gap-4">
          {next.map((step, index) => (
            <li key={step.text} className="flex items-center gap-3">
              <span aria-hidden="true" className={cx('flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold', step.tone)}>
                {index + 1}
              </span>
              <span className="text-[15px] font-medium text-ink">{step.text}</span>
            </li>
          ))}
        </ol>
      </div>

      <ButtonLink href={listLocation()} fullWidth className="mt-6">
        Späť na sľuby
      </ButtonLink>
      <p className="mt-3 text-center text-xs text-muted">Ukážka – nič sa neodoslalo.</p>
    </section>
  )
}
