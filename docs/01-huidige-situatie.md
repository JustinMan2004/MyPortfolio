# 01 – Huidige situatie (nulmeting sprint 7)

Datum analyse: 16 december 2026
Opgesteld door: Claude Code (AI-assistent), in opdracht van Justin Man. Alle bevindingen zijn gebaseerd op wat in deze sessie daadwerkelijk is ingezien; wat niet is ingezien staat onder "Niet gecontroleerd".

## 1. Wat is aanwezig?

| Onderdeel | Waar | Toelichting |
|---|---|---|
| Git-repository `MyPortfolio` | GitHub (**openbaar**) | Persoonlijke portfoliosite + dagboek-app (Vite 6, React 19, TypeScript 5.8, Tailwind 4, Express 4). Bevat **geen** leadbeoordelaar, **geen** gespreksvoorbereider, **geen** `/context`-map, **geen** `/docs` en **geen** tests. |
| Make.com-scenario "Leadbeoordelaar Jan Zandbergen v2 (sprint 6)" | Make.com (EU-zone), alleen gelezen via de Make-koppeling | Actief, handmatig te starten. Leest leads uit een Google-spreadsheet (tabblad *Leads*), laat Claude per lead classificeren, rekent met vaste regels een score en label uit en schrijft het resultaat naar tabblad *Resultaten_S6*. |
| Overige Make-scenario's | Make.com | Hulpscenario's (sheet uitlezen, resultaten controleren, leadbestand aanmaken) en de inactieve v1. Niet gewijzigd. |
| Gespreksvoorbereider en lead-CRM | Claude-artifact (één HTML-bestand, eigendom van Justin) | Prototype dat in de Claude-app draait: leadoverzicht van 20 beoordeelde leads, gesprekskaart per lead (Claude), mini-CRM in `localStorage`, nazorg-samenvatting, herbeoordeling met dezelfde prompt en rekenregels als Make, exports naar Word/PDF/Excel. Daarnaast drie oudere varianten van de gespreksvoorbereider en een logboek-artifact. |

## 2. Wat werkt aantoonbaar?

"Aantoonbaar" betekent hier: vastgesteld in deze sessie of via eerder vastgelegde meetgegevens.

- De Make-blueprint is volledig leesbaar en logisch consistent (modules, filters, foutafhandeling: *Ignore* bij Claude-fout, aparte routes voor ongeldige JSON, onvolledige JSON en ontbrekende bedrijfsnaam).
- De verdeling "Claude classificeert, vaste regels bepalen de score" is in de blueprint aantoonbaar aanwezig: de prompt verbiedt Claude uitdrukkelijk een score of label te geven.
- De bestaande portfolio-app bevat een `npm run lint` (`tsc --noEmit`).
- **Historische nulmeting sprint 6:** 16 van 20 leads (80%) kwamen overeen met de beoordeling van de accountmanager. Dit is een historisch gegeven uit sprint 6 en wordt in dit project **niet** als nieuw testresultaat gepresenteerd.

## 3. Wat is niet gecontroleerd?

- Of het Make-scenario op dit moment foutloos draait (er is geen run gestart: geen toestemming en kosten).
- Het artifact is niet uitgevoerd; alleen de broncode is gelezen.
- De "35 tests" uit de vorige sprint zijn niet gevonden. Het artifact bevat alleen een test-hook (`window.__GV_TEST__`), de tests zelf staan niet in de repository of het artifact.
- De juistheid van de contactgegevens, productcatalogus en prijsgegevens in het artifact.
- Hosting op Render en de Gemini-koppeling van de portfoliosite.

## 4. Wat moet behouden blijven?

