import { ChatBubbleLeftEllipsisIcon } from '@heroicons/react/20/solid'
import type { CommentOut } from '../../api/types'
import { SectionTitle } from '../../components/ui/SectionTitle'
import { formatDate } from '../../lib/promiseDetail'

/** Political scientists' comments ("dovysvetlené"). Not in Figma; role only, never a name (GDPR). */
export function ExpertComments({ comments, className }: { comments: CommentOut[]; className?: string }) {
  if (comments.length === 0) return null
  return (
    <section className={className}>
      <SectionTitle>Komentár politológa</SectionTitle>
      <ul className="flex flex-col gap-2.5">
        {comments.map((comment, index) => (
          <li key={index} className="rounded-3xl bg-white p-5 ring-1 ring-line">
            <p className="text-[15px] leading-relaxed text-ink">{comment.text}</p>
            <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
              <ChatBubbleLeftEllipsisIcon aria-hidden="true" className="size-4" />
              {comment.author_role} · {formatDate(comment.updated_at ?? comment.created_at)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
