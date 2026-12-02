import { useState } from 'react'
import { ChevronRightIcon } from '@heroicons/react/20/solid'
import { categoryTones, type CategoryTone } from '../../constants/categories'
import type { VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'
import { VerdictBadge } from './VerdictBadge'

export type PromiseCardProps = {
  title: string
  /** Political subject (party / politician) who made the promise. */
  subject: string
  /** Missing while the promise is not rated yet. */
  verdict?: VerdictKey | null
  category?: { label: string; tone?: CategoryTone } | null
  imageUrl?: string
  /** Makes the whole card a link to the promise detail. */
  href?: string
  headingLevel?: 'h2' | 'h3' | 'h4'
  className?: string
}

// Figma: PromiseCard – photo with category tag, verdict, title, subject.
export function PromiseCard({
  title,
  subject,
  verdict,
  category,
  imageUrl,
  href,
  headingLevel: Heading = 'h3',
  className,
}: PromiseCardProps) {
  // A missing photo (e.g. no file for a category) falls back to the plain placeholder.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = imageUrl && failedUrl !== imageUrl
  return (
    <article
      className={cx(
        'group relative flex w-full items-stretch gap-3.5 rounded-3xl bg-white p-3 text-left ring-1 ring-line transition lg:min-h-[176px] lg:rounded-2xl lg:p-4',
        href && 'hover:ring-brand/40 active:scale-[0.99] has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-3 has-[a:focus-visible]:outline-brand',
        className,
      )}
    >
      <div className="relative h-[104px] w-[88px] shrink-0 overflow-hidden rounded-2xl bg-sage lg:h-auto lg:w-[150px]">
        {showImage && (
          <img
            src={imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedUrl(imageUrl)}
            className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        {category && (
          <span
            className={cx(
              'absolute bottom-1.5 left-1.5 max-w-[calc(100%-12px)] truncate rounded-full px-2 py-0.5 text-[10px] font-semibold',
              categoryTones[category.tone ?? 'neutral'],
            )}
          >
            {category.label}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          {verdict && <VerdictBadge verdict={verdict} size="sm" />}
          <Heading className="mt-2 line-clamp-2 text-base font-bold leading-snug text-ink">
            {href ? (
              // The ::after overlay makes the whole card clickable with one link.
              <a href={href} className="after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none">
                {title}
              </a>
            ) : (
              title
            )}
          </Heading>
        </div>
        <p className="mt-2 flex items-center justify-between gap-2 text-[13px] text-muted">
          <span className="truncate">{subject}</span>
          {href && <ChevronRightIcon className="size-5 shrink-0 text-brand/70" />}
        </p>
      </div>
    </article>
  )
}
