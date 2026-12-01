import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import App, { PageView } from '../src/App.tsx'
import { pageFromHash, pageHref, pageLabel, tabs } from '../src/nav.ts'

test('renders the public layout with the Figma logo and demo-data notice', () => {
  const html = renderToStaticMarkup(<App />)
  assert.match(html, /<header/)
  assert.match(html, /<footer/)
  assert.match(html, /<main/)
  assert.match(html, /src="\/assets\/favicon.svg"/)
  assert.match(html, /Kto plní sľuby\?/)
  assert.match(html, /Ukážkové sľuby a verdikty slúžia len na prezentáciu\./)
  assert.equal((html.match(/<nav/g) ?? []).length, 2)
})

test('each navigation route has a page and a valid hash link', () => {
  for (const page of [...tabs.map(tab => tab.id), 'data'] as const) {
    assert.equal(pageFromHash(pageHref(page)), page)
    const html = renderToStaticMarkup(<PageView page={page} />)
    assert.ok(html.includes(`>${pageLabel(page)}</h1>`))
  }
  assert.equal(pageFromHash(''), 'home')
  assert.equal(pageFromHash('#/unknown'), 'home')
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
