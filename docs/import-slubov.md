
# Import politických sľubov (F-12)

## Účel

Funkcionalita umožňuje hromadný import politických sľubov,
verdiktov a dôkazov zo súboru JSON prostredníctvom
administrátorského rozhrania Sľubomeru.

Import využíva existujúce backendové API:

POST /api/v1/admin/promises/import

Súvisiaca úloha: #52.

## Oprávnenia

Import môžu vykonávať:

- redaktor (redaktor),
- administrátor (admin) so zapnutou dvojfaktorovou autentifikáciou.

Politológ (overovatel) nemá oprávnenie na import.
Neprihlásený používateľ nemá prístup k importnej stránke.

Oprávnenia sa kontrolujú na frontende aj backende.

## Používateľský postup

1. Prihlás sa do administrátorského rozhrania.
2. Otvor sekciu Sľuby.
3. Klikni na Importovať sľuby.
4. Vyber súbor s príponou .json.
5. Skontroluj názov, veľkosť a počet sľubov v súbore.
6. Po úspešnej základnej validácii klikni na Importovať sľuby.
7. Potvrď import v potvrdzovacom dialógu.
8. Po dokončení skontroluj výsledky importu.
9. Prejdi na zoznam sľubov alebo importuj ďalší súbor.

Priama adresa importnej stránky:

`#/admin/sluby/import`

Počas importu nie je možné meniť vybraný súbor ani
opakovane odosielať požiadavku.

## Formát importného súboru

Súbor musí obsahovať platný JSON objekt s neprázdnym
poľom `sluby`. Pole `meta` je voliteľné.

Odporúčané kódovanie súboru je UTF-8.
Podporované sú aj súbory s UTF-8 BOM.

### Minimálny príklad

```json
{
  "sluby": [
    {
      "strana": "Testovaci subjekt",
      "nazov": "Testovaci slub",
      "telo": "Ilustracny text politickeho slubu."
    }
  ]
}
```

### Rozšírený príklad

Nasledujúci príklad obsahuje výlučne ilustračné údaje.
Je určený na použitie v lokálnom testovacom prostredí.

```json
{
  "meta": {
    "schema_verzia": "2.0",
    "generovane_ai": true,
    "aktualizovane": "2026-12-14"
  },
  "sluby": [
    {
      "strana": "Testovaci subjekt",
      "nazov": "Testovaci slub",
      "telo": "Ilustracny text politickeho slubu.",
      "citacia": "Ilustracna citacia z programu.",
      "strana_programu": 7,
      "zdroj": "Testovaci program",
      "program_url": "https://example.invalid/program.pdf",
      "tema": "Doprava",
      "typ": "konkretny",
      "stav": "nesplnene",
      "zdovodnenie": "Ilustracne zdovodnenie verdiktu.",
      "confidence": 0.5,
      "vyhodnotenie": [
        {
          "typ": "zakon",
          "zdroj": "https://example.invalid/dokaz",
          "datum": "2026-01-01"
        }
      ]
    }
  ]
}
```

### Polia sľubu

| Pole | Povinné | Význam |
| --- | --- | --- |
| strana | Áno | Názov politického subjektu, najviac 200 znakov |
| nazov | Áno | Názov sľubu, najviac 300 znakov |
| telo | Áno | Text sľubu |
| citacia | Nie | Doslovná citácia z programu |
| strana_programu | Nie | Celé číslo, minimálne 1 |
| zdroj | Nie | Názov zdrojového programu, najviac 300 znakov |
| program_url | Nie | URL adresa programu |
| tema | Nie | Kategória sľubu, najviac 100 znakov |
| typ | Nie | Typ sľubu |
| stav | Nie | Hodnota verdiktu |
| zdovodnenie | Podmienečne | Povinné pri uvedení hodnoty stav |
| confidence | Nie | Číslo od 0 do 1 |
| vyhodnotenie | Nie | Pole dôkazov |

Povolené hodnoty poľa `typ`:

- konkretny
- zakon
- stavba
- vagny

Povolené hodnoty poľa `stav`:

- splnene
- ciastocne
- porusene
- nesplnene
- nedostatok_informacii

Hodnota `nedostatok_informacii` je určená pre interné
spracovanie a nezverejňuje sa ako verejný verdikt.

### Dôkazy

Pole `vyhodnotenie` môže obsahovať dôkazy typu:

