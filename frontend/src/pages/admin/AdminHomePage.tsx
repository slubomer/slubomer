import { ShieldExclamationIcon, UserCircleIcon } from '@heroicons/react/20/solid'
import { roleLabels } from '../../api/auth'
import { useCurrentUser } from '../../auth/AuthProvider'
import { adminHref } from '../../nav'
import { sectionsFor } from './adminSections'
import { AdminPageTitle } from './components/AdminPageTitle'
import { LinkCard } from './components/LinkCard'

/** `#/admin` – the landing page after login: quick links to the sections this account may open. */
export function AdminHomePage() {
  const user = useCurrentUser()
  const sections = sectionsFor(user).filter(section => section.view !== 'home')

  return (
    <>
      <AdminPageTitle title={`Vitaj, ${user.name}`}>
        Prihlásený účet: <strong className="font-semibold text-ink">{roleLabels[user.role]}</strong>
      </AdminPageTitle>

      {!user.totp_enabled && (
        <LinkCard
          href={adminHref('totp')}
          variant="warning"
          icon={ShieldExclamationIcon}
          title="Zapni si dvojfázové overenie"
          text="Ochráni účet, aj keby niekto zistil tvoje heslo."
          className="mt-6"
        />
      )}

      <h2 className="mt-8 text-lg font-bold">Rýchle odkazy</h2>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {sections.map(section => (
          <li key={section.view}>
            <LinkCard href={adminHref(section.view)} icon={section.icon} iconTone={section.tone} title={section.label} text={section.description} className="h-full" />
          </li>
        ))}
        <li>
          <LinkCard href={adminHref('account')} icon={UserCircleIcon} title="Môj účet" text="Heslo a dvojfázové overenie." className="h-full" />
        </li>
      </ul>
    </>
  )
}
