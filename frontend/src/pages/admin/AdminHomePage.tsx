import { BookOpenIcon, ChatBubbleLeftEllipsisIcon, RectangleStackIcon, ShieldExclamationIcon, UserCircleIcon, UsersIcon } from '@heroicons/react/20/solid'
import { roleLabels, type UserRole } from '../../api/auth'
import { useCurrentUser } from '../../auth/AuthProvider'
import { adminHref } from '../../nav'
import { canAccess } from './adminAccess'
import { AdminPageTitle } from './components/AdminPageTitle'
import { AreaCard, type AreaCardProps } from './components/AreaCard'
import { LinkCard } from './components/LinkCard'

/*
 * What each account type works on (backend/app/api/deps.py, docs/backend.md):
 * the political scientist comments on promises and edits the glossary, the admin can do everything.
 * The screens themselves come in the next issues.
 */
const areas: (AreaCardProps & { roles: readonly UserRole[] })[] = [
  {
    title: 'Komentáre k sľubom',
    text: 'Vysvetlenie výsledku pre verejnosť – zobrazí sa pri sľube.',
    icon: ChatBubbleLeftEllipsisIcon,
    tone: 'bg-lilac-soft text-lilac',
    roles: ['overovatel'],
  },
  { title: 'Slovník pojmov', text: 'Pojmy, ktoré pomáhajú porozumieť sľubom.', icon: BookOpenIcon, tone: 'bg-sun-soft text-sun-ink', roles: ['overovatel', 'redaktor'] },
  { title: 'Sľuby a dôkazy', text: 'Návrhy z volebných programov, ich schválenie a dokumenty.', icon: RectangleStackIcon, tone: 'bg-sky-soft text-sky-ink', roles: ['redaktor'] },
  { title: 'Používatelia', text: 'Účty politológov a administrátorov, nové heslá.', icon: UsersIcon, tone: 'bg-mint text-brand', roles: [] },
]

/** `#/admin` – the landing page after login. */
export function AdminHomePage() {
  const user = useCurrentUser()
  const mine = areas.filter(area => canAccess(user, area.roles))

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

      <h2 className="mt-8 text-lg font-bold">Tvoja práca</h2>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {mine.map(area => (
          <AreaCard key={area.title} title={area.title} text={area.text} icon={area.icon} tone={area.tone} />
        ))}
      </ul>

      <LinkCard href={adminHref('account')} icon={UserCircleIcon} title="Môj účet" text="Heslo a dvojfázové overenie." className="mt-3" />
    </>
  )
}
