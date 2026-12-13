import { useEffect, useId, useImperativeHandle, useRef, type ClipboardEvent, type KeyboardEvent, type Ref } from 'react'
import { ExclamationCircleIcon } from '@heroicons/react/20/solid'
import { cx } from '../../../lib/cx'

/** Authenticator apps (backend: pyotp defaults) show 6-digit codes. */
export const TOTP_LENGTH = 6

export type TotpCodeInputHandle = {
  /** Focuses the first empty box (or the last one when the code is complete). */
  focus: () => void
}

export type TotpCodeInputProps = {
  ref?: Ref<TotpCodeInputHandle>
  label?: string
  hideLabel?: boolean
  hint?: string
  error?: string
  /** One character per box, a space for an empty box (so a gap in the middle stays in place). */
  value: string
  onChange: (value: string) => void
  /** Called with the 6 digits as soon as the user fills the last empty box. */
  onComplete?: (code: string) => void
  disabled?: boolean
  className?: string
}

const toDigits = (value: string) => Array.from({ length: TOTP_LENGTH }, (_, index) => (/\d/.test(value[index] ?? '') ? value[index] : ''))
const toValue = (digits: string[]) => digits.map(digit => digit || ' ').join('').trimEnd()

/**
 * The 6-digit code from an authenticator app, one box per digit.
 * Typing moves to the next box, Backspace to the previous one; pasting or the phone's
 * one-time-code autofill spreads the whole code across the boxes.
 */
export function TotpCodeInput({
  ref,
  label = 'Kód z aplikácie',
  hideLabel = false,
  hint,
  error,
  value,
  onChange,
  onComplete,
  disabled = false,
  className,
}: TotpCodeInputProps) {
  const id = useId()
  const labelId = `${id}-label`
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const digits = toDigits(value)

  const focusBox = (index: number) => boxes.current[Math.max(0, Math.min(index, TOTP_LENGTH - 1))]?.focus()

  useImperativeHandle(ref, () => ({
    focus: () => {
      const firstEmpty = boxes.current.findIndex(box => box && !box.value)
      focusBox(firstEmpty === -1 ? TOTP_LENGTH - 1 : firstEmpty)
    },
  }))

  // When the code is cleared (e.g. after a wrong code) while the user is in the boxes, start again at the first one.
  useEffect(() => {
    if (value.trim()) return
    if (boxes.current.some(box => box && box === document.activeElement)) boxes.current[0]?.focus()
  }, [value])

  const commit = (next: string[], focusIndex: number) => {
    onChange(toValue(next))
    focusBox(focusIndex)
    if (next.every(Boolean)) onComplete?.(next.join(''))
  }

  /** Puts the `incoming` digits into the boxes from `start` on; a whole code always starts at the first box. */
  const spread = (start: number, incoming: string) => {
    const next = [...digits]
    const from = incoming.length >= TOTP_LENGTH ? 0 : start
    incoming
      .slice(0, TOTP_LENGTH - from)
      .split('')
      .forEach((digit, offset) => {
        next[from + offset] = digit
      })
    commit(next, from + incoming.length)
  }

  const onBoxChange = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, '')
    if (!typed) {
      // Emptied with Delete / Backspace; letters and other characters are just ignored.
      if (!raw) commit(digits.map((digit, i) => (i === index ? '' : digit)), index)
      return
    }
    if (typed.length === 1) return spread(index, typed)
    // The box already had a digit and the caret was beside it: keep just the new one.
    if (typed.length === 2 && digits[index]) return spread(index, typed[0] === digits[index] ? typed[1] : typed[0])
    spread(index, typed) // autofill of the whole code
  }

  const keyMoves: Record<string, (index: number) => number> = {
    ArrowLeft: index => index - 1,
    ArrowRight: index => index + 1,
    Home: () => 0,
    End: () => TOTP_LENGTH - 1,
  }

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault()
      commit(digits.map((digit, i) => (i === index - 1 ? '' : digit)), index - 1)
      return
    }
    const move = keyMoves[event.key]
    if (move) {
      event.preventDefault()
      focusBox(move(index))
    }
  }

  const onPaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '')
    if (pasted) spread(index, pasted)
  }

  return (
    <div className={className}>
      <span id={labelId} className={cx('mb-2 block text-[15px] font-semibold text-ink', hideLabel && 'sr-only')}>
        {label}
      </span>
      <div role="group" aria-labelledby={labelId} aria-describedby={describedBy} className="grid grid-cols-6 gap-2 sm:gap-2.5">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={element => {
              boxes.current[index] = element
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            // Only the first box takes the phone's one-time-code autofill; the code is spread from there.
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`Číslica ${index + 1} zo ${TOTP_LENGTH}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={index === 0 ? describedBy : undefined}
            disabled={disabled}
            value={digit}
            onChange={event => onBoxChange(index, event.target.value)}
            onKeyDown={event => onKeyDown(index, event)}
            onPaste={event => onPaste(index, event)}
            onFocus={event => event.target.select()}
            className={cx(
              'h-14 w-full min-w-0 rounded-2xl bg-white text-center text-2xl font-bold text-ink caret-brand outline-none transition',
              'disabled:cursor-not-allowed disabled:bg-paper disabled:opacity-60',
              error ? 'ring-2 ring-coral-ink' : 'ring-1 ring-line focus:ring-2 focus:ring-brand',
            )}
          />
        ))}
      </div>
      {hint && (
        <p id={hintId} className="mt-2 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-coral-ink">
          <ExclamationCircleIcon aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
