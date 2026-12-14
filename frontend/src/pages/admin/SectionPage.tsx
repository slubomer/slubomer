import { WrenchScrewdriverIcon } from '@heroicons/react/20/solid'
import { StatePanel } from '../../components/ui/StatePanel'
import { sectionByView, type AdminSection } from './adminSections'
import { AdminPageTitle } from './components/AdminPageTitle'

/**
 * A section whose screen comes in a later issue (Sľuby, Dokumenty, Slovník, Auditná stopa):
 * the route, its access rule and the navigation already work, the content says what is coming.
 */
export function SectionPage({ view }: { view: AdminSection['view'] }) {
  const section = sectionByView[view]
  return (
    <>
      <AdminPageTitle title={section.label}>{section.description}</AdminPageTitle>
      <StatePanel
        icon={<WrenchScrewdriverIcon />}
        iconTone="bg-sun-soft text-sun-ink"
        title="Pripravujeme"
        message="Táto časť redakcie sa ešte buduje. Údaje už sú v systéme, obrazovka na prácu s nimi príde v ďalšej verzii."
        className="mt-8"
      />
    </>
  )
}
