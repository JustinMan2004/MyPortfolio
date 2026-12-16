# 02 – Implementatieplan sprint 7

> **Correctie sprint 7 (na oplevering van deze versie).** De simulatiemodus, de vooraf ingevulde demobedrijven en gesimuleerde AI-antwoorden zijn uit de app verwijderd. De app werkt nu met echte bedrijven, de webhookkopie van het oorspronkelijke Make-scenario (`04-make-koppeling.md`, `oorspronkelijk-scoringsmodel.md`) en Claude voor opzoeken en voorbereiding. Passages hieronder over "simulatie" of "demodata" beschrijven de eerdere versie en gelden niet meer als bewijs.

## Uitgangspunt
Hergebruiken wat werkt, verbeteren wat nodig is en alleen bouwen wat waarde toevoegt. De nieuwe app komt als **aparte map `sales-assistant/`** in de bestaande repository, met dezelfde techniek als het bestaande project (Vite, React, TypeScript, Tailwind, Express). De portfoliosite blijft ongewijzigd en wordt niet samen met de Sales Assistant gepubliceerd.

## Architectuur in het kort (details: `03-architectuur.md`)
- **Frontend** (React): schermen, geen geheimen, praat alleen met de eigen backend.
- **Backend** (Express, TypeScript): authenticatie, opslag per gebruiker, privacy-allowlist, integratielaag.
- **Gedeelde domeinlogica** (`shared/`): vaste scoringsregels, privacyfilters, importvalidatie. Wordt in browser én server gebruikt en is apart getest.
- **Integraties** via adapters met een simulatievariant:
  - Leadbeoordeling: `make` (webhook) of `simulatie`.
  - Gespreksvoorbereiding: `claude` (Anthropic API, server-side sleutel) of `simulatie`.
- **Opslag**: JSON-bestand per installatie, gegevens gescheiden per gebruiker (`ownerId`), buiten git. Bewust eenvoudig; vervangbaar door Supabase Postgres met RLS.
- **Authenticatie**: Supabase Auth via de backend (httpOnly-cookie, geen wachtwoordopslag in de app). Alleen lokaal een ontwikkelmodus zonder wachtwoord, die in productie wordt geweigerd.

## Fases en afhankelijkheden

| # | Fase | Afhankelijk van | Resultaat |
|---|---|---|---|
| 1 | Analyse | – | `01`, `02` |
| 2 | Architectuur, projectopzet | 1 | `03`, `sales-assistant/` skelet |
| 3 | Domeinlogica: regels, privacy, import | 2 | `shared/` + unit-tests |
| 4 | Backend: auth, opslag, API | 3 | `server/` |
| 5 | Integratielaag Make + simulatie, Claude + simulatie | 4 | adapters, `04` |
| 6 | UI: layout, dashboard, leads, detail, controle | 4 | schermen |
| 7 | Import-wizard + sjabloon | 3, 6 | importscherm |
| 8 | Gespreksvoorbereiding + CRM + vervolgacties | 5, 6 | schermen |
| 9 | Privacy: transparantie, export, verwijderen, bewaartermijn | 4, 6 | `05`, `06` |
| 10 | Demo-data en voorbeeldbestanden | 3 | `/demo`, `09` |
| 11 | Tests, screenshots | alles | `07` |
| 12 | Documentatie en matrices | alles | `08`, `10`–`16`, README |

## Teststrategie
- **Unit-tests (Vitest)**: scoringsregels met handmatig doorgerekende testgevallen, privacyfilter, importvalidatie, simulatie.
- **API-tests (lokaal)**: echte Express-app op een willekeurige poort, met de simulatie-adapters en een **nep-Make-webhook** (lokale testserver). Zo testen we idempotentie, callbacks, foutafhandeling en gescheiden gebruikersdata zonder externe diensten.
- **Visuele controle (Playwright)**: schermafbeeldingen met fictieve demo-data.
- **Niet uitgevoerd zonder toestemming**: live Make, live Claude, live Supabase. Die krijgen de status "Externe controle nodig".
- **Praktijktest met de accountmanager**: `08-praktijktest-accountmanager.md`, door Justin uit te voeren.

## Bewuste keuzes
- Geen extra router- of state-library: weinig schermen, eenvoudige hash-navigatie.
- Geen database-server lokaal: één JSON-bestand is voor een ontwikkel- en pilotversie met één accountmanager voldoende en makkelijk te exporteren en te wissen.
- Productcatalogus en echte leads niet in git (openbare repository). De catalogus wordt lokaal geladen uit een bestand dat in `.gitignore` staat.
