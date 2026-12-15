import { ArrowLeftIcon } from '@heroicons/react/20/solid'

/** "Späť na …" link at the top of a sub-page of Správa systému. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline">
      <ArrowLeftIcon aria-hidden="true" className="size-5" />
      {children}
    </a>
  )
}
