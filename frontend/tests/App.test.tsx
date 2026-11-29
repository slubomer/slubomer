import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import App, { PageView } from '../src/App.tsx'
import { pageFromHash, pageHref, pageLabel, tabs } from '../src/nav.ts'

test('renders the public layout and development notice', () => {
  const html = renderToStaticMarkup(<App />)
  assert.match(html, /<header/)
  assert.match(html, /<footer/)
  assert.match(html, /<main/)
  assert.match(html, /Vývojová verzia/)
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
  assert.match(html, /underline decoration-2/)
})

test('footer links to methodology and open data', () => {
  const html = renderToStaticMarkup(<PageView page="data" />)
  assert.match(html, /href="#\/ako-to-funguje"/)
  assert.match(html, /href="#\/otvorene-data" aria-current="page"/)
})
