import { useEffect, useState } from 'react'

export type TypingOptions = {
  /** ms per typed letter */
  typeMs?: number
  /** ms per deleted letter */
  deleteMs?: number
  /** how long a full word stays before it is deleted */
  holdMs?: number
  /** pause before the next word starts */
  gapMs?: number
}

function prefersReducedMotion(): boolean {
  // No matchMedia (server render, tests) → treat as reduced motion: no animation.
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Types each word letter by letter, holds it, deletes it and moves to the next one, in a loop.
 * Returns `null` when the animation does not run (reduced motion, server, `enabled = false`),
 * so the caller can show a static text instead.
 */
export function useTypingText(words: readonly string[], enabled = true, { typeMs = 90, deleteMs = 45, holdMs = 1400, gapMs = 350 }: TypingOptions = {}): string | null {
  const [text, setText] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || words.length === 0 || prefersReducedMotion()) {
      setText(null)
      return
    }
    let word = 0
    let length = 0
    let deleting = false
    let timer: ReturnType<typeof setTimeout>

    const tick = () => {
      const current = words[word]
      if (!deleting) {
        length += 1
        setText(current.slice(0, length))
        if (length === current.length) {
          deleting = true
          timer = setTimeout(tick, holdMs)
          return
        }
        timer = setTimeout(tick, typeMs)
      } else {
        length -= 1
        setText(current.slice(0, length))
        if (length === 0) {
          deleting = false
          word = (word + 1) % words.length
          timer = setTimeout(tick, gapMs)
          return
        }
        timer = setTimeout(tick, deleteMs)
      }
    }

    timer = setTimeout(tick, gapMs)
    return () => clearTimeout(timer)
    // Restart only when the word list or timing actually changes.
  }, [enabled, words.join('\u0000'), typeMs, deleteMs, holdMs, gapMs])

  return text
}
