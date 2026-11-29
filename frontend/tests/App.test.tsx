import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import App from '../src/App.tsx'

test('renders the application heading and development notice', () => {
  const html = renderToStaticMarkup(<App />)
  assert.match(html, /<h1[^>]*>Sľubomer<\/h1>/)
  assert.match(html, /Vývojová verzia/)
  assert.match(html, /<main/)
})
