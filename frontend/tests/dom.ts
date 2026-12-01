/**
 * Minimal browser environment for interaction tests (node:test + jsdom).
 * Import this FIRST in a test file, before React Testing Library.
 */
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html lang="sk"><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
})

const target = globalThis as unknown as Record<string, unknown>
const source = dom.window as unknown as Record<string, unknown>

for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (key in target) continue
  Object.defineProperty(target, key, { configurable: true, get: () => source[key] })
}
Object.defineProperty(target, 'window', { configurable: true, value: dom.window })
Object.defineProperty(target, 'document', { configurable: true, value: dom.window.document })
Object.defineProperty(target, 'navigator', { configurable: true, value: dom.window.navigator })

target.IS_REACT_ACT_ENVIRONMENT = true

// jsdom has no layout: MUI charts need ResizeObserver to exist (they then render at 0×0).
if (!('ResizeObserver' in target)) {
  target.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}
