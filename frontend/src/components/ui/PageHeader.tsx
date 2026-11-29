import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

/** Figma: PageHeader – plain on mobile, brand band on desktop. */
export function PageHeader({ title, subtitle, children, className }: { title: string; subtitle?: string; children?: ReactNode; className?: string }) {
  return (
    <header className={cx('px-5 pt-2 pb-4 lg:bg-brand lg:px-0 lg:py-10 lg:text-white', className)}>
      <div className="desktop-container">
        <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.01em] lg:text-[38px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-muted lg:mt-3 lg:text-[19px] lg:text-white/85">{subtitle}</p>}
        {children}
      </div>
    </header>
  )
}
