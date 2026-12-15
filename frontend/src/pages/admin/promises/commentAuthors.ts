import type { CommentAdmin } from '../../../api/admin'
import type { AuthUser } from '../../../api/auth'
import { useAdminResource } from '../useAdminResource'

/** Public role label of a comment (comment_service.PUBLIC_ROLE) → the account type in the team. */
const roleLabels: Record<string, string> = { politológ: 'Politológ', redakcia: 'Administrátor' }

export function commentRoleLabel(comment: Pick<CommentAdmin, 'author_role'>): string {
  return roleLabels[comment.author_role] ?? comment.author_role.charAt(0).toUpperCase() + comment.author_role.slice(1)
}

/**
 * Is the promise "dovysvetlený"? Yes once a political scientist has commented on it; an admin's
 * comment (role "redakcia") does not count. The same rule as `_EXPLAINED` in promise_service.py,
 * which the public web shows; the admin API sends only the comments, so it is worked out here.
 */
export function isExplained(comments: readonly Pick<CommentAdmin, 'author_role'>[]): boolean {
  return comments.some(comment => comment.author_role === 'politológ')
}

/** "Jana Kováčová" → "JK", for the round avatar next to a comment. */
export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase())
  return (letters.length > 1 ? letters[0] + letters[letters.length - 1] : (letters[0] ?? '?')).slice(0, 2)
}

/**
 * Names of the comment authors, by account id. A comment carries only the author's id and public
 * role, but every comment is in the audit log with its author's name, so one small request per
 * author (`latestChangeBy`) finds it. The logged-in user's own name is known without asking.
 * A name that cannot be found is simply missing – the comment then shows the role only.
 */
export function useCommentAuthors(comments: readonly CommentAdmin[], me: AuthUser): Map<number, string> {
  const ids = [...new Set(comments.map(comment => comment.author_id).filter((id): id is number => id !== null && id !== me.id))].sort((a, b) => a - b)
  const names = useAdminResource(
    async (api, signal) => {
      const found = await Promise.all(
        ids.map(id =>
          api.latestChangeBy(id, { signal }).then(
            page => [id, page.items[0]?.actor?.name] as const,
            () => [id, undefined] as const,
          ),
        ),
      )
      return new Map(found.filter((entry): entry is readonly [number, string] => Boolean(entry[1])))
    },
    [ids.join(',')],
    { keepPreviousData: true },
  )
  const map = new Map(names.data ?? [])
  map.set(me.id, me.name)
  return map
}
