import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageView } from '../src/App.tsx'
import { verdictList } from '../src/constants/verdicts.ts'
import { HowItWorksPage } from '../src/pages/HowItWorksPage.tsx'

const html = renderToStaticMarkup(<HowItWorksPage />)

test('the /ako-to-funguje route shows the page', () => {
  const page = renderToStaticMarkup(<PageView page="how" />)
  assert.match(page, /<h1[^>]*>Ako overujeme sľuby\?<\/h1>/)
  assert.match(page, /href="#\/ako-to-funguje" aria-current="page"/)
})

test('explains the 3 steps of the review', () => {
  assert.match(html, /3 jednoduché kroky/)
  for (const step of ['AI nájde sľub', 'Porovnáme dôkazy', 'Politológ overí']) assert.ok(html.includes(`>${step}</h3>`), step)
  assert.equal((html.match(/>KROK \d</g) ?? []).length, 3)
})

test('lists all 4 verdicts with text, icon and a link to the filtered list', () => {
  for (const verdict of verdictList) {
    assert.ok(html.includes(`>${verdict.label}</span>`), verdict.label)
    assert.ok(html.includes(verdict.description), verdict.description)
    assert.ok(html.includes(`href="#/sluby?verdict=${verdict.key}"`), verdict.key)
  }
})

test('the AI example is marked as illustrative and the AI labelling is explained', () => {
  assert.match(html, /Ilustračný príklad – nejde o skutočný sľub\./)
  assert.match(html, /9\. volebného obdobia NR SR/)
  assert.match(html, /či ho hodnotila AI, alebo ho overil politológ/)
})

test('ends with links to the promises and open data', () => {
  assert.match(html, /<a[^>]*href="#\/sluby"[^>]*><span>Pozrieť sľuby<\/span>/)
  assert.match(html, /<a[^>]*href="#\/otvorene-data"[^>]*>.*Zdroje a otvorené dáta/)
})
