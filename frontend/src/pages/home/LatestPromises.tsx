import { ArrowRightIcon } from '@heroicons/react/20/solid'
import { promiseVerdictKey } from '../../api/verdicts'
import type { PromiseListItem } from '../../api/types'
import { ButtonLink } from '../../components/ui/Button'
import { PromiseCard } from '../../components/ui/PromiseCard'
import { promiseHref, promisesHref } from '../../nav'

/** Figma Home: "Čerstvo overené" – the latest promises as cards. */
export function LatestPromises({ promises }: { promises: PromiseListItem[] }) {
  return (
    <>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-3 lg:gap-4">
        {promises.map(promise => (
          <PromiseCard
            key={promise.slug}
            href={promiseHref(promise.slug)}
            title={promise.title}
            subject={promise.subject.short_name ?? promise.subject.name}
            verdict={promiseVerdictKey(promise)}
            category={promise.category && { label: promise.category.label }}
          />
        ))}
      </div>
      <ButtonLink href={promisesHref()} variant="secondary" size="sm" fullWidth rightIcon={<ArrowRightIcon />} className="mt-4 h-12">
        Pozrieť všetky sľuby
      </ButtonLink>
    </>
  )
}