- hlasovanie,
- uznesenie_vlady,
- zmluva,
- tender (verejné obstarávanie),
- zakon,
- web (len dočasne, v nových dátach sa už nepoužíva).

Každý dôkaz musí obsahovať `typ` a `zdroj`.
Pole `datum` je voliteľné a používa formát RRRR-MM-DD.

Dôkaz typu `hlasovanie` musí obsahovať aj objekt
`hlasovanie`.

```json
{
  "typ": "hlasovanie",
  "zdroj": "https://example.invalid/hlasovanie",
  "datum": "2026-01-01",
  "hlasovanie": {
    "faza": "finalne",
    "vysledok": "Navrh presiel",
    "strana_za": 20,
    "clenov_strany": 21,
    "celkom_za": 80,
    "pritomnych": 140
  }
}
```

Počty hlasujúcich musia byť nezáporné celé čísla.
Ostatné typy dôkazov nesmú obsahovať vyplnený objekt
`hlasovanie`.

### Metadáta

| Pole | Význam |
| --- | --- |
| schema_verzia | Verzia importného formátu |
| generovane_ai | Označenie údajov vytvorených pomocou AI |
| aktualizovane | Dátum aktualizácie údajov |

Ak `generovane_ai` nie je uvedené, predvolená hodnota
na backende je false.

Autoritatívna definícia formátu je v súbore
[backend/app/schemas/promise_import.py](../backend/app/schemas/promise_import.py).

## Validácia

Frontend vykonáva základnú kontrolu:

- prípony súboru,
- čitateľnosti súboru,
- syntaxe JSON,
- koreňového objektu,
- štruktúry metadát,
- existencie neprázdneho poľa sluby,
- povinných textových polí,
- maximálnej dĺžky názvu subjektu a sľubu.

Úspešná frontendová kontrola neznamená, že celý súbor
spĺňa všetky požiadavky backendu.

Podrobnú validáciu vykonáva backend pri importe.

Pri chybe HTTP 422 frontend zobrazí dostupné informácie
o čísle sľubu, neplatnom poli a dôvode odmietnutia.

Napríklad:

- Sľub č. 2 – strana_programu:
  Hodnota musí byť aspoň 1.
- Sľub č. 4 – confidence:
  Hodnota môže byť najviac 1.

Pri neznámych typoch validačných chýb zostáva zachovaná
pôvodná správa backendu.

Neplatný súbor odmietnutý pri validácii sa neimportuje.

## Výsledky importu

Backend vracia nasledujúce štatistiky:

| Parameter API | Význam |
| --- | --- |
| created | Počet vytvorených sľubov |
| updated | Počet aktualizovaných záznamov sľubov |
| skipped | Počet preskočených záznamov |
| verdicts | Počet pridaných verzií verdiktov |
| evidence | Počet pridaných dôkazov |

Frontend zobrazuje všetkých päť hodnôt vrátane núl.

Po úspešnom importe používateľ môže:

- importovať ďalší súbor,
- prejsť na zoznam sľubov.

## Aktualizácie a duplicity

Backend identifikuje existujúci sľub podľa politického
subjektu a normalizovaného textu sľubu.

Pri opakovanom importe môže doplniť chýbajúce údaje,
nové dôkazy alebo nové verzie verdiktov.

Už vyplnené polia existujúceho sľubu import neprepisuje.
Opakovaný import rovnakých údajov nevytvára duplicity.

Import môže automaticky schváliť sľub s dostatočne
vyplneným zdrojom a publikovať verdikt, ak sú splnené
podmienky backendu.

Pred importom je preto potrebné skontrolovať obsah
súboru. Import nie je iba nezáväzný náhľad údajov.

## Spracovanie chýb

- HTTP 401: používateľ sa musí opätovne prihlásiť.
- HTTP 403: používateľ nemá potrebné oprávnenie.
- HTTP 422: backend odmietol neplatné údaje.
- Timeout, sieťová chyba alebo chyba servera:
  výsledok importu nemusí byť známy.

Časový limit API požiadavky je nastavený na 120 sekúnd.

Pri nepotvrdenom výsledku je potrebné najskôr
skontrolovať zoznam sľubov a až potom zvážiť
opakovanie importu.

Frontend neodosiela neúspešný import automaticky znova.

## Technická implementácia

