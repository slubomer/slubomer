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

Ukážkové dáta (`src/mocks/promises.ts`) používa len náhľad komponentov. Stránky zobrazujú iba dáta z API.

Testy používajú `node:test`; testy klávesnice bežia v `jsdom` s React Testing Library (`tests/dom.ts`).

## Komunikácia s backendom

API klient je v `src/api/` – všetky volania idú cez jeden klient (`client.ts`), ktorý rieši adresu, timeout,
zrušenie požiadavky a chyby. Funkcie pre verejné endpointy `/api/v1` sú v `endpoints.ts`, dátové modely
podľa backendových schém v `types.ts` a mapovanie stavov verdiktov na `src/constants/verdicts.ts` vo `verdicts.ts`.

```ts
import { api, isAbortError } from './api'

const page = await api.listPromises({ q: 'dane', verdict: 'splnene', page: 1 })
```

Každá chyba je `ApiError` so slovenskou správou (`error.message`) – dá sa rovno zobraziť v `ErrorState`
(`error.isRetryable` → tlačidlo „Skúsiť znova“, `error.isNotFound` → 404).

Nastavenie: skopíruj `.env.example` do `.env`.

- `VITE_API_URL` – adresa backendu bez `/api/v1` (produkcia). Prázdne = rovnaká doména.
- `VITE_API_PROXY_TARGET` – len pre `npm run dev`: Vite presmeruje `/api` a `/health` na backend
  (predvolene `http://localhost:8000`), takže lokálne netreba nastavovať CORS.
  Ak frontend beží v Dockeri, nastav `http://host.docker.internal:8000`.

Overenie proti bežiacemu backendu (inak sa tieto testy preskočia):

```powershell
$env:API_LIVE_URL='http://localhost:8000'; npm test
```

### Ukážkové dáta z backendu (len lokálne)

Kým nie sú zverejnené skutočné sľuby, úvodná stránka nemá čo zobraziť (grafy a štatistiky sa skryjú).
Na lokálnu ukážku nahraj do backendu ukážkové dáta z prototypu (vymyslené Subjekt A/B/C, 16 sľubov):

```powershell
docker exec slubomer-backend-1 python -m app.seed
```

Príkaz sa dá spustiť opakovane (existujúce dáta preskočí). **Nikdy ho nespúšťaj na zdieľanom ani
produkčnom serveri** – sľuby a verdikty zverejní a verdikty označí ako overené politológom.
Odstránia sa len zmazaním lokálnej databázy (`docker compose down -v`, zmaže aj ostatné dáta).

## Spustenie bez Dockeru

Node.js 22.12+ (odporúčaný aktuálny Node 22 LTS). V priečinku `frontend/` spusti `npm ci` (pri prvom vytvorení lockfile `npm install`) a `npm run dev`.
