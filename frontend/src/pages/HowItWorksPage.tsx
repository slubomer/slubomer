import { ArrowDownIcon, ArrowDownTrayIcon, ArrowRightIcon, ChevronRightIcon, DocumentTextIcon, UserCircleIcon } from '@heroicons/react/20/solid'
import { DocumentMagnifyingGlassIcon, SparklesIcon, UserIcon } from '@heroicons/react/24/solid'
import { ButtonLink } from '../components/ui/Button'
import { SectionTitle } from '../components/ui/SectionTitle'
import { verdictList, type VerdictKey } from '../constants/verdicts'
import { cx } from '../lib/cx'
import { pageHref, promisesHref } from '../nav'

/*
 * "Ako to funguje" – Figma Make screen HowItWorks, with texts aligned to
 * docs/metodika-hodnotenia.md and docs/backend.md (4 statuses, AI verdicts may be
 * published before a political scientist verifies them).
 */

const steps = [
  {
    title: 'AI nájde sľub',
    text: 'Vo volebných programoch nájde konkrétne sľuby s doslovnou citáciou a stranou programu.',
    icon: SparklesIcon,
    tone: 'bg-coral text-white',
  },
  {
    title: 'Porovnáme dôkazy',
    text: 'Hľadáme, čo sa naozaj stalo: hlasovania v parlamente, zákony, uznesenia, zmluvy.',
    icon: DocumentMagnifyingGlassIcon,
    tone: 'bg-sun text-ink',
  },
  {
    title: 'Politológ overí',
    text: 'Verdikt potvrdí publikovaným dokumentom. Verdikt, ktorý ešte neoveril, je označený ako hodnotený AI.',
    icon: UserIcon,
    tone: 'bg-sky text-white',
  },
]

/** Skeleton lines of a long document; one line is the promise the AI highlights. */
/** Hover border of each verdict tile, in the color of its icon tile (solidBgClass). */
const verdictHoverRing: Record<VerdictKey, string> = {
  splnene: 'hover:ring-leaf',
  ciastocne: 'hover:ring-sky',
  nesplnene: 'hover:ring-sun',
  porusene: 'hover:ring-coral',
}

const docLines = ['w-full', 'w-11/12', 'w-full', 'w-3/4', 'hit', 'w-full', 'w-5/6', 'w-2/3']

/** Figma: "AI v akcii" – illustration of finding a promise in a long programme. */
function AiFinder() {
  return (
    // Phone: illustration above the text. From md: side by side, so the section uses the full width.
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-line md:grid md:grid-cols-2">
      <figure className="flex flex-col justify-center bg-linear-to-br from-lilac-soft via-sky-soft to-mint p-5 lg:p-8">
        <div aria-hidden="true">
          <div className="relative mx-auto max-w-[300px]">
            <span className="absolute inset-x-3 -top-2 h-full rounded-2xl bg-white/50" />
            <span className="absolute inset-x-1.5 -top-1 h-full rounded-2xl bg-white/70" />
            <div className="relative rounded-2xl bg-white p-4 shadow-panel">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-ink">
                <DocumentTextIcon className="size-4 text-sky" />
                Volebný program
              </div>
              <div className="flex flex-col gap-2">
                {docLines.map((width, index) =>
                  width === 'hit' ? (
                    <span key={index} className="-mx-1 rounded-md bg-sun px-1 py-0.5 text-[11px] font-semibold leading-tight text-ink">
                      „Zvýšime platy učiteľov o 10 percent.“
                    </span>
                  ) : (
                    <span key={index} className={cx('h-1.5 rounded-full bg-sage', width)} />
                  ),
                )}
              </div>
              <span className="absolute -top-3 -right-3 flex items-center gap-1 rounded-full bg-lilac px-2.5 py-1.5 text-xs font-bold text-white shadow-md">
                <SparklesIcon className="size-3.5" />
                AI
              </span>
            </div>
          </div>

          <div className="my-3 flex justify-center text-brand">
            <ArrowDownIcon className="size-5" />
          </div>

          <div className="mx-auto flex max-w-[300px] items-center gap-3 rounded-2xl bg-brand p-3.5 text-white">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <SparklesIcon className="size-5 text-sun" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wide text-white/70">NÁJDENÝ SĽUB</p>
              <p className="text-sm font-semibold leading-snug">Zvýšime platy učiteľov o 10 %</p>
            </div>
          </div>
        </div>
        <figcaption className="mt-3 text-center text-xs text-ink/70">Ilustračný príklad – nejde o skutočný sľub.</figcaption>
      </figure>

      <div className="flex flex-col justify-center p-5 lg:p-8">
        <h3 className="text-lg font-bold leading-snug text-ink lg:text-xl">Ako nájdeme presný sľub?</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-ink/80">
          Volebné programy majú desiatky až stovky strán. Umelá inteligencia (AI) ich prečíta a nájde v nich konkrétne
          sľuby – s doslovnou citáciou a stranou, kde sú napísané. Hodnotíme sľuby z 9. volebného obdobia NR SR (od roku 2023).
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-sky-soft p-3">
            <p className="text-xl font-bold leading-none text-sky-ink">Celý program</p>
            <p className="mt-1 text-xs text-ink/70">prečíta AI</p>
          </div>
          <div className="rounded-2xl bg-sun-soft p-3">
            <p className="text-xl font-bold leading-none text-sun-deep">1 vetu</p>
            <p className="mt-1 text-xs text-ink/70">presné znenie sľubu</p>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-[13px] text-muted">
          <UserCircleIcon className="size-4.5 shrink-0" />
          Pri každom verdikte uvádzame, či ho hodnotila AI, alebo ho overil politológ.
        </p>
      </div>
    </div>
  )
}

