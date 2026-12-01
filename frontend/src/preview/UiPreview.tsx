/**
 * TEMPORARY preview of all shared UI components for visual comparison with Figma.
 * Dev only: open http://localhost:3000/preview.html (not part of the production build).
 */
import { useState, type ReactNode } from 'react'
import { ArrowRightIcon, PaperAirplaneIcon } from '@heroicons/react/20/solid'
import { promiseVerdictKey } from '../api/verdicts'
import { VerdictBarChart } from '../components/charts/VerdictBarChart'
import { VerdictDonutChart } from '../components/charts/VerdictDonutChart'
import { Button, type ButtonVariant } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { Input } from '../components/ui/Input'
import { LoadingState } from '../components/ui/LoadingState'
import { Logo } from '../components/ui/Logo'
import { PromiseCard } from '../components/ui/PromiseCard'
import { SearchInput } from '../components/ui/SearchInput'
import { VerdictBadge } from '../components/ui/VerdictBadge'
import { verdictList } from '../constants/verdicts'
import { statsBySubject } from '../lib/stats'
import { mockCategoryTone, mockPromiseImage, mockPromises } from '../mocks/promises'

const variants: ButtonVariant[] = ['primary', 'secondary', 'outline', 'ghost', 'inverse']

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-line lg:p-7">
      <h2 className="text-xl font-bold">{title}</h2>
      {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

export function UiPreview() {
  const [query, setQuery] = useState('obchvat')
  const [loading, setLoading] = useState(false)
  const stats = statsBySubject(mockPromises)
  const cards = [mockPromises[4], mockPromises[1], mockPromises[6], mockPromises[3]]

  return (
    <div className="min-h-dvh bg-paper pb-16 text-ink">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1264px] items-center gap-4 px-5 py-4">
          <Logo />
          <span className="ml-auto rounded-full bg-sun-soft px-3 py-1 text-xs font-semibold text-sun-ink">Dočasný náhľad komponentov</span>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1264px] flex-col gap-6 px-5 pt-8">
        <Block title="Logo" note="Figma: logo file, component „Logo“ – 32 px (hlavička) a 28 px (pätička).">
          <div className="flex flex-wrap items-center gap-6">
            <Logo size="md" />
            <Logo size="sm" />
            <Logo markOnly />
            <span className="rounded-2xl bg-brand p-3">
              <Logo tone="light" />
            </span>
          </div>
        </Block>

        <Block title="Button" note="Varianty × veľkosti, disabled, loading, ikony. Hover / focus over myšou a klávesom Tab.">
          <div className="flex flex-col gap-4">
            {variants.map(variant => (
              <div key={variant} className={variant === 'inverse' ? '-mx-2 flex flex-wrap items-center gap-3 rounded-2xl bg-brand p-2' : 'flex flex-wrap items-center gap-3'}>
                <code className={variant === 'inverse' ? 'w-20 text-xs text-white' : 'w-20 text-xs text-muted'}>{variant}</code>
                <Button variant={variant}>Pozrieť sľuby</Button>
                <Button variant={variant} size="sm">
                  Malé
                </Button>
                <Button variant={variant} rightIcon={<ArrowRightIcon />}>
                  S ikonou
                </Button>
                <Button variant={variant} disabled>
                  Neaktívne
                </Button>
                <Button variant={variant} loading>
                  Odosielam
                </Button>
              </div>
            ))}
            <Button fullWidth rightIcon={<PaperAirplaneIcon />} loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500) }}>
              Odoslať upozornenie (klikni pre loading)
            </Button>
          </div>
        </Block>

        <Block title="Input + SearchInput" note="Label, placeholder, hint, chyba, nepovinné, disabled; vyhľadávanie s tlačidlom Vymazať (aj kláves Escape).">
          <div className="grid gap-5 lg:grid-cols-2">
            <SearchInput value={query} onChange={setQuery} className="lg:col-span-2" />
            <Input label="Odkaz na dôkaz" optional type="url" placeholder="https://…" />
            <Input label="Tvoj e-mail" type="email" placeholder="ty@email.sk" hint="Len ak chceš vedieť, ako to dopadlo." />
            <Input label="E-mail" type="email" defaultValue="ty@email" error="Zadaj platnú e-mailovú adresu." />
            <Input label="Neaktívne pole" disabled placeholder="Nedá sa upraviť" />
          </div>
        </Block>

        <Block title="VerdictBadge" note="Štyri verdikty – vždy text + farba + ikona. Konfigurácia: src/constants/verdicts.ts.">
          <div className="flex flex-wrap items-center gap-3">
            {verdictList.map(verdict => (
              <VerdictBadge key={verdict.key} verdict={verdict.key} />
            ))}
            {verdictList.map(verdict => (
              <VerdictBadge key={`sm-${verdict.key}`} verdict={verdict.key} size="sm" />
            ))}
          </div>
        </Block>

        <Block title="PromiseCard" note="Mobil: 88 × 104 px obrázok; od lg: 150 px. Celá karta je odkaz (Tab → viditeľný focus).">
          <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <div className="flex flex-col gap-3 rounded-3xl bg-paper p-3 ring-1 ring-line">
              <p className="text-xs font-semibold text-muted">Mobil (360 px)</p>
              {cards.slice(0, 3).map(promise => (
                <PromiseCard
                  key={promise.slug}
                  href={`#/sluby/${promise.slug}`}
                  title={promise.title}
                  subject={promise.subject.name}
                  verdict={promiseVerdictKey(promise)}
                  category={promise.category && { label: promise.category.label, tone: mockCategoryTone(promise.category.slug) }}
                  imageUrl={mockPromiseImage(promise.slug)}
                />
              ))}
            </div>
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:content-start lg:gap-4">
              {cards.map(promise => (
                <PromiseCard
                  key={promise.slug}
                  href={`#/sluby/${promise.slug}`}
                  title={promise.title}
                  subject={promise.subject.name}
                  verdict={promiseVerdictKey(promise)}
                  category={promise.category && { label: promise.category.label, tone: mockCategoryTone(promise.category.slug) }}
                  imageUrl={mockPromiseImage(promise.slug)}
                />
              ))}
              <PromiseCard title="Sľub bez verdiktu, obrázka a odkazu" subject="Subjekt A" category={{ label: 'Doprava', tone: 'sky' }} />
            </div>
          </div>
        </Block>

        <Block title="LoadingState / EmptyState / ErrorState" note="Loading a Error nie sú vo Figme – odvodené od prázdneho stavu.">
          <div className="grid gap-4 lg:grid-cols-3">
            <LoadingState message="Pripravujeme zoznam sľubov." />
            <EmptyState action={{ label: 'Zrušiť filtre', onClick: () => setQuery('') }} />
            <ErrorState onRetry={() => undefined} />
          </div>
        </Block>

        <Block title="Grafy (MUI X Charts)" note="Ukážkové dáta podľa Figma prototypu.">
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-6">
            <VerdictDonutChart stats={stats} onSelectSubject={() => undefined} />
            <VerdictBarChart stats={stats} />
            <VerdictDonutChart stats={[]} />
          </div>
        </Block>
      </div>
    </div>
  )
}
