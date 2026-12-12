import type { ReactNode } from 'react'
import { StepNumber } from '../../../components/ui/StepNumber'

/** One numbered step card; render inside an <ol>. */
export function SetupStep({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="rounded-3xl bg-white p-5 ring-1 ring-line lg:p-6">
      <h2 className="flex items-center gap-2.5 text-[17px] font-bold">
        <StepNumber n={n} />
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </li>
  )
}