| Súbor | Zodpovednosť |
| --- | --- |
| frontend/src/api/admin.ts | API klient a dátové typy importu |
| frontend/src/pages/admin/promises/promiseImport.ts | Validácia JSON a spracovanie chýb |
| frontend/src/pages/admin/promises/PromiseImportPage.tsx | Importný formulár |
| frontend/src/pages/admin/promises/PromiseImportResults.tsx | Výsledky importu |
| frontend/src/pages/admin/promises/promiseRoutes.ts | Smerovanie |
| frontend/src/pages/admin/promises/PromiseListPage.tsx | Vstup na importnú stránku |
| frontend/src/pages/admin/useAdminAction.ts | Spracovanie API akcií |

## Automatizované testovanie

Testovacie súbory:

- frontend/tests/admin-import.test.tsx
- frontend/tests/admin-promises.test.tsx
- frontend/tests/admin-import-live.test.tsx

Štandardná kontrola v priečinku frontend:

```powershell
docker run --rm -it -v "${PWD}:/app" -w /app node:22 sh -c "npm run lint && npm test && npm run build"
```

Testy pokrývajú validáciu, výber súboru, oprávnenia,
potvrdenie importu, ochranu pred opakovaným odoslaním,
výsledky a spracovanie chybových odpovedí.

## Integračné testovanie

Súbor `admin-import-live.test.tsx` umožňuje testovanie
komunikácie so skutočným backendom.

POZOR: Test zapisuje do databázy. Spúšťa sa výhradne
proti samostatnému lokálnemu testovaciemu prostrediu.

Z koreňového priečinka projektu:

```powershell
docker compose stop
docker compose -p slubomer-import52 up -d
```

V testovacom prostredí musí existovať testovací účet
redaktora bez zapnutej dvojfaktorovej autentifikácie.

Pred spustením over, že port 8000 patrí testovaciemu
backendu a ten používa samostatnú databázu.

V priečinku frontend nastav:

```powershell
$env:IMPORT_LIVE_URL = "http://host.docker.internal:8000"
$env:IMPORT_LIVE_ALLOW_WRITE = "1"
$env:IMPORT_LIVE_EMAIL = "redaktor-test@slubomer.sk"
$env:IMPORT_LIVE_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "Heslo testovacieho redaktora" -AsSecureString)).Password
```

Spustenie testu:

```powershell
docker run --rm -it -e IMPORT_LIVE_URL -e IMPORT_LIVE_ALLOW_WRITE -e IMPORT_LIVE_EMAIL -e IMPORT_LIVE_PASSWORD -v "${PWD}:/app" -w /app node:22 sh -c "npx tsx --test tests/admin-import-live.test.tsx"
```

Po skončení odstráň dočasné premenné:

```powershell
Remove-Item Env:IMPORT_LIVE_URL
Remove-Item Env:IMPORT_LIVE_ALLOW_WRITE
Remove-Item Env:IMPORT_LIVE_EMAIL
Remove-Item Env:IMPORT_LIVE_PASSWORD
```

Obnovenie pôvodného prostredia z koreňového priečinka:

```powershell
docker compose -p slubomer-import52 down
docker compose up -d
```

Integračný test overuje:

- odmietnutie neprihláseného používateľa,
- autentifikáciu redaktora,
- vytvorenie sľubu,
- aktualizáciu existujúceho sľubu,
- pridanie verdiktu a dôkazu,
- opakovaný import bez duplicít,
- odmietnutie neplatného súboru bez čiastočného zápisu.

Testovacie záznamy zostávajú v testovacej databáze.

Bez explicitného povolenia zápisu sa integračný test
automaticky preskočí.

## Známe obmedzenia

- Backend neposkytuje percentuálny priebeh importu.
  Frontend zobrazuje indikátor prebiehajúcej operácie.
- Odpoveď backendu obsahuje agregované štatistiky,
  nie identifikátory importovaných sľubov.
  Tlačidlo Zobraziť sľuby preto otvára kompletný
  redakčný zoznam bez filtrov.
- Výsledky importu sa uchovávajú iba počas práce
  s importnou stránkou.
- Pri prerušení komunikácie nemusí byť možné
  jednoznačne určiť výsledok importu bez následnej
  kontroly údajov.

## Súvisiace zdroje

- [Backendová schéma importu](../backend/app/schemas/promise_import.py)
- [Backendová služba importu](../backend/app/services/promise_import_service.py)
- [Pravidlá prispievania](../CONTRIBUTING.md)
- [Metodika hodnotenia](metodika-hodnotenia.md)
- [Issue #52](https://github.com/slubomer/slubomer/issues/52)
