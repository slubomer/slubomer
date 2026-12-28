import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import App, { PageView } from '../src/App.tsx'
import { pageFromHash, pageHref, pageLabel, promiseHref, promisesHref, tabs } from '../src/nav.ts'

test('renders the public layout with the home page (no demo data)', () => {
  const html = renderToStaticMarkup(<App />)
  assert.match(html, /<header/)
  assert.match(html, /<footer/)
  assert.match(html, /<main/)
  assert.match(html, /src="\/assets\/favicon.svg"/)
  assert.match(html, /<h1[^>]*>Čo politici sľúbili\?/)
  // Statistics come from the API, so the first render shows the loading state.
  assert.match(html, /Načítavam štatistiky…/)
  assert.doesNotMatch(html, /Ukážkové/)
  assert.equal((html.match(/<nav/g) ?? []).length, 2)
})

test('each navigation route has a page and a valid hash link', () => {
  for (const page of [...tabs.map(tab => tab.id), 'data'] as const) {
    assert.equal(pageFromHash(pageHref(page)), page)
    if (page === 'home' || page === 'how') continue // these pages have their own Figma headings
    const html = renderToStaticMarkup(<PageView page={page} />)
    assert.ok(html.includes(`>${pageLabel(page)}</h1>`), page)
  }
  assert.equal(pageFromHash(''), 'home')
  assert.equal(pageFromHash('#/unknown'), 'home')
})

test('sub-paths and queries belong to their page', () => {
  assert.equal(pageFromHash('#/sluby?q=dane'), 'promises')
  assert.equal(pageFromHash('#/sluby/zvysime-platy'), 'promises')
  assert.equal(pageFromHash('#/sluby/'), 'promises')
  assert.equal(pageFromHash('#/?x=1'), 'home')
  assert.equal(pageFromHash('#/slubyxyz'), 'home')
  assert.equal(promisesHref(), '#/sluby')
  assert.equal(promisesHref({ q: '  ' }), '#/sluby')
  assert.equal(promisesHref({ q: 'dane a odvody' }), '#/sluby?q=dane+a+odvody')
  assert.equal(promisesHref({ verdict: 'porusene' }), '#/sluby?verdict=porusene')
  assert.equal(promisesHref({ q: 'dane', verdict: 'splnene' }), '#/sluby?q=dane&verdict=splnene')
  assert.equal(promiseHref('zvýšime platy'), '#/sluby/zv%C3%BD%C5%A1ime%20platy')
})

test('desktop and mobile links identify the current page', () => {
  const html = renderToStaticMarkup(<PageView page="promises" />)
  assert.equal((html.match(/href="#\/sluby" aria-current="page"/g) ?? []).length, 2)
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 2)
  // Figma: active tab = mint pill; on mobile also a solid icon and bold label (not color only). No underline.
  assert.match(html, /aria-current="page" class="[^"]*bg-mint text-brand/)
  assert.match(html, /font-bold">Sľuby<\/span>/)
  assert.doesNotMatch(html, /underline/)
})

test('footer links to methodology and open data', () => {
  const html = renderToStaticMarkup(<PageView page="data" />)
  assert.match(html, /href="#\/ako-to-funguje"/)
  assert.match(html, /href="#\/otvorene-data" aria-current="page"/)
})

test('every page carries the copyright with the current year', () => {
  const html = renderToStaticMarkup(<PageView page="glossary" />)
  const notice = `© ${new Date().getFullYear()} Sľubomer. Všetky práva vyhradené.`
  assert.equal(html.split(notice).length - 1, 2, 'once in the desktop footer, once at the end of the page on phones')
})