1. De rolverdeling: **Claude classificeert, vaste scoringsregels bepalen score en label.** De regels (sectorfit 25, type afnemer 20, schaal 20, assortiment 15, land 10, inkoop 10; knock-out; drempels 75/50; TWIJFEL bij ontbrekende kerngegevens of schaal 3) worden 1-op-1 overgenomen.
2. De bestaande classificatieprompt (11 velden, JSON-antwoord) en de labels **WARM / TWIJFEL / KOUD** plus status **OK / AANVULLEN / CONTROLEREN**.
3. De aanbevelingsteksten per uitkomst.
4. De gespreksvoorbereider-prompt (alleen aangeleverde gegevens gebruiken, niets verzinnen, "Onbekend", geen beloftes, producten alleen uit catalogus) en de controle achteraf (`checkKaart`: alleen geldige artikelnummers, max. 3, geen productadvies bij knock-out).
5. Privacyprincipes uit het prototype: geen persoonsnamen, redactie van e-mail/telefoon/IBAN, functie i.p.v. naam in notities.
6. De portfoliosite en de dagboek-app in de repository (niet verwijderen).

## 5. Wat moet worden aangepast?

| Huidige situatie | Probleem | Aanpassing |
|---|---|---|
| Make leest uit Google Sheets | Geen koppeling met een app mogelijk; handmatig kopiëren | Nieuwe webhook-ingang (variant van het scenario) door Justin zelf in Make; de app praat via de backend met deze webhook |
| CRM in `localStorage` van één browser | Niet gedeeld, niet beveiligd, verdwijnt bij wissen | Server-side opslag per gebruiker |
| Artifact draait alleen in Claude (`window.claude`) | Niet zelfstandig inzetbaar | AI-aanroep via eigen backend met server-side sleutel |
| Leads vast ingebakken (20 stuks) | Geen import | Import uit .xlsx/.csv met validatie |
| `/api/chat` in `server.ts` accepteert een API-sleutel uit de browser | Beveiligingsrisico | Niet hergebruikt in de nieuwe app; gemeld als risico voor de portfoliosite |

## 6. Wat moet nieuw worden ontwikkeld?

Webapp "Jan Zandbergen | Sales Assistant" met: inloggen, dashboard, import, leadoverzicht en -detail, menselijke controle met bewaarde AI-uitkomst, Make-integratielaag met simulatiemodus, geïntegreerde gespreksvoorbereiding, licht CRM (status, notities, contactmomenten, vervolgacties, tijdlijn), privacy-allowlist met transparantiescherm, demonstratiedata, tests en documentatie.

## 7. Welke externe configuratie is nodig? (door Justin)

1. Make: een kopie/variant van het scenario met een **Custom webhook** als start en een **Webhook response** of HTTP-callback aan het eind (zie `04-make-koppeling.md`).
2. Claude API-sleutel (Anthropic Console) voor de gespreksvoorbereiding buiten de Claude-app. Dit kost geld per gebruik, dus alleen na eigen afweging.
3. Supabase-project (Auth) voor echte persoonlijke accounts, met registratie uitgeschakeld.
4. Hosting buiten de openbare portfoliosite (Render, apart service), alleen na toestemming.
5. Verwerkersovereenkomsten/afspraken met Anthropic, Make en Supabase (zie `05-avg-en-privacy.md`).

## 8. Risico's

| Risico | Kans | Impact | Maatregel |
|---|---|---|---|
| Repository is openbaar: klantgegevens of sleutels worden gepubliceerd | Middel | Hoog | Geen echte leads, catalogus of ID's in git; `.env` en lokale data in `.gitignore`; pushen pas na akkoord |
| Gesimuleerde koppeling wordt aangezien voor echte | Middel | Hoog | Overal zichtbaar label "Simulatie" |
| Afwijking tussen regels in Make en in de app | Laag | Middel | Regels als losse, geteste module; vergelijkingstest bij de praktijktest |
| Persoonsgegevens in vrije tekst (opmerking/notities) gaan naar AI | Middel | Hoog | Allowlist + detectie; bij twijfel blokkeren tot de gebruiker controleert |
| `xlsx` 0.18.5 (npm) heeft bekende kwetsbaarheden | Middel | Middel | Parsen alleen in de browser van de gebruiker, groottelimiet, geen formules evalueren, server valideert opnieuw |
| Dubbele AI-kosten | Middel | Laag | Idempotentie op basis van invoer-hash |
| Overeenstemming 85% niet gehaald | Onbekend | Middel | Meting met praktijktest (`08`); de app bewaart AI- en menselijke uitkomst apart |
