# Frontend Sľubomeru

Základ verejného rozhrania: React, TypeScript, Vite a Tailwind CSS.
V tejto fáze je dostupná len štartovacia obrazovka; API integrácia a ďalšie obrazovky budú samostatné úlohy.

## Spustenie cez Docker (PowerShell)

V priečinku `frontend/`:

```powershell
docker run --rm -it -p 3000:3000 -v "${PWD}:/app" -w /app node:22 sh -c "npm install && npm run dev"
```

Otvoriť http://localhost:3000. Port 3000 musí byť voľný. Backend nie je pre túto fázu potrebný.

## Kontroly

Po prvom `npm install` (ktorý vytvorí `package-lock.json`) používame `npm ci`.

```powershell
docker run --rm -it -v "${PWD}:/app" -w /app node:22 sh -c "npm ci && npm run lint && npm run test && npm run build"
```

## UI komponenty

Spoločné komponenty sú v `src/components/ui/` (Button, Input, SearchInput, PromiseCard, VerdictBadge,
LoadingState, EmptyState, ErrorState, Logo…) a grafy (MUI X Charts) v `src/components/charts/`.
Verdikty (kľúče, texty, farby, ikony) sú definované len na jednom mieste: `src/constants/verdicts.ts`.
Farby, písma a tiene sú tokeny v `src/index.css` (`@theme`) podľa Figma návrhu.

Dočasný náhľad všetkých komponentov na porovnanie s Figmou: po `npm run dev` otvor
http://localhost:3000/preview.html (nie je súčasťou produkčného buildu).

Ukážkové dáta (`src/mocks/promises.ts`) slúžia len na prezentáciu, kým nie je napojené API.

Testy používajú `node:test`; testy klávesnice bežia v `jsdom` s React Testing Library (`tests/dom.ts`).

## Spustenie bez Dockeru

Node.js 22.12+ (odporúčaný aktuálny Node 22 LTS). V priečinku `frontend/` spusti `npm ci` (pri prvom vytvorení lockfile `npm install`) a `npm run dev`.