export function HowItWorksPage() {
  return (
    <>
      <header className="relative overflow-hidden bg-brand">
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-brand/40 via-brand/70 to-brand-deep" />
        <div className="desktop-container relative px-5 pt-10 pb-6 lg:px-0 lg:py-10">
          <h1 className="text-[30px] font-bold leading-[1.12] text-white lg:text-[38px]">Ako overujeme sľuby?</h1>
          <p className="mt-2 text-[15px] text-white/85 lg:text-[19px]">AI nájde sľub, dôkazy ukážu, čo sa naozaj stalo, a politológ výsledok overí.</p>
        </div>
      </header>

      <section className="desktop-container mt-8 px-5 lg:mt-10 lg:px-0">
        <SectionTitle>3 jednoduché kroky</SectionTitle>
        {/* Phone: a vertical timeline. From md: 3 cards side by side, text aligned at the top. */}
        <ol className="relative flex flex-col gap-3 md:grid md:grid-cols-3 md:gap-4 lg:gap-6">
          <span aria-hidden="true" className="absolute top-8 bottom-8 left-[39px] w-0.5 bg-line md:hidden" />
          {steps.map((step, index) => (
            <li key={step.title} className="relative flex items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-line md:flex-col md:items-start md:p-5 lg:min-h-[210px] lg:p-6">
              <span aria-hidden="true" className={cx('flex size-12 shrink-0 items-center justify-center rounded-2xl', step.tone)}>
                <step.icon className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-muted">KROK {index + 1}</p>
                <h3 className="text-[17px] font-bold leading-tight text-ink">{step.title}</h3>
                <p className="mt-0.5 text-sm text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="desktop-container mt-8 px-5 lg:mt-12 lg:px-0">
        <SectionTitle>AI v akcii</SectionTitle>
        <AiFinder />
      </section>

      <section className="desktop-container mt-8 px-5 lg:mt-12 lg:px-0">
        <SectionTitle>Čo znamenajú výsledky?</SectionTitle>
        <ul className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3 lg:gap-4">
          {verdictList.map(verdict => (
            <li key={verdict.key}>
              <a href={promisesHref({ verdict: verdict.key })} className={cx('flex h-full items-center gap-3.5 rounded-3xl p-4 text-left ring-2 ring-transparent transition active:scale-[0.99]', verdict.softBgClass, verdictHoverRing[verdict.key])}>
                <span aria-hidden="true" className={cx('flex size-11 shrink-0 items-center justify-center rounded-2xl text-white', verdict.solidBgClass)}>
                  <verdict.icon className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-base font-bold leading-tight', verdict.textClass)}>{verdict.label}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-ink/75">{verdict.description}</span>
                </span>
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-ink/40" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Side by side from sm, centered and not wider than 800 px. */}
      <section className="mx-auto mt-8 flex max-w-[800px] flex-col gap-2.5 px-5 sm:flex-row lg:mt-12 lg:px-0">
        <ButtonLink href={promisesHref()} fullWidth rightIcon={<ArrowRightIcon />}>
          Pozrieť sľuby
        </ButtonLink>
        <ButtonLink href={pageHref('data')} variant="secondary" fullWidth leftIcon={<ArrowDownTrayIcon />}>
          Zdroje a otvorené dáta
        </ButtonLink>
      </section>
    </>
  )
}
