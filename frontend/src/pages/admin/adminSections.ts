import { BookOpenIcon, CheckBadgeIcon, CircleStackIcon, ClockIcon, Cog6ToothIcon, DocumentTextIcon, Squares2X2Icon, TagIcon } from '@heroicons/react/20/solid'
import type { AuthUser } from '../../api/auth'
import type { HeroIcon } from '../../constants/verdicts'
import type { AdminView } from '../../nav'
import { adminViewRoles, canAccess } from './adminAccess'

export type AdminSection = {
  view: Exclude<AdminView, 'login' | 'account' | 'totp'>
  label: string
  /** One line for the quick links on the overview page. */
  description: string
  icon: HeroIcon
  /** Icon tile colours of the quick link. */
  tone: string
}

/*
 * The main navigation of the admin area, in order (Figma: 03 REDAKCIA, 04 POLITOLÓG, 05 ADMIN).
 * Who sees what comes from `adminViewRoles` – the same groups the backend uses:
 * - redaktor and overovatel (political scientist): promises, verdicts, documents, categories, glossary, audit log
 *   (only the political scientist verifies verdicts, the others see the list read-only;
 *   categories: only the editor changes them; the glossary: the whole team)
 * - admin: everything, plus Správa systému (user accounts)
 * Sections the backend has no API for yet (Námietky, AI runs) are left out.
 */
export const adminSections: readonly AdminSection[] = [
  { view: 'home', label: 'Prehľad', description: 'Začiatok práce v redakcii.', icon: Squares2X2Icon, tone: 'bg-mint text-brand' },
  {
    view: 'promises',
    label: 'Sľuby',
    description: 'Návrhy z volebných programov, ich schválenie, dôkazy a komentáre politológov.',
    icon: DocumentTextIcon,
    tone: 'bg-sky-soft text-sky-ink',
  },
  {
    view: 'verdicts',
    label: 'Na overenie',
    description: 'Verdikty od AI, ktoré politológ potvrdí alebo opraví.',
    icon: CheckBadgeIcon,
    tone: 'bg-mint text-brand',
  },
  { view: 'documents', label: 'Dokumenty', description: 'Volebné programy a ďalšie zdroje, z ktorých citujeme.', icon: CircleStackIcon, tone: 'bg-leaf-soft text-leaf-ink' },
  { view: 'categories', label: 'Kategórie', description: 'Témy, do ktorých sa triedia sľuby.', icon: TagIcon, tone: 'bg-sky-soft text-sky-ink' },
  { view: 'glossary', label: 'Slovník pojmov', description: 'Pojmy, ktoré pomáhajú porozumieť sľubom.', icon: BookOpenIcon, tone: 'bg-sun-soft text-sun-ink' },
  { view: 'audit', label: 'Auditná stopa', description: 'Kto a kedy menil sľuby, dôkazy a verdikty.', icon: ClockIcon, tone: 'bg-lilac-soft text-lilac' },
  { view: 'system', label: 'Správa systému', description: 'Účty redaktorov, politológov a administrátorov.', icon: Cog6ToothIcon, tone: 'bg-paper text-muted ring-1 ring-line' },
]

/** Each section by its view, for lookups without searching the list. */
export const sectionByView = Object.fromEntries(adminSections.map(section => [section.view, section])) as Record<AdminSection['view'], AdminSection>

/** The sections this user may open, in navigation order. */
export function sectionsFor(user: AuthUser): AdminSection[] {
  return adminSections.filter(section => canAccess(user, adminViewRoles[section.view]))
}
