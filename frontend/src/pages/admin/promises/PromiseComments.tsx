import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChatBubbleLeftRightIcon, CheckCircleIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/20/solid'
import type { CommentAdmin, PromiseAdminDetail } from '../../../api/admin'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { ScrollArea } from '../../../components/ui/ScrollArea'
import { Notice } from '../../../components/ui/Notice'
import { Textarea } from '../../../components/ui/Textarea'
import { cx } from '../../../lib/cx'
import { formatDateTime } from '../../../lib/dates'
import { canChangeComment, canCommentPromises } from '../adminAccess'
import { useAdminAction } from '../useAdminAction'
import { commentRoleLabel, initials, isExplained, useCommentAuthors } from './commentAuthors'

/** Limit of `CommentWrite` in backend/app/schemas/admin.py. */
export const COMMENT_MAX = 5000

const emptyText = 'Napíš text komentára.'
const tooLongText = `Komentár môže mať najviac ${new Intl.NumberFormat('sk-SK').format(COMMENT_MAX)} znakov.`

/** Same checks as the backend (`CommentWrite`): not only spaces, at most 5000 characters. */
export function commentError(text: string): string | null {
  const value = text.trim()
  if (!value) return emptyText
  if (value.length > COMMENT_MAX) return tooLongText
  return null
}

type PromiseCommentsProps = {
  promise: PromiseAdminDetail
  /** After a change: load the promise again (the list comes with it). */
  onChanged: () => void
}

/**
 * Comments of political scientists on the internal promise detail (oldest first). The political
 * scientist (and the admin) writes new ones and edits or deletes their own; the editor only reads.
 * Here each comment shows its author's name and account type; the public web shows the role only
 * (backend comment_service.py).
 */
export function PromiseComments({ promise, onChanged }: PromiseCommentsProps) {
  const user = useCurrentUser()
  const canWrite = canCommentPromises(user)
  const [status, setStatus] = useState<string | null>(null)
  const statusRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // After adding, the list scrolls to the new comment (it is the last one) once it has loaded.
  const scrollToEnd = useRef(false)
  useEffect(() => {
    if (!scrollToEnd.current) return
    scrollToEnd.current = false
    const box = scrollRef.current
    box?.scrollTo?.({ top: box.scrollHeight, behavior: 'smooth' })
  }, [promise.comments.length])

  const [editing, setEditing] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<CommentAdmin | null>(null)
  const remove = useAdminAction((api, comment: CommentAdmin) => api.deleteComment(promise.id, comment.id))
  const authors = useCommentAuthors(promise.comments, user)
  const explained = isExplained(promise.comments)

  /** Focus goes to the message when the control that had it disappears (deleted comment, closed editor). */
  const announce = (message: string, focus: boolean) => {
    setStatus(message)
    if (focus) requestAnimationFrame(() => statusRef.current?.focus())
  }

  const confirmDelete = async () => {
    if (!deleting) return
    if (await remove.run(deleting)) {
      setDeleting(null)
      const lastExplaining = deleting.author_role === 'politológ' && promise.comments.filter(comment => comment.author_role === 'politológ').length === 1
      announce(lastExplaining ? 'Komentár je zmazaný. Sľub už nie je dovysvetlený.' : 'Komentár je zmazaný.', true)
      onChanged()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="text-sm">
        <p className={cx('flex items-center gap-1.5 font-semibold', explained ? 'text-leaf-ink' : 'text-muted')}>
          {explained ? <CheckCircleIcon aria-hidden="true" className="size-5 shrink-0" /> : <ChatBubbleLeftRightIcon aria-hidden="true" className="size-5 shrink-0" />}
          {explained ? 'Sľub je dovysvetlený – má komentár politológa.' : 'Sľub zatiaľ nie je dovysvetlený. Dovysvetlí ho prvý komentár politológa.'}
        </p>
        <p className="mt-1 text-muted">Komentár je doplňujúce vysvetlenie pre verejnosť. Verdikt tým nie je overený ani zmenený.</p>
      </div>
      {status && (
        <div ref={statusRef} tabIndex={-1} className="rounded-2xl outline-none">
          <Notice tone="success" role="status">
            {status}
          </Notice>
        </div>
      )}

      {promise.comments.length === 0 ? (
        <p className="text-[15px] text-muted">Zatiaľ bez komentárov.</p>
      ) : (
        // Three comments are visible, the rest scroll; the form below stays in place.
        <ScrollArea ref={scrollRef} label="Komentáre">
          <ul ref={listRef} className="flex flex-col gap-4">
            {promise.comments.map(comment =>
              editing === comment.id ? (
                <li key={comment.id} className="rounded-2xl bg-paper p-4">
                  <EditComment
                    promiseId={promise.id}
                    comment={comment}
                    onCancel={() => {
                      setEditing(null)
                      requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(`[data-edit-comment="${comment.id}"]`)?.focus())
                    }}
                    onSaved={() => {
                      setEditing(null)
                      announce('Komentár je upravený.', true)
                      onChanged()
                    }}
                  />
                </li>
              ) : (
                <li key={comment.id} className="rounded-2xl bg-paper p-4">
                  <CommentAuthor comment={comment} name={comment.author_id === null ? null : authors.get(comment.author_id)} own={comment.author_id === user.id} />
                  <p className="mt-3 text-[15px] whitespace-pre-line">{comment.text}</p>
                  {canChangeComment(user, comment) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<PencilSquareIcon />}
                        data-edit-comment={comment.id}
                        aria-label={`Upraviť komentár z ${formatDateTime(comment.created_at)}`}
                        onClick={() => {
                          setStatus(null)
                          setEditing(comment.id)
                        }}
                      >
                        Upraviť
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<TrashIcon />}
                        aria-label={`Zmazať komentár z ${formatDateTime(comment.created_at)}`}
                        onClick={() => {
                          setStatus(null)
                          remove.reset()
                          setDeleting(comment)
                        }}
                      >
                        Zmazať
                      </Button>
                    </div>
                  )}
                </li>
              ),
            )}
          </ul>
        </ScrollArea>
      )}

      {canWrite && (
        <NewComment
          promiseId={promise.id}
          publicRole={user.role === 'admin' ? 'redakcia' : 'politológ'}
          onAdded={() => {
            scrollToEnd.current = true
            announce(
              user.role === 'overovatel' && !explained ? 'Komentár je pridaný. Sľub je teraz dovysvetlený.' : 'Komentár je pridaný.',
              false,
            )
            onChanged()
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Zmazať komentár?"
        message="Zmizne aj z verejného webu. V auditnej stope ostane záznam, takže sa dá obnoviť."
        confirmLabel="Zmazať"
        onConfirm={confirmDelete}
        busy={remove.busy}
        error={remove.message}
      />
    </div>
  )
}

/**
 * Who wrote the comment and when, at the top of it: avatar, name, account type, date. Without a
 * name (not found, deleted account) the account type stands in its place.
 */
function CommentAuthor({ comment, name, own }: { comment: CommentAdmin; name: string | null | undefined; own: boolean }) {
  const role = commentRoleLabel(comment)
  const shown = comment.author_id === null ? 'Zmazaný účet' : (name ?? role)
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mint text-[13px] font-bold text-brand">
        {initials(shown)}
      </span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] font-bold break-words">
            {shown}
            {own && <span className="font-normal text-muted"> (ty)</span>}
          </span>
          {shown !== role && <Badge tone="neutral">{role}</Badge>}
        </p>
        <p className="text-[13px] text-muted">
          <time dateTime={comment.created_at}>{formatDateTime(comment.created_at)}</time>
          {comment.updated_at && ` · upravené ${formatDateTime(comment.updated_at)}`}
        </p>
      </div>
    </div>
  )
}

