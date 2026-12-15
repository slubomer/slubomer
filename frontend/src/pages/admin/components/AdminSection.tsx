import { useId, type ReactNode } from 'react'
import { SectionTitle } from '../../../components/ui/SectionTitle'

type AdminSectionProps = {
  title: string
  /** One muted line under the heading. */
  description?: ReactNode
  /** Right of the heading, e.g. "Pridať používateľa" (Figma). */
  action?: ReactNode
  className?: string
  children: ReactNode
}

/** A part of an admin page (Figma: "Používatelia a oprávnenia"): h2, a line about it, content. */
export function AdminSection({ title, description, action, className, children }: AdminSectionProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={className}>
      <SectionTitle id={headingId} action={action}>
        {title}
      </SectionTitle>
      {description && <p className="text-[15px] text-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}
