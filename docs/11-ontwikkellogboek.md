# 11 – Ontwikkellogboek sprint 7

Alle werkzaamheden hieronder zijn op **16-12-2026** uitgevoerd door de AI-assistent (Claude Code), in opdracht van de student. Keuzes en controles van de student zelf staan apart onderaan en moet de student zelf invullen.

| Fase | Doel | Werkzaamheden | Aangepaste bestanden | Technische keuzes en redenen | AI-ondersteuning | Problemen | Controles en testresultaten | Aandachtspunten |
|---|---|---|---|---|---|---|---|---|
| 1 Analyse | Bestaande situatie in kaart | Repo, portfoliosite, Make-scenario (via Make-koppeling, alleen lezen) en artifact van de gespreksvoorbereider bekeken | `docs/01` | Niets bestaands gewijzigd (behoud) | Volledig door AI | Repo is openbaar | Geen geheimen getoond | Klantgegevens niet in git |
| 2 Plan | Fasering en risico's | Implementatieplan | `docs/02` | Losse submap `sales-assistant/`, zodat de portfolio intact blijft | AI | – | – | – |
| 3 Architectuur | Eén app, geheimen op de server | Architectuurschema | `docs/03` | Express-backend + React; adapters voor Make/Claude met simulatie | AI | – | – | – |
| 4 Domeinlogica | Regels 1:1 uit sprint 6 | `shared/scoring.ts`, `privacy.ts`, `importing.ts` | `shared/*`, `tests/*` | Gedeelde code voor browser en server; versie `S6-v2` | AI | – | 30 unittests geslaagd | Regels zijn overgenomen uit de blueprint en niet herontworpen |
| 5 Backend | Auth, opslag, API, koppelingen | Express-API, sessies, eigenaar-filter, Make-webhook en callback, Claude-aanroep, bewaartermijn | `server/*` | Bestandsopslag (eenvoudig, geen betaalde dienst); idempotentie via hash | AI | Catalogus kon niet in git (openbaar) → lokaal bestand | API-tests A1–A6, F1–F10, M1–M7 geslaagd | Live Make niet getest |
| 6 Frontend | Alle schermen | Dashboard, leads, detail, import, voorbereidingen, vervolgacties, instellingen, help | `src/*` | Tailwind, kaarten per soort informatie | AI | Statusselect te breed; hashrouter zonder query → opgelost | Typecontrole schoon | Geen officiële huisstijl beschikbaar |
| 7 Demodata | Fictieve testset | 22 fictieve leads + foutregels | `shared/demoData.ts`, `demo/*` | Fictieve namen, `.example`-domeinen | AI | – | Bestanden gegenereerd | – |
| 8 Rooktest | UI echt doorlopen | Playwright-script en schermafbeeldingen | `scripts/screenshots.ts`, `docs/screenshots` | Headless Chromium | AI | Simulatie classificeerde verkeerd; regex aangepast | 19/19 controles geslaagd | Geen controle door mens of schermlezer |
| 9 Versleuteling | AC2.3 opslag versleuteld | AES-256-GCM in de opslag, verplicht in productie | `server/store.ts`, `config.ts`, `index.ts`, `.env.example`, `tests/store.test.ts` | Ingebouwde Node-crypto, geen extra pakket | AI | – | S1–S4 geslaagd; totaal 64/64 | Sleutelbeheer en back-up nodig |
| 10 Documentatie | Docs 03–16, README | Geschreven | `docs/*`, `README*` | Bronnen alleen met URL en datum; onzeker = "Nog te verifiëren" | AI | Bronnen alleen via zoekresultaten gezien | – | Student moet bronnen zelf lezen |

## Door de student zelf in te vullen
- Welke keuzes heb ik zelf gemaakt of goedgekeurd?
- Wat heb ik zelf gecontroleerd en hoe?
- Wat heb ik geleerd? (eigen reflectie, niet door AI geschreven)


## Correctie: echte AI in plaats van simulatie (sprint 7)
- **Aanleiding.** De opdrachtgever (de student) gaf de correctie "geen simulatie". Er is geen contact met Jan Zandbergen; de app moet zelfstandig werken met echte bedrijven, echte AI en het echte scoringsmodel.
- **Analyse.** Het Make-scenario is read-only uitgelezen: Claude-prompt (module 3) en rekenregels (modules 7–11). De regels in `shared/scoring.ts` bleken 1-op-1 gelijk. Documentatie: `oorspronkelijk-scoringsmodel.md`.
- **Verwijderd uit de app:**
  - simulatie van de classificatie (verplaatst naar `tests/fakeMakeClassifier.ts`, alleen voor tests);
  - de gesimuleerde voorbereiding;
  - demodata laden;
  - de modi `ASSESSMENT_MODE`, `PREPARATION_MODE` en `DEMO_MODE`.
- **Toegevoegd:**
  - officiële Anthropic SDK;
  - opzoeken van openbare bedrijfsinformatie (Claude met web search/fetch), met kandidaatkeuze, bronnen en privacyfilter;
  - uitgebreid klantprofiel (plaats, adres, omschrijving, assortiment, verkoopkanalen, algemene contactgegevens, interne herkomst per veld);
  - één profiel per bedrijf;
  - zes tabbladen per klantprofiel en de tabel "Opbouw van de leadscore";
  - vergelijking Make ↔ app, ook per deelscore;
  - uitgebreide gespreksvoorbereiding;
  - bulk opzoeken met voortgang;
  - automatisch aangemaakte lokale versleutelingssleutel;
  - nagebootste Make- en Claude-servers voor de tests.
- **Gevonden.** De landregel kent alleen Nederlandse landnamen. Daarom vraagt het opzoeken om Nederlandse landnamen, en wordt een leeg land in de Make-kopie weer leeg gemaakt (doc 04, stap 5).
- **Tests.** 73/73 Vitest geslaagd. Rooktest 18/18 (ronde A zonder koppelingen, ronde B nagebootst). Typecontrole en build geslaagd.
- **Niet uitgevoerd.** Een echte Make-run en echte Claude-aanroepen (wachten op de Make-kopie, sleutels in `.env` en akkoord over de kosten).
