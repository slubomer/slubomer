import { useId, useState } from 'react'

/** "Zabudnuté heslo?" link that opens a note: the backend has no password reset, an admin sets a new one. */
export function ForgotPassword() {
  const [open, setOpen] = useState(false)
  const noteId = useId()
  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        aria-controls={noteId}
        className="rounded-md text-sm font-semibold text-brand hover:underline"
      >
        Zabudnuté heslo?
      </button>
      {open && (
        <p id={noteId} className="mt-2 w-full rounded-2xl bg-paper px-4 py-3 text-sm text-muted">
          Heslo sa tu obnoviť nedá. Požiadaj administrátora, aby ti nastavil nové.
        </p>
      )}
    </div>
  )
}
