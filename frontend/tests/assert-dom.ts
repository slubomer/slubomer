/**
 * DOM-safe assertions for tests that run in jsdom.
 *
 * When a `node:assert` assertion fails, it prints the actual value. For a jsdom element
 * that walks the whole window/document object graph and can block the test process
 * for minutes (in CI it ended with SIGKILL and "Promise resolution is still pending").
 * Inside `waitFor` a failing check is normal (it is retried), so it must stay cheap.
 * These helpers compare elements without ever printing them.
 */
import assert from 'node:assert/strict'

/** Short, safe description of an element, e.g. `<p> "Načítavam…"`. */
function describeNode(node: unknown): string {
  if (node === null || node === undefined) return String(node)
  const element = node as { tagName?: string; textContent?: string | null }
  const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
  return `<${(element.tagName ?? 'node').toLowerCase()}>${text ? ` "${text}"` : ''}`
}

/** The query found nothing (use with `queryBy…`). */
export function assertAbsent(node: unknown, what: string): void {
  if (node !== null) assert.fail(`${what} should not be on the page, found ${describeNode(node)}`)
}

/** `node` has keyboard focus. */
export function assertFocused(node: unknown, what: string): void {
  const active = document.activeElement
  if (active !== node) assert.fail(`${what} should have focus, but focus is on ${describeNode(active)}`)
}
