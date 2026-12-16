# 07 – Technisch testverslag

Uitgevoerd op 16-12-2026 in de ontwikkelomgeving (Linux, Node 22). Uitvoerder: Claude Code (AI-assistent). Statussen: **Geslaagd**, **Mislukt**, **Gedeeltelijk gecontroleerd**, **Geblokkeerd**, **Nog niet uitgevoerd**.

## Nulmeting
- In de repository stonden **geen tests** (de portfolio heeft alleen `tsc --noEmit`). De "35 tests" uit een eerdere sprint zijn niet gevonden: niet in de repository en niet in het artifact (daar staat alleen een test-hook).
- Historische nulmeting sprint 6: overeenstemming 16/20 (80%). Dit is een **historisch** gegeven en geen resultaat van dit testverslag.

## Soorten tests
| Soort | Betekenis | Hoe |
|---|---|---|
| Unit | Losse functie, geen server | Vitest (`npm test`) |
| Lokaal | Echte app plus **nagebootste** Make-webhook en Claude-API op de eigen machine (`tests/fakeServices.ts`, alleen in tests). De nagebootste classificatie is geen AI en zegt niets over de kwaliteit. | Vitest (`tests/api.test.ts`), Playwright-ronde B |
| Zonder koppeling | Echte app zonder Make/Claude: controleert dat er nooit een score verschijnt | Vitest N1–N3, Playwright-ronde A |
| Live | Echte externe dienst | Niet uitgevoerd (toestemming en kosten) |
| Handmatig | Door een mens | Niet uitgevoerd (praktijktest, zie `08`) |

## Samenvatting resultaten
| Onderdeel | Aantal | Geslaagd | Mislukt |
|---|---|---|---|
| Vitest (unit + lokaal + zonder koppeling) | 73 | 73 | 0 |
| Playwright-rooktest (ronde A en B) | 18 controles | 18 | 0 |
| `tsc --noEmit` (typecontrole) | 1 | 1 | 0 |
| `npm run build` (productiebuild) | 1 | 1 | 0 |
| Productiestart weigert ontwikkel-login | 1 | 1 | 0 |

Er is geen aparte linter (ESLint) geconfigureerd; `npm run lint` is gelijk aan de typecontrole, net als in het bestaande project.

Uitvoeren: `cd sales-assistant && npm test`. Rooktest: `npm run build` en daarna `npm run screenshots` (start de app zelf; resultaat in `docs/screenshots/resultaten.json`).

**Correctie sprint 7.** De simulatiemodus en de demodata zijn verwijderd. Eerdere resultaten die in simulatie zijn behaald, tellen niet meer als bewijs. Nieuwe tests:
- N1–N3: zonder koppeling geen score, 409 "Beoordeling nog niet uitgevoerd", geen `Math.random` of simulatiecode in server en shared;
- D1: één profiel per bedrijf;
- R1–R4: opzoeken, met filtering, kandidaten, alleen lege velden aanvullen en bulk met voortgang;
- S1: een afwijkende deelscore van Make geeft Controle nodig.

## 25 functionele scenario's

> Na de correctie lopen de Vitest-scenario's tegen nagebootste Make/Claude-servers ("Lokaal"). Verwijzingen naar "Playwright" met een nummer horen bij de **eerdere** rooktest (vóór de correctie). De huidige rooktest staat in `docs/screenshots/resultaten.json` en dekt de Excel-import niet meer: FS07 is daarom na de correctie **Nog niet opnieuw uitgevoerd**.
| ID | Scenario | Soort | Bewijs | Status |
|---|---|---|---|---|
| FS01 | Inloggen (ontwikkelmodus) en dashboard openen | Lokaal | Playwright 01, 03 | Geslaagd |
| FS02 | Zonder login geen toegang tot gegevens | Lokaal | A1 | Geslaagd |
| FS03 | Gebruikers zien elkaars gegevens niet | Lokaal | A3 | Geslaagd |
| FS04 | Uitloggen beëindigt de sessie; vervalste cookie geweigerd | Lokaal | A4, A6 | Geslaagd |
| FS05 | Inloggen met Supabase Auth | Live | – | Geblokkeerd (geen Supabase-project; jouw toestemming en configuratie nodig) |
| FS06 | CSV importeren: fouten, lege regels en dubbelen herkend, geldige regels behouden | Lokaal | F1, Playwright 11–12 | Geslaagd |
| FS07 | Excel (.xlsx) importeren | Lokaal | Playwright "Import Excel" | Gedeeltelijk gecontroleerd (lezen en koppelen getest; beschadigd .xlsx-bestand niet getest) |
| FS08 | Importvalidatie: websites, formules, CSV-varianten, max. regels | Unit | importing.test (7) | Geslaagd |
| FS09 | Beoordeling: classificatie + vaste regels, status Beoordeeld | Lokaal | F2 | Geslaagd |
| FS10 | Idempotent: geen dubbele verzending; geforceerd wel | Lokaal | F3 | Geslaagd |
| FS11 | Gewijzigde gegevens: opnieuw beoordelen mogelijk | Lokaal | F4 | Geslaagd |
| FS12 | Make-verzoek: geheim, alleen gefilterde velden, opaque ID | Lokaal | M1 | Geslaagd |
| FS13 | Callback: verkeerd geheim geweigerd, dubbele callback genegeerd | Lokaal | M2 | Geslaagd |
| FS14 | Synchroon webhook-antwoord verwerkt | Lokaal | M3 | Geslaagd |
| FS15 | Afwijking tussen Make en app geeft Controle nodig | Lokaal | M4 | Geslaagd |
| FS16 | Ongeldige JSON van Claude geeft CONTROLEREN | Lokaal | M5 | Geslaagd |
| FS17 | Make-fout: Verwerking mislukt; alleen mislukte opnieuw | Lokaal | M6 | Geslaagd |
| FS18 | Geen antwoord: time-out geeft Verwerking mislukt | Lokaal | M7 | Geslaagd |
| FS19 | Echte Make-run met Claude | Live | – | Nog niet uitgevoerd (toestemming, kosten, scenario moet worden gekloond) |
| FS20 | Vaste scoringsregels gelijk aan sprint 6 (grenzen, knock-out, TWIJFEL-regels) | Unit | scoring.test (14) | Gedeeltelijk gecontroleerd (tegen de blueprint-logica; niet vergeleken met echte Make-uitvoer) |
| FS21 | Menselijke controle: reden verplicht, origineel bewaard, overeenstemming geteld | Lokaal | F5, Playwright 07 | Geslaagd |
| FS22 | Gespreksvoorbereiding in ≤3 klikken, bewerken, opslaan, terugvinden | Lokaal | F6, Playwright 08–09 (2 klikken) | Geslaagd |
| FS23 | Gespreksvoorbereiding met echte Claude API | Live | – | Nog niet uitgevoerd (API-sleutel en toestemming nodig) |
| FS24 | CRM: status, notitie, contactmoment, vervolgactie, tijdlijn | Lokaal | F7, F8, Playwright 07, 13 | Geslaagd |
| FS25 | Dashboard, geen demo/simulatie meer, export en alles verwijderen | Lokaal | F9, F10, Playwright A | Geslaagd |

