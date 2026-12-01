/**
 * Imaginary demo data taken from the Figma prototype (data.ts).
 * Shaped like the backend `PromiseListItem`, so the real API can replace it 1:1.
 * Ukážkové dáta – nie sú to skutočné sľuby.
 */
import type { CategoryTone } from '../constants/categories'
import type { VerdictKey } from '../constants/verdicts'
import type { Category, PromiseListItem, PromiseType, Subject } from '../types/promise'

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=600&q=75`

export const mockSubjects: Subject[] = [
  { slug: 'subjekt-a', name: 'Subjekt A', short_name: null },
  { slug: 'subjekt-b', name: 'Subjekt B', short_name: null },
  { slug: 'subjekt-c', name: 'Subjekt C', short_name: null },
]

type MockCategory = Category & { tone: CategoryTone; photo: string }

export const mockCategories: MockCategory[] = [
  { slug: 'zdravotnictvo', label: 'Zdravotníctvo', tagline: 'Lekári a nemocnice', tone: 'coral', photo: photo('photo-1532938911079-1b06ac7ceec7') },
  { slug: 'skolstvo', label: 'Školstvo', tagline: 'Školy a vzdelávanie', tone: 'sun', photo: photo('photo-1509062522246-3755977927d7') },
  { slug: 'doprava', label: 'Doprava', tagline: 'Cesty, vlaky, MHD', tone: 'sky', photo: photo('photo-1559538834-8b012e20a84f') },
  { slug: 'sprava', label: 'Verejná správa', tagline: 'Úrady a služby', tone: 'lilac', photo: photo('photo-1582707224245-4cb43cb74611') },
]

type Row = [slug: string, title: string, subject: 0 | 1 | 2, category: number, type: PromiseType, verdict: VerdictKey, explanation: string, photoId?: string]

const rows: Row[] = [
  ['skoly', 'Podporíme modernizáciu školských učební', 1, 1, 'konkretny', 'splnene', 'Dôkazy potvrdzujú, že sa to naozaj stalo. Peniaze boli v štátnom rozpočte.'],
  ['zdravie', 'Zvýšime dostupnosť všeobecnej zdravotnej starostlivosti', 0, 0, 'zakon', 'porusene', 'Návrh zákona neprešiel – dvaja poslanci strany hlasovali proti.'],
  ['doprava', 'Pripravíme verejný plán modernizácie dopravnej infraštruktúry', 0, 2, 'konkretny', 'ciastocne', 'Plán sa pripravuje, zatiaľ je hotová len jeho časť.'],
  ['sluzby', 'Zlepšíme kvalitu verejných služieb', 2, 3, 'vagny', 'nesplnene', 'Žiadne merateľné zlepšenie sa nepodarilo preukázať.'],
  ['obchvat', 'Postavíme obchvat mesta do konca volebného obdobia', 1, 2, 'stavba', 'nesplnene', 'Stavba sa zatiaľ nezačala, nie je ani vypísané obstarávanie.', 'photo-1505480883404-46adc470710d'],
  ['ambulancie', 'Otvoríme nové ambulancie v každom okrese', 2, 0, 'konkretny', 'nesplnene', 'Ambulancie sa neotvorili. Rozhodujú o nich kraje.'],
  ['platy-ucitelov', 'Zvýšime platy učiteľov o 10 %', 0, 1, 'zakon', 'splnene', 'Zvýšenie schválila vláda a platí od januára.', 'photo-1776178320221-624f85a0028f'],
  ['vlaky', 'Vlaky v regiónoch budú chodiť každú hodinu', 2, 2, 'konkretny', 'splnene', 'Od decembra chodia vlaky v regiónoch každú hodinu.', 'photo-1778306443907-e5ade536c5b5'],
  ['cyklotrasy', 'Vybudujeme 200 km nových cyklotrás', 0, 2, 'stavba', 'ciastocne', 'Postavili zatiaľ asi 80 km, práce pokračujú.', 'photo-1610913855122-e4e14f4e2b8b'],
  ['skolky', 'Každé dieťa dostane miesto v škôlke', 2, 1, 'konkretny', 'ciastocne', 'Pribudli nové miesta, ale peniaze zatiaľ nestačia.', 'photo-1578349035260-9f3d4042f1f7'],
  ['online-urad', 'Všetko na úrade vybavíš online', 1, 3, 'konkretny', 'ciastocne', 'Online funguje zatiaľ asi tretina služieb.', 'photo-1648737963503-1a26da876aca'],
  ['byrokracia', 'Znížime byrokraciu pre ľudí aj firmy', 0, 3, 'vagny', 'nesplnene', 'Úrady fungujú rovnako ako predtým.', 'photo-1586880244406-556ebe35f282'],
  ['cakacie-lehoty', 'Skrátime čakanie na operácie na polovicu', 1, 0, 'konkretny', 'splnene', 'Čakanie na plánované operácie sa skrátilo na polovicu.', 'photo-1758654859923-339c0f2f925e'],
  ['nemocnica', 'Postavíme novú nemocnicu v krajskom meste', 0, 0, 'stavba', 'ciastocne', 'Projekt je schválený, prvá etapa – výber pozemku – je hotová.', 'photo-1582750433449-648ed127bb54'],
  ['ucebnice', 'Učebnice budú pre žiakov zadarmo', 1, 1, 'zakon', 'splnene', 'Parlament zákon schválil a učebnice sú zadarmo.', 'photo-1503676260728-1c00da094a0b'],
  ['miestne-dane', 'Znížime miestne dane v obciach', 2, 3, 'zakon', 'porusene', 'Poslanec strany hlasoval proti a novela zákona neprešla.', 'photo-1791822048502-5e212c45317a'],
]

export const mockPromises: PromiseListItem[] = rows.map(([slug, title, subject, category, type, value, explanation]) => {
  const { slug: categorySlug, label, tagline } = mockCategories[category]
  return {
    slug,
    title,
    type,
    subject: mockSubjects[subject],
    category: { slug: categorySlug, label, tagline },
    verdict: { value, explanation, published_at: '2026-11-01T00:00:00Z' },
  }
})

/** Photo per promise (the API has no images yet – this is demo-only). */
export function mockPromiseImage(slug: string): string | undefined {
  const index = rows.findIndex(row => row[0] === slug)
  if (index < 0) return undefined
  const [, , , category, , , , photoId] = rows[index]
  return photoId ? photo(photoId) : mockCategories[category].photo
}

export function mockCategoryTone(slug: string | undefined): CategoryTone {
  return mockCategories.find(category => category.slug === slug)?.tone ?? 'neutral'
}
