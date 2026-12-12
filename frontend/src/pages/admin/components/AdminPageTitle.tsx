import type { ReactNode } from 'react'

/** Page heading of the logged-in admin area: h1 and an optional line under it. */
export function AdminPageTitle({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <>
      <h1 className="text-[28px] font-bold leading-tight lg:text-[34px]">{title}</h1>
      {children && <p className="mt-1.5 text-[15px] text-muted">{children}</p>}
    </>
  )
}