Daarnaast: kopiëren, downloaden en afdrukken van een voorbereiding, en de leadexport naar Excel, zijn **Nog niet uitgevoerd** (geen geautomatiseerde test; handmatig te controleren).

## 10 privacytests
| ID | Test | Soort | Status |
|---|---|---|---|
| P1 | Geen CRM-veld in welke allowlist dan ook | Unit | Geslaagd |
| P2 | Extra velden in de invoer komen niet in de AI-payload | Unit | Geslaagd |
| P3 | E-mail, telefoon, IBAN en naam in vrije tekst worden herkend | Unit | Geslaagd |
| P4 | Bij een vondst geen verzending zonder bevestiging | Unit | Geslaagd |
| P5 | Na bevestiging worden de gevonden gegevens alsnog vervangen | Unit | Geslaagd |
| P6 | Aantallen en jaartallen niet ten onrechte als telefoonnummer gezien | Unit | Geslaagd |
| P7 | LinkedIn-profiel als website gemarkeerd | Unit | Geslaagd |
| P8 | Gewone tekst blijft intact | Unit | Geslaagd |
| P9 | Lege velden worden "Onbekend", lange tekst wordt ingekort | Unit | Geslaagd |
| P10 | End-to-end: lead met fictieve contactgegevens geblokkeerd, preview zonder nummer, voorbereiding geweigerd, na controle verstuurd zonder naam en nummer | Lokaal | Geslaagd |

Aanvullend:
- **S1–S4 (opslag)**: gegevens blijven na herstart bewaard; het bestand is versleuteld (AES-256-GCM) en bevat geen leesbare bedrijfs- of contactgegevens; met een verkeerde of ontbrekende sleutel is het niet te openen; productie start niet zonder sleutel. Status: Geslaagd (unit).
- In M1, F2 en F6 is gecontroleerd dat fictieve CRM-waarden niet in de verzonden gegevens staan (Geslaagd).
**Bekende beperking:** een naam zonder aanspreekvorm (bijvoorbeeld "bel Anna") wordt niet herkend. Status van een test daarop: **Nog niet uitgevoerd**; het risico is beschreven in `05`.

## Visuele controle
Schermafbeeldingen **zonder koppelingen**, met één fictief voorbeeldbedrijf (.example), staan in `docs/screenshots/` (01–12, laptop 1440×900 en mobiel 390×844). Schermen mét een uitkomst zijn alleen met nagebootste koppelingen gecontroleerd. Die afbeeldingen staan bewust niet in de documentatie. Gecontroleerd: leesbaarheid, tabbladen, praktijkcase-melding, de status van de koppelingen en het mobiele menu. Uitgevoerd via Playwright door de AI-assistent; een controle door een mens (bijv. met een schermlezer) is **Nog niet uitgevoerd**.

## Niet uitgevoerd en waarom
- Live Make, live Claude en live Supabase: geen toestemming of configuratie (bewust, volgens de werkafspraken).
- Toegankelijkheidsaudit met tooling (axe) of schermlezer: Nog niet uitgevoerd.
- Belastingtest: Nog niet uitgevoerd (niet relevant voor één accountmanager).
