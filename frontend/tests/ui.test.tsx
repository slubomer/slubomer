import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { Button } from '../src/components/ui/Button.tsx'
import { EmptyState } from '../src/components/ui/EmptyState.tsx'
import { ErrorState } from '../src/components/ui/ErrorState.tsx'
import { Input } from '../src/components/ui/Input.tsx'
import { LoadingState } from '../src/components/ui/LoadingState.tsx'
import { Logo } from '../src/components/ui/Logo.tsx'
import { PromiseCard } from '../src/components/ui/PromiseCard.tsx'
import { SearchInput } from '../src/components/ui/SearchInput.tsx'
import { VerdictBadge } from '../src/components/ui/VerdictBadge.tsx'
import { verdictList } from '../src/constants/verdicts.ts'

const html = renderToStaticMarkup

test('Button renders a native button with type="button" by default', () => {
  const out = html(<Button>Uložiť</Button>)
  assert.match(out, /^<button type="button"/)
  assert.match(out, /bg-brand/)
  assert.match(out, /h-13/)
  assert.match(html(<Button type="submit">Odoslať</Button>), /type="submit"/)
})

test('Button variants and sizes map to Figma styles', () => {
  assert.match(html(<Button variant="secondary">A</Button>), /bg-mint text-brand/)
  assert.match(html(<Button variant="outline">A</Button>), /ring-1 ring-line/)
  assert.match(html(<Button variant="ghost">A</Button>), /text-brand underline-offset-4/)
  assert.match(html(<Button variant="inverse">A</Button>), /bg-white text-brand/)
  assert.match(html(<Button size="sm">A</Button>), /h-11/)
  assert.match(html(<Button className="mt-4">A</Button>), /mt-4/)
})

test('Button disabled and loading states', () => {
  assert.match(html(<Button disabled>A</Button>), /disabled=""/)
  const loading = html(<Button loading>Odosielam</Button>)
  assert.match(loading, /disabled=""/)
  assert.match(loading, /aria-busy="true"/)
  assert.match(loading, /animate-spin/)
  assert.match(loading, /Odosielam/)
})

test('Button renders icons as decorative', () => {
  const out = html(<Button leftIcon={<svg data-testid="l" />} rightIcon={<svg data-testid="r" />}>Ďalej</Button>)
  assert.equal((out.match(/aria-hidden="true"/g) ?? []).length, 2)
})

test('Input links label, hint and error to the field', () => {
  const out = html(<Input id="mail" label="E-mail" hint="Len ak chceš." error="Neplatný e-mail." placeholder="ty@email.sk" />)
  assert.match(out, /<label for="mail"/)
  assert.match(out, /id="mail"/)
  assert.match(out, /aria-invalid="true"/)
  assert.match(out, /aria-describedby="mail-hint mail-error"/)
  assert.match(out, /placeholder="ty@email.sk"/)
  assert.match(out, /Neplatný e-mail\./)
  assert.match(out, /ring-coral-ink/)
})

test('Input without error is not invalid and can mark optional', () => {
  const out = html(<Input label="Odkaz" optional />)
  assert.doesNotMatch(out, /aria-invalid/)
  assert.match(out, /nepovinné/)
})

test('SearchInput has an accessible name and clear button only with a value', () => {
  const empty = html(<SearchInput value="" onChange={() => undefined} />)
  assert.match(empty, /role="search"/)
  assert.match(empty, /type="search"/)
  assert.match(empty, /Hľadať sľub/)
  assert.match(empty, /placeholder="Názov sľubu alebo téma"/)
  assert.doesNotMatch(empty, /Vymazať/)
  assert.match(html(<SearchInput value="škola" onChange={() => undefined} />), /aria-label="Vymazať vyhľadávanie"/)
})

test('VerdictBadge renders all four labels with their own colors', () => {
  for (const verdict of verdictList) {
    const out = html(<VerdictBadge verdict={verdict.key} />)
    assert.match(out, new RegExp(`>${verdict.label}</span>$`))
    assert.ok(out.includes(verdict.softBgClass))
    assert.ok(out.includes(verdict.textClass))
    assert.match(out, /<svg/)
    assert.match(out, /sr-only">Výsledok: </)
  }
  assert.match(html(<VerdictBadge verdict="splnene" size="sm" />), /h-6/)
})

test('PromiseCard shows the Figma fields and every verdict label', () => {
  for (const verdict of verdictList) {
    const out = html(
      <PromiseCard
        title="Postavíme obchvat mesta"
        subject="Subjekt B"
        verdict={verdict.key}
        category={{ label: 'Doprava', tone: 'sky' }}
        imageUrl="/photo.jpg"
        href="#/sluby/obchvat"
      />,
    )
    assert.match(out, /^<article/)
    assert.match(out, /<h3[^>]*><a href="#\/sluby\/obchvat"[^>]*>Postavíme obchvat mesta<\/a><\/h3>/)
    assert.match(out, /Subjekt B/)
    assert.match(out, /Doprava/)
    assert.match(out, /bg-sky text-white/)
    assert.match(out, /src="\/photo.jpg"/)
    assert.ok(out.includes(`>${verdict.label}</span>`))
  }
})

test('PromiseCard without link, verdict or image still renders', () => {
  const out = html(<PromiseCard title="Sľub" subject="Subjekt A" headingLevel="h2" />)
  assert.doesNotMatch(out, /<a /)
  assert.doesNotMatch(out, /<img/)
  assert.doesNotMatch(out, /data-verdict/)
  assert.match(out, /<h2/)
})

test('state components announce themselves and render optional actions', () => {
  const loading = html(<LoadingState />)
  assert.match(loading, /role="status"/)
  assert.match(loading, /aria-busy="true"/)
  assert.match(loading, /Načítavam…/)

  const empty = html(<EmptyState action={{ label: 'Zrušiť filtre', onClick: () => undefined }} />)
  assert.match(empty, /Nič sme nenašli/)
  assert.match(empty, /Zrušiť filtre/)
  assert.doesNotMatch(html(<EmptyState message="Žiadne sľuby." />), /<button/)

  const error = html(<ErrorState message="Server neodpovedá." onRetry={() => undefined} />)
  assert.match(error, /role="alert"/)
  assert.match(error, /Server neodpovedá\./)
  assert.match(error, /Skúsiť znova/)
  assert.doesNotMatch(html(<ErrorState />), /<button/)
})

test('Logo uses the Figma logo tile and Momo Trust Display wordmark', () => {
  const out = html(<Logo />)
  assert.match(out, /src="\/assets\/favicon.svg"/)
  assert.match(out, /font-logo[^"]*">Sľubomer</)
  assert.doesNotMatch(html(<Logo markOnly />), /Sľubomer/)
})
