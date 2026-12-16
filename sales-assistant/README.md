# Jan Zandbergen | Sales Assistant (ontwikkelversie, sprint 7)

## Doel
Eén webapp voor de accountmanager van Jan Zandbergen. Hij brengt twee bestaande AI-oplossingen samen:
1. **AI-leadbeoordelaar** (Make.com + Claude). Claude classificeert alleen; de score en het label komen uit vaste regels (`shared/scoring.ts`, versie `S6-v2`).
2. **Gespreksvoorbereider** met een licht CRM (notities, contactmomenten, vervolgacties).

**Praktijkcase.** Dit is een schoolproject van een student zonder toegang tot Jan Zandbergen; het is geen goedgekeurd product van Jan Zandbergen. De app werkt zelfstandig met echte, openbare bedrijfsinformatie, de echte AI-classificatie in Make en het oorspronkelijke scoringsmodel (`../docs/oorspronkelijk-scoringsmodel.md`). Er zitten **geen vooraf ingevulde bedrijven, geen willekeurige scores en geen gesimuleerde AI-antwoorden** in de app.

De historische overeenstemming uit sprint 6 is 16/20 = 80% (nulmeting, geen nieuw resultaat). Het doel voor sprint 7 is ≥85%. Er is nog geen nieuwe meting gedaan.

## Technologieën
Node 22, Express 4, React 19, Vite 6, TypeScript, Tailwind 4, Vitest, xlsx (Excel lezen in de browser), Playwright (rooktest).

## Structuur
```
sales-assistant/
  shared/   domeinlogica (scoring, privacyfilter, importvalidatie, types)
  server/   Express-API, auth, versleutelde opslag, Make-koppeling, Claude (opzoeken + voorbereiding)
  src/      React-frontend (pagina's, componenten)
  tests/    Vitest-tests, met lokale NEP-servers voor Make en Claude (alleen voor tests)
  scripts/  rooktest met schermafbeeldingen
../docs/    documentatie 01–16 en schermafbeeldingen
../demo/    testset-bestaande-bedrijven.csv (alleen namen en land) en importvoorbeelden (fictief)
```

## Lokaal starten
```bash
cd sales-assistant
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:3100 en klik op *Doorgaan als ontwikkelgebruiker*. Zonder koppelingen kun je bedrijven toevoegen en het CRM gebruiken; beoordelen toont dan **"Beoordeling nog niet uitgevoerd"** en er wordt niets naar Make of Claude gestuurd. Bij de eerste start maakt de app zelf een `DATA_ENCRYPTION_KEY` in `.env` aan, zodat de lokale gegevens versleuteld worden opgeslagen.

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
| `MAKE_WEBHOOK_URL`, `MAKE_WEBHOOK_SECRET` | Webhookkopie van de leadbeoordelaar; leeg = niet gekoppeld |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Claude voor opzoeken en gespreksvoorbereiding (standaardmodel `claude-opus-5-5`). Leeg = via de AI-route van het Make-scenario, als Make is ingesteld (`MAKE_AI=false` zet dat uit) |
| `PRACTICE_CASE_NOTICE` | Melding "praktijkcase" bovenaan (standaard aan) |
| `RETENTION_DAYS` | Bewaartermijn voor voorbereidingen en AI-invoer |
| `CATALOG_FILE` | Pad naar de lokale productcatalogus. Staat niet in git; zie `server/config/catalogus.example.json` |

## Database
Er is geen databaseserver. De gegevens staan in één JSON-bestand in `DATA_DIR` (standaard `data/`, staat niet in git). Het bestand is versleuteld met AES-256-GCM als `DATA_ENCRYPTION_KEY` is gezet. Elke gebruiker ziet alleen zijn eigen gegevens. Raak je de sleutel kwijt, dan is het bestand niet meer te lezen.

## Make-koppeling
Zie `../docs/04-make-koppeling.md` (stap voor stap). Kort gezegd: maak een kopie van het sprint-6-scenario met een webhook en een Webhook response, en zet `MAKE_WEBHOOK_URL` (https) en `MAKE_WEBHOOK_SECRET` in `.env`. Het bestaande scenario uit sprint 6 is **niet gewijzigd**.

## AI koppelen
Zet `ANTHROPIC_API_KEY` in `.env` (maak een sleutel aan in de Anthropic Console; zet hem nooit in de chat of in git). Daarmee werken *Openbare informatie opzoeken* (Claude met webzoekfunctie; alleen bedrijfsnaam, website en land worden verstuurd) en de *Gespreksvoorbereiding*. De sleutel komt nooit in de browser. Elke aanroep kost tokens op jouw account.

**Zonder Anthropic-sleutel:** laat `ANTHROPIC_API_KEY` leeg. Dan lopen opzoeken en gespreksvoorbereiding via de AI-route van het Make-scenario (Claude ingebouwd in Make; zie `docs/04-make-koppeling.md`). De app leest dan zelf de website van het bedrijf, want Make kan niet op internet zoeken.

## Bedrijven toevoegen
- **Op naam of website:** Leads → *Bedrijf toevoegen*. Met Claude-koppeling zoekt de app openbare informatie op; bij meerdere bedrijven met dezelfde naam kies je het juiste. Je controleert alles vóór het opslaan.
- **Excel/CSV:** Leads importeren. Daarna kun je per selectie *Bedrijfsinformatie opzoeken* en *Laten beoordelen*.
- Testset voor de praktijktest: `../demo/testset-bestaande-bedrijven.csv` (alleen naam en land; geen scores).
- Eén profiel per bedrijf: dezelfde naam+land of dezelfde website wordt geweigerd.
- Oude fictieve demoleads uit een eerdere versie verwijder je via Instellingen.

## Tests
```bash
npm test
```
Draait 73 tests. Make en Claude worden daarin nagebootst door lokale testservers; er gaat niets naar buiten.
```bash
npm run typecheck
```
Draait de typecontrole.
```bash
npm run screenshots
```
Draait de rooktest (eerst `npm run build`). Ronde A zonder koppelingen maakt de schermafbeeldingen in `../docs/screenshots/`; ronde B met nagebootste koppelingen controleert de schermen met een uitkomst, maar die schermafbeeldingen komen niet in de documentatie.

## Onderdelen die externe configuratie nodig hebben
- Make-scenario (kopie) met webhook en Claude-module.
- Anthropic API-sleutel (betaald gebruik).
- Supabase-project voor inloggen.
- Hosting met HTTPS en een persistente schijf.
- Productcatalogus (lokaal bestand).

Voor elk van deze punten zijn eerst toestemming en de verwerkersovereenkomsten nodig; zie `../docs/15-opleverchecklist.md`.

## Bekende beperkingen
- De live Make- en Claude-koppelingen zijn nog niet met echte aanroepen getest (wacht op de Make-kopie, sleutels en akkoord over kosten). Alleen lokaal getest tegen nagebootste servers.
- De praktijktest met de accountmanager is nog niet uitgevoerd.
- De officiële huisstijl van Jan Zandbergen is niet gebruikt.
- `xlsx` 0.18.5 heeft bekende kwetsbaarheden. Het parsen gebeurt daarom alleen in de browser, met een groottelimiet.
- Opslag in een bestand is geschikt voor één server en enkele gebruikers, niet voor grootschalig gebruik.
- Er wordt niet gesteld dat de app volledig AVG-conform is; zie `../docs/05-avg-en-privacy.md`.
