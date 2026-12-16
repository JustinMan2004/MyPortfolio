# Jan Zandbergen | Sales Assistant (ontwikkelversie, sprint 7)

## Doel
Eén webapp voor de accountmanager van Jan Zandbergen. Hij brengt twee bestaande AI-oplossingen samen:
1. **AI-leadbeoordelaar** (Make.com + Claude). Claude classificeert alleen; de score en het label komen uit vaste regels (`shared/scoring.ts`, versie `S6-v2`).
2. **Gespreksvoorbereider** met een licht CRM (notities, contactmomenten, vervolgacties).

De historische overeenstemming uit sprint 6 is 16/20 = 80%. Het doel voor sprint 7 is ≥85%. Er is nog geen nieuwe meting gedaan.

## Technologieën
Node 22, Express 4, React 19, Vite 6, TypeScript, Tailwind 4, Vitest, xlsx (Excel lezen in de browser), Playwright (rooktest).

## Structuur
```
sales-assistant/
  shared/   domeinlogica (scoring, privacyfilter, importvalidatie, types, demodata)
  server/   Express-API, auth, versleutelde opslag, Make- en Claude-adapters
  src/      React-frontend (pagina's, componenten)
  tests/    Vitest-tests
  scripts/  demobestanden en rooktest met schermafbeeldingen
../docs/    documentatie 01–16 en schermafbeeldingen
../demo/    voorbeeldleads.xlsx en .csv (fictief)
```

## Lokaal starten
```bash
cd sales-assistant
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:3100 en klik op *Doorgaan als ontwikkelgebruiker*. Standaard draait alles in simulatie: er gaat niets naar Make of Claude.

Productieversie lokaal proberen:
```bash
npm run build && npm start
```
`npm start` weigert te starten zonder `SESSION_SECRET`, `DATA_ENCRYPTION_KEY` en `AUTH_MODE=supabase`.

## Configuratie
Alle instellingen staan in `.env`; zie `.env.example` voor een korte uitleg per variabele. Zet nooit echte sleutels in git. De belangrijkste:

| Variabele | Betekenis |
|---|---|
| `AUTH_MODE` | `development` (alleen lokaal) of `supabase` |
| `SESSION_SECRET`, `DATA_ENCRYPTION_KEY` | Lange willekeurige waarden; verplicht in productie |
| `ASSESSMENT_MODE` | `simulatie` of `make` |
| `PREPARATION_MODE` | `simulatie` of `claude` |
| `RETENTION_DAYS` | Bewaartermijn voor voorbereidingen en AI-invoer |
| `CATALOG_FILE` | Pad naar de lokale productcatalogus. Staat niet in git; zie `server/config/catalogus.example.json` |

## Database
Er is geen databaseserver. De gegevens staan in één JSON-bestand in `DATA_DIR` (standaard `data/`, staat niet in git). Het bestand is versleuteld met AES-256-GCM als `DATA_ENCRYPTION_KEY` is gezet. Elke gebruiker ziet alleen zijn eigen gegevens. Raak je de sleutel kwijt, dan is het bestand niet meer te lezen.

## Make-koppeling
Zie `../docs/04-make-koppeling.md`. Kort gezegd: zet `ASSESSMENT_MODE=make`, `MAKE_WEBHOOK_URL` (https), `MAKE_WEBHOOK_SECRET` en `MAKE_CALLBACK_SECRET`. Het bestaande scenario uit sprint 6 is **niet gewijzigd**; maak een kopie.

## AI koppelen
Zet `PREPARATION_MODE=claude` en `ANTHROPIC_API_KEY` op de server. `ANTHROPIC_MODEL` is optioneel. De sleutel komt nooit in de browser.

## Demodata laden
Klik in de app op *Fictieve demodata laden* (dashboard of Instellingen), of importeer `../demo/voorbeeldleads.xlsx`. De demobestanden opnieuw maken: `npm run demo:files`.

## Tests
```bash
npm test
```
Draait 64 tests.
```bash
npm run typecheck
```
Draait de typecontrole.
```bash
npm run screenshots
```
Draait de rooktest en maakt schermafbeeldingen. Daarvoor moet de app al draaien (`npm run dev`).

## Onderdelen die externe configuratie nodig hebben
- Make-scenario (kopie) met webhook en Claude-module.
- Anthropic API-sleutel (betaald gebruik).
- Supabase-project voor inloggen.
- Hosting met HTTPS en een persistente schijf.
- Productcatalogus (lokaal bestand).

Voor elk van deze punten zijn eerst toestemming en de verwerkersovereenkomsten nodig; zie `../docs/15-opleverchecklist.md`.

## Bekende beperkingen
- De live Make- en Claude-koppelingen zijn niet getest: alleen in simulatie en tegen een lokale nep-Make.
- De praktijktest met de accountmanager is nog niet uitgevoerd.
- De officiële huisstijl van Jan Zandbergen is niet gebruikt.
- `xlsx` 0.18.5 heeft bekende kwetsbaarheden. Het parsen gebeurt daarom alleen in de browser, met een groottelimiet.
- Opslag in een bestand is geschikt voor één server en enkele gebruikers, niet voor grootschalig gebruik.
- Er wordt niet gesteld dat de app volledig AVG-conform is; zie `../docs/05-avg-en-privacy.md`.