function NewComment({ promiseId, publicRole, onAdded }: { promiseId: number; publicRole: string; onAdded: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const add = useAdminAction((api, value: string) => api.addComment(promiseId, value))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const value = text.trim()
    const problem = commentError(text)
    if (problem) {
      setError(problem)
      textRef.current?.focus()
      return
    }
    setError(null)
    if (await add.run(value)) {
      setText('')
      onAdded()
    }
  }

  return (
    <form onSubmit={submit} noValidate className="border-t border-line pt-4">
      <Textarea
        ref={textRef}
        label="Nový komentár"
        hint={
          publicRole === 'redakcia'
            ? 'Zobrazí sa na verejnom webe s označením „redakcia“, bez tvojho mena. Komentár administrátora sľub nedovysvetľuje.'
            : `Zobrazí sa na verejnom webe s označením „${publicRole}“, bez tvojho mena.`
        }
        showCount
        value={text}
        onChange={event => {
          setText(event.target.value)
          if (error) setError(null)
        }}
        maxLength={COMMENT_MAX}
        rows={4}
        error={error ?? undefined}
      />
      {add.message && (
        <Notice tone="error" role="alert" className="mt-3">
          {add.message}
        </Notice>
      )}
      <Button type="submit" size="sm" loading={add.busy} className="mt-3">
        Pridať komentár
      </Button>
    </form>
  )
}

function EditComment({ promiseId, comment, onCancel, onSaved }: { promiseId: number; comment: CommentAdmin; onCancel: () => void; onSaved: () => void }) {
  const [text, setText] = useState(comment.text)
  const [error, setError] = useState<string | null>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const save = useAdminAction((api, value: string) => api.updateComment(promiseId, comment.id, value))
  useEffect(() => textRef.current?.focus(), [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const value = text.trim()
    const problem = commentError(text)
    if (problem) {
      setError(problem)
      textRef.current?.focus()
      return
    }
    if (value === comment.text) return onCancel()
    if (await save.run(value)) onSaved()
  }

  return (
    <form onSubmit={submit} noValidate>
      <Textarea
        ref={textRef}
        label="Upraviť komentár"
        showCount
        value={text}
        onChange={event => {
          setText(event.target.value)
          if (error) setError(null)
        }}
        maxLength={COMMENT_MAX}
        rows={4}
        error={error ?? undefined}
      />
      {save.message && (
        <Notice tone="error" role="alert" className="mt-3">
          {save.message}
        </Notice>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={save.busy}>
          Zrušiť
        </Button>
        <Button type="submit" size="sm" loading={save.busy}>
          Uložiť komentár
        </Button>
      </div>
    </form>
  )
}
