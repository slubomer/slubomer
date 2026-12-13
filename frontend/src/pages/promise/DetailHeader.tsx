import { useState } from 'react'
import { ChevronLeftIcon } from '@heroicons/react/20/solid'
import type { PromiseDetail } from '../../api/types'
import { categoryImageUrl } from '../../lib/categoryImage'

/**
 * Figma Detail: header with back button, category and party tags and the promise title.
 * Phones show the category photo behind a teal gradient; desktop is the plain brand band (as in Figma).
 */
export function DetailHeader({ promise, backHref }: { promise: PromiseDetail; backHref: string }) {
  const photo = categoryImageUrl(promise.category?.slug)
  const [photoFailed, setPhotoFailed] = useState(false)
  return (
    <header className="relative overflow-hidden bg-brand">
      {photo && !photoFailed && (
        <img src={photo} alt="" decoding="async" onError={() => setPhotoFailed(true)} className="absolute inset-0 size-full object-cover lg:hidden" />
      )}
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-black/30 via-black/20 to-brand-deep/95 lg:from-brand/40 lg:via-brand/80 lg:to-brand-deep" />
      <div className="desktop-container relative px-5 pt-4 pb-14 lg:px-0 lg:pt-8 lg:pb-12">
        <a
          href={backHref}
          className="inline-flex h-10 items-center gap-1 rounded-full bg-white/90 pl-2 pr-4 text-sm font-semibold text-ink shadow-sm ring-1 ring-transparent backdrop-blur transition hover:bg-white hover:ring-2 hover:ring-white/60"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-5" />
          Späť na sľuby
        </a>
        <div className="mt-24 flex flex-wrap items-center gap-2 lg:mt-10">
          {promise.category && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ink">{promise.category.label}</span>}
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">{promise.subject.name}</span>
        </div>
        <h1 id="promise-title" className="mt-3 text-[25px] font-bold leading-[1.18] text-white lg:max-w-[1000px] lg:text-[34px]">
          {promise.title}
        </h1>
      </div>
    </header>
  )
}
