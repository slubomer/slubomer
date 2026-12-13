import './dom.ts'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'
import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { useTypingText } from '../src/hooks/useTypingText.ts'
import { HomeHero, placeholderTopics, staticPlaceholder } from '../src/pages/home/HomeHero.tsx'

const timing = { typeMs: 10, deleteMs: 5, holdMs: 100, gapMs: 20 }

/** Fakes matchMedia so the animation may run (reduce = user prefers reduced motion). */
function setReducedMotion(reduce: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({ matches: reduce && query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }),
  })
}

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] })
  setReducedMotion(false)
})

afterEach(() => {
  cleanup()
  mock.timers.reset()
  Reflect.deleteProperty(window, 'matchMedia')
})

const tick = (ms: number) => act(() => mock.timers.tick(ms))

/** Advances time in 1 ms steps, so timers scheduled by other timers also fire (node:test mock timers do not chain within one tick). */
function advance(ms: number) {
  for (let i = 0; i < ms; i++) tick(1)
}

test('types each word letter by letter, holds it, deletes it and moves on', () => {
  const { result } = renderHook(() => useTypingText(['Ab', 'Cde'], true, timing))
  assert.equal(result.current, null) // before the first gap

  tick(20)
  assert.equal(result.current, 'A')
  tick(10)
  assert.equal(result.current, 'Ab')
  tick(99)
  assert.equal(result.current, 'Ab') // still holding
  tick(1)
  assert.equal(result.current, 'A')
  tick(5)
  assert.equal(result.current, '')
  tick(20)
  assert.equal(result.current, 'C') // next word
  tick(10)
  tick(10)
  assert.equal(result.current, 'Cde')
})

test('loops back to the first word', () => {
  const { result } = renderHook(() => useTypingText(['A', 'B'], true, timing))
  const seen = new Set<string>()
  for (let i = 0; i < 60; i++) {
    tick(5)
    if (result.current) seen.add(result.current)
  }
  assert.deepEqual([...seen].sort(), ['A', 'B'])
})

test('does not animate when the user prefers reduced motion', () => {
  setReducedMotion(true)
  const { result } = renderHook(() => useTypingText(['Ab'], true, timing))
  tick(1000)
  assert.equal(result.current, null)
})

test('stops when disabled and restarts from the beginning when enabled again', () => {
  const { result, rerender } = renderHook(({ on }) => useTypingText(['Abc'], on, timing), { initialProps: { on: true } })
  advance(30)
  assert.equal(result.current, 'Ab')
  rerender({ on: false })
  assert.equal(result.current, null)
  tick(1000)
  assert.equal(result.current, null)
  rerender({ on: true })
  advance(20)
  assert.equal(result.current, 'A')
})

test('hero placeholder types the topics and is static before hydration', async () => {
  assert.deepEqual([...placeholderTopics], ['Zdravotníctvo', 'Školstvo', 'Doprava', 'Verejná správa'])
  // Server render (no animation yet): the Figma placeholder.
  assert.match(renderToStaticMarkup(<HomeHero onSearch={() => {}} />), new RegExp(`placeholder="${staticPlaceholder}"`))

  render(<HomeHero onSearch={() => {}} />)
  const input = screen.getByRole('searchbox', { name: 'Hľadať medzi sľubmi' })
  advance(350 + 90 * 'Zdravotníctvo'.length)
  assert.equal(input.getAttribute('placeholder'), 'Zdravotníctvo|')
})
