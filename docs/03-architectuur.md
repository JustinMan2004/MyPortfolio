# 03 – Architectuur

> **Correctie sprint 7 (na oplevering van deze versie).** De simulatiemodus, de vooraf ingevulde demobedrijven en gesimuleerde AI-antwoorden zijn uit de app verwijderd. De app werkt nu met echte bedrijven, de webhookkopie van het oorspronkelijke Make-scenario (`04-make-koppeling.md`, `oorspronkelijk-scoringsmodel.md`) en Claude voor opzoeken en voorbereiding. Passages hieronder over "simulatie" of "demodata" beschrijven de eerdere versie en gelden niet meer als bewijs.

## Overzicht

```mermaid
flowchart LR
  subgraph Browser["Browser (React, geen geheimen)"]
    UI[Schermen: dashboard, leads, import,<br/>voorbereiding, vervolgacties, instellingen, help]
    IMP[Bestand lezen + voorbeeld<br/>xlsx/csv, formules niet uitgevoerd]
  end
  subgraph Server["Backend (Express, TypeScript)"]
    AUTH[Authenticatie<br/>sessiecookie httpOnly]
    API[API + toegangscontrole per gebruiker]
    PRIV[Privacyfilter<br/>allowlist per AI-doel]
    RULES[Vaste scoringsregels<br/>S6-v2]
    AS[Integratielaag leadbeoordeling<br/>idempotent, asynchroon]
    PREP[Gespreksvoorbereiding<br/>prompt + controle achteraf]
    STORE[(Opslag JSON<br/>per ownerId, buiten git)]
  end
  subgraph Extern["Externe diensten (alleen met configuratie)"]
    SB[Supabase Auth]
    MAKE[Make.com webhook-scenario]
    CL[Claude API]
  end
  UI --> API
  IMP --> API
  API --> AUTH --> SB
  API --> PRIV --> AS
  AS -- "make" --> MAKE --> CL
  MAKE -- callback / webhook-antwoord --> AS
  AS -- "simulatie" --> SIM[Simulatie<br/>geen AI]
  AS --> RULES
  PRIV --> PREP -- "claude" --> CL
  PREP -- "simulatie" --> SIM2[Sjablonen<br/>geen AI]
  API --> STORE
```

## Lagen en verantwoordelijkheden

| Laag | Map | Verantwoordelijkheid |
|---|---|---|
| Gebruikersinterface | `sales-assistant/src/` | Schermen, toegankelijkheid, bestand inlezen in de browser, transparantievenster |
| Bedrijfslogica (gedeeld) | `sales-assistant/shared/` | `scoring.ts` (vaste regels), `privacy.ts` (allowlist, detectie, redactie), `importing.ts` (validatie, dubbelen, CSV), `types.ts` |
| API en toegang | `server/app.ts`, `server/auth.ts` | Routes, invoercontrole, CSRF-header, sessies, filtering op `ownerId` |
| Opslag | `server/store.ts` | JSON-bestand in `DATA_DIR` (buiten git), atomisch schrijven, bestandsrechten 600 |
| AI en externe koppelingen | `server/assessment.ts`, `server/preparation.ts`, `server/simulation.ts` | Make-webhook, callback, time-out, Claude API, simulaties |
| Configuratie | `server/config.ts`, `.env.example` | Alle sleutels server-side; controle bij opstarten |
| Testdata | `shared/demoData.ts`, `/demo` | Fictieve bedrijven (`.example`-domeinen) |

## Belangrijke ontwerpkeuzes
1. **Claude classificeert, regels rekenen.** `applyRules()` is een letterlijke vertaling van modules 7–11 van het Make-scenario. Stuurt Make ook een eigen uitkomst mee (`make_result`), dan vergelijkt de app beide; bij verschil krijgt de lead de status *Controle nodig*.
2. **Unieke ID's.** Elke beoordeling krijgt een `requestId` en per lead een willekeurige `itemRef`. Alleen die gaan naar Make, geen interne ID's.
3. **Idempotentie.** Per lead wordt een hash van de verstuurde invoer plus de regelversie bewaard. Een ongewijzigde, al beoordeelde lead wordt niet opnieuw verstuurd. Een tweede callback voor hetzelfde item wordt genegeerd.
4. **Asynchroon.** Het versturen geeft direct antwoord; de status is *In behandeling* tot het resultaat binnen is (webhook-antwoord of callback). Na `MAKE_TIMEOUT_SECONDS` volgt *Verwerking mislukt*.
5. **Originele AI-uitkomst onveranderlijk.** De menselijke beoordeling wordt apart opgeslagen (`review`), zodat de overeenstemming meetbaar blijft.
6. **Simulatie is zichtbaar.** Elke beoordeling en voorbereiding heeft een `mode` (`make`, `claude` of `simulatie`). De interface toont een duidelijk label "Simulatie".
7. **Eenvoud.** Geen database-server, geen router- of state-bibliotheek. De opslaglaag is één klasse en kan worden vervangen door Supabase Postgres met RLS.
