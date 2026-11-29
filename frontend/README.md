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

## Spustenie bez Dockeru

Node.js 22.12+ (odporúčaný aktuálny Node 22 LTS). V priečinku `frontend/` spusti `npm ci` (pri prvom vytvorení lockfile `npm install`) a `npm run dev`.
