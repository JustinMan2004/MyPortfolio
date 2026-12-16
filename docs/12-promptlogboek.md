# 12 – Promptlogboek

Dit logboek scheidt het werk van de AI van de beslissingen van de student. Reflecties worden **niet** namens de student geschreven.

## A. Opdrachten aan AI (deze sprint)
| # | Opdracht (samengevat) | Doel | Resultaat | Verbeteringen door AI | Controles door AI | Wat de student zelf moet beoordelen |
|---|---|---|---|---|---|---|
| 1 | "Project Jan Zandbergen AI Sales Assistant – sprint 7", met 20 fasen en eisen (volledige tekst bij de student) | Beide AI-oplossingen samenvoegen tot één app | App in `sales-assistant/`, docs 01–16, demobestanden | Simulatieregex verbeterd, versleuteling toegevoegd, productie-afscherming toegevoegd | 64 tests, 19 UI-controles, build, typecontrole | Of de app aansluit bij de werkwijze van de accountmanager; of de bronnen kloppen; of de scoringsregels nog actueel zijn |

## B. Prompts in de app (voor Claude)
| Prompt | Waar | Doel | Waarborgen |
|---|---|---|---|
| Leadclassificatie | Make-scenario (sprint 6, ongewijzigd) | Kenmerken bepalen, geen score | Score uit vaste regels (`shared/scoring.ts`) |
| Gespreksvoorbereiding | `server/preparation.ts` → `buildPrepPrompt` | Gespreksopening, vragen, bezwaren, productsuggesties | Geen verzonnen namen of prijzen; alleen artikelnummers uit de catalogus (achteraf gecontroleerd); geen CRM-gegevens; JSON-uitvoer |
De prompt voor de gespreksvoorbereiding is overgenomen uit de bestaande gespreksvoorbereider en is niet opnieuw bedacht. Met echte Claude is hij in deze sprint **niet getest** (alleen in simulatie).

## C. Door de student in te vullen
- Eigen prompts en aanpassingen in sprint 6 en 7.
- Waar de AI-uitkomst niet klopte en wat ik heb gedaan.
- Welke voorstellen van de AI ik heb afgewezen, en waarom.


## Correctieprompt "BELANGRIJKE CORRECTIE OP DE HUIDIGE IMPLEMENTATIE"
- **Vraag.**
  - Stop met gesimuleerde beoordelingen.
  - Documenteer en behoud het oorspronkelijke Make + Claude-model.
  - Zorg dat elk bedrijf toe te voegen is (naam, website, Excel/CSV).
  - Bouw centrale klantprofielen met de opbouw van de leadscore.
  - Integreer beide oplossingen volledig.
  - Toets alles tegen de privacyregels.
  - Gebruik een testset van ≥20 echte bedrijven.
  - Werk de acceptatiematrix bij.
- **Nieuwe prompts in de app:**
  - `server/research.ts`: opzoeken van openbare bedrijfsinformatie. Alleen bronnen, niets verzinnen, geen persoonsnamen, kandidaten bij twijfel, Nederlandse landnamen.
  - `server/preparation.ts`: de bestaande voorbereidingsprompt, uitgebreid met de gevraagde onderdelen. Geen positieve verkooppraat bij KOUD of knock-out, en alleen controleerbare productgroepen van Jan Zandbergen.
- **Niet gewijzigd.** De classificatieprompt in Make (module 3).
