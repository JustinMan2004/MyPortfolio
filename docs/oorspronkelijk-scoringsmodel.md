# Oorspronkelijk scoringsmodel: AI-leadbeoordelaar (Make.com + Claude, sprint 6)

> **Bron.** Read-only uitgelezen uit het Make-scenario "Leadbeoordelaar Jan Zandbergen v2 (sprint 6)", modules 3 (Claude) en 7–11 (rekenregels). Er is niets gewijzigd in Make.
>
> **Niet in deze documentatie:**
> - geheime waarden;
> - het spreadsheet-ID;
> - verbindingsgegevens.
>
> **Status.** Deze beschrijving is de referentie voor de app (`sales-assistant/shared/scoring.ts`, regelversie `S6-v2`). De app rekent dezelfde regels na en meldt elk verschil met Make als *Controle nodig*.

## 1. Opbouw in één oogopslag

```
lead (9 velden) ──► Claude (module 3): ALLEEN classificeren, geen score/label
                └─► Parse JSON (module 4) ──► foutroute: status CONTROLEREN
                         ▼
                vaste rekenregels (modules 7–11) ──► score 0–100, label, status
                         ▼
                resultaat wegschrijven (module 5, sheet "Resultaten_S6")
```

Claude bepaalt **wat voor bedrijf** het is en haalt **feiten** uit de gegevens. Het **getal en het label** komen uitsluitend uit de vaste regels. Dit model is in sprint 6 gekozen om willekeur in AI-scores te voorkomen.

## 2. Invoer

In sprint 6 kwam per lead één rij uit Google Sheets. De kolommen waren:

| Kolom | Veld |
|---|---|
| 0 | id |
| 1 | bedrijfsnaam |
| 2 | branche |
| 3 | land |
| 4 | type klant |
| 5 | omvang |
| 6 | website |
| 7 | opmerking |
| 8 | bron |

**Verzamelde informatie.** In sprint 6 vulde de student deze velden handmatig in, op basis van openbare bronnen. De prompt zegt dat Claude **alleen** deze gegevens mag gebruiken, zonder eigen kennis.

## 3. Claude-instructie (module 3, model `claude-haiku-5-5`, max. 1000 tokens)

Hieronder een samenvatting. De volledige tekst staat in het Make-scenario en wordt **ongewijzigd** hergebruikt in de webhookkopie (zie `04-make-koppeling.md`).

**Context.** Jan Zandbergen levert vlees en gevogelte, waaronder convenience chicken, aan groothandel, foodservice, horeca en retail.

**Opdracht.** Alleen classificeren en feiten halen. Geen score en geen label.

**Regels voor Claude:**
- Gebruik alleen de leadgegevens, geen eigen kennis, en verzin niets.
- Ontbreekt iets, schrijf dan "Onbekend".
- Spellingvarianten van een naam behandel je gelijk.

**Velden die Claude invult (JSON-uitvoer):**

| # | Veld | Mogelijke waarden / regel |
|---|---|---|
| 1 | `bedrijfstype` | Precies één van de codes hieronder. |
| 2 | `knock_out` / `knock_out_reden` | `ja` als voeding geen kernactiviteit is en er geen vlees of gevogelte wordt in- of verkocht (dus bij `nonfood` en `nonfood_klein_voedingsschap`), anders `nee`. Bij `ja` volgt één korte zin als reden. |
| 3 | `aantal_locaties` | Een geheel getal: vestigingen, winkels, depots, magazijnen, restaurants, hotels en koelhuizen uit het veld omvang. Bij een opsomming telt elke genoemde plaats als 1, en verschillende soorten locaties worden opgeteld. Anders `Onbekend`. |
| 4 | `aantal_klanten` | Een geheel getal: het aantal klanten of verkooppunten dat beleverd wordt. **Eigen winkels tellen hier niet mee.** Anders `Onbekend`. |
| 5 | `vlees_of_kip_genoemd` | `ja` als vlees, gevogelte, kip of diepvries letterlijk in de gegevens staat. |
| 6 | `inkoopaanwijzing` | `ja` bij een concrete aanwijzing van inkoop of doorlevering van vlees, gevogelte of convenience. Voorbeelden: importeur of distributeur van vlees/gevogelte/diepvries, overname van een vleesspecialist, eigen distributie of bezorging aan horeca. |
| 7 | `inkoopaanwijzing_tekst` | Het stukje tekst waarop de inkoopaanwijzing is gebaseerd. |
| 8 | `onderbouwing` | Maximaal twee korte zinnen, alleen feiten, geen score of label. |
| 9 | `bronnen` | Het veld bron letterlijk, plus de website. |
| 10 | `zekerheid` | `hoog`: branche, type klant en omvang zijn alle drie duidelijk.<br>`middel`: één daarvan ontbreekt of is vaag, of de opmerking zegt dat de gegevens niet gecontroleerd zijn.<br>`laag`: twee of meer ontbreken. |
| 11 | `ontbrekende_informatie` | Welke ontbreken van: omvang, assortiment (vlees/kip), website, inkoopcontact. Anders `Geen`. |

**Codes voor `bedrijfstype`:**

| Code | Betekenis |
|---|---|
| `groothandel` | Voedingsgroothandel, cash & carry of foodservice-distributeur. *"Ook als het bedrijf daarnaast eigen winkels heeft."* |
| `vleeshandel` | Handel, import of distributie van vooral vlees of gevogelte. |
| `horeca_keten` | Meerdere restaurants, hotels, fastfoodvestigingen of cateringlocaties. |
| `horeca_los` | Eén restaurant, hotel of cateringbedrijf. |
| `retail_keten` | Supermarktketen of andere voedingswinkelketen. |
| `retail_los` | Eén voedingswinkel. |
| `voedingsindustrie` | Producent of verwerker van voedingsmiddelen. |
| `nonfood_klein_voedingsschap` | Voeding is een bijzaak, bijvoorbeeld drogisterij, parfumerie of tankstationshop. |
| `nonfood` | Geen voeding, bijvoorbeeld **sport**, kleding, fietsen, elektronica of bouwmarkt. |
| `onbekend` | Niet te bepalen uit de gegevens. |

## 4. Rekenregels (modules 7–11)

### Voorbereiding (module 7)

- `bt` = bedrijfstype, in kleine letters.
- `nL` en `nK` = aantal locaties en aantal klanten. Punten en spaties worden verwijderd. "Onbekend" of leeg wordt **−1**, wat "onbekend" betekent.
- `vlees`, `ink` en `kocl` zijn 1 bij "ja", anders 0.
- `land` = het landveld uit de **invoer** (niet van Claude), in kleine letters.

### Punten per criterium (module 8)

De waarde −1 betekent onbekend. Een onbekend criterium telt als 0 punten en kan het label beïnvloeden.

| Criterium | Max | Rekenregel |
|---|---|---|
| **Sectorfit** (pS) | 25 | groothandel, vleeshandel, horeca_keten, horeca_los = 25<br>retail_keten, retail_los, voedingsindustrie = 15<br>nonfood_klein_voedingsschap = 5<br>nonfood = 0<br>anders −1 |
| **Type afnemer** (pT) | 20 | groothandel = 20<br>vleeshandel, horeca_keten = 15<br>retail_keten, voedingsindustrie = 10<br>horeca_los, retail_los = 5<br>nonfood(_klein) = 0<br>anders −1 |
| **Schaal** (pSc = hoogste van sL en sK) | 20 | sL (locaties): ≥20 = 20, ≥5 = 14, ≥2 = 8, ≥1 = 3, anders −1<br>sK (klanten): >1000 = 20, ≥200 = 14, ≥50 = 8, ≥1 = 3, anders −1 |
| **Assortiment** (pA) | 15 | Vlees/kip/diepvries genoemd = 15.<br>Anders: vleeshandel 15; groothandel, retail_keten, retail_los, voedingsindustrie 10; horeca 6; nonfood 0; anders −1. |
| **Land** (pL) | 10 | EU-land = 10<br>Europees land buiten de EU = 5<br>ander land = 2<br>leeg = −1 |
| **Inkoopaanwijzing** (pI) | 10 | Concrete aanwijzing = 10.<br>Anders: groothandel, vleeshandel, horeca_keten, retail_keten 5; overig 0. |

**Landnamen.** De landenlijsten gebruiken **Nederlandse namen in kleine letters**: `belgië`, `verenigd koninkrijk` en zo verder. "Belgium" of "Belgie" zonder trema krijgt dus 2 punten. De app vraagt het opzoekonderdeel daarom om Nederlandse landnamen.

Landenlijsten:
- EU: Oostenrijk, België, Bulgarije, Kroatië, Cyprus, Tsjechië, Denemarken, Estland, Finland, Frankrijk, Duitsland, Griekenland, Hongarije, Ierland, Italië, Letland, Litouwen, Luxemburg, Malta, Nederland, Polen, Portugal, Roemenië, Slowakije, Slovenië, Spanje, Zweden.
- Europa buiten de EU: Verenigd Koninkrijk, Zwitserland, Noorwegen, IJsland, Liechtenstein, Servië, Bosnië en Herzegovina, Albanië, Noord-Macedonië, Montenegro, Moldavië, Oekraïne, Turkije, Kosovo.

### Knock-out (module 8)

`ko` = 1 als Claude `knock_out = ja` geeft, of als het bedrijfstype `nonfood` of `nonfood_klein_voedingsschap` is.

### Totaal, kernvelden, label en status (modules 9–11)

- `som` = max(0, pS) + max(0, pT) + max(0, pSc) + max(0, pA) + max(0, pL) + max(0, pI). Het maximum is **100**.
- `kern` = het aantal onbekende kernvelden, waarbij pS, pT en pSc de kernvelden zijn.
- **Score** = 0 bij een knock-out, anders `som`.
- **Label:**
  - knock-out → **KOUD**;
  - som ≥ 75 → **WARM**, behalve bij `kern` > 0 of schaal = 3: dan **TWIJFEL**;
  - som 50–74 → **TWIJFEL**;
  - som < 50 → **KOUD**.
- **Status:**
  - knock-out → OK;
  - `kern` > 0 → **AANVULLEN**;
  - anders OK.
- **Uitzondering.** Als Claude geen leesbare JSON geeft, loopt de foutroute: status **CONTROLEREN** en geen score.

### Aanbeveling (vaste teksten, module 5)

| Situatie | Aanbeveling |
|---|---|
| Knock-out | Niet opvolgen. |
| WARM | Binnen twee weken contact opnemen. |
| TWIJFEL met status AANVULLEN | Eerst aanvullen en opnieuw beoordelen. |
| TWIJFEL | De salesmedewerker beslist; eerst inkoopbehoefte navragen. |
| KOUD | Lage prioriteit. |

## 5. Hoe de onderbouwing tot stand komt

Module 5 schrijft per lead weg:
- status, label en score;
- knock-out en de reden daarvan;
- de deelscores, waarbij een negatieve waarde "Onbekend" wordt;
- zekerheid;
- de **onderbouwing van Claude**, bronnen en ontbrekende informatie;
- de aanbeveling, een toelichting en de datum.

De app toont dezelfde opbouw in de tabel **"Opbouw van de leadscore"**, met per criterium:
- de classificatie (van Claude);
- de rekenregel (vast);
- de punten;
- de onderbouwing.

## 6. Verbeteringen METRO en Sportisimo: wat ik in de prompt terugzie

Uit eerdere documentatie blijkt dat METRO en Sportisimo in sprint 6 aanleiding waren voor verbeteringen. In de huidige prompt staan drie regels die daar **lijken** bij te horen.

| Casus | Regel in de prompt | Mogelijk effect |
|---|---|---|
| METRO (cash & carry met eigen vestigingen) | `groothandel`: "Ook als het bedrijf daarnaast eigen winkels heeft." en bij `aantal_klanten`: "Tel eigen winkels hier niet mee." | Voorkomt indeling als `retail_keten`, en voorkomt dat vestigingen dubbel tellen als klanten. |
| Sportisimo (sportwinkelketen) | `nonfood` noemt expliciet "sport". `knock_out` = ja bij nonfood, en de regels maken nonfood altijd knock-out. | Score 0, label KOUD. |

**Nog te bevestigen door Justin:**
1. Klopt het dat deze regels de METRO- en Sportisimo-verbeteringen zijn?
2. Wat was de uitkomst vóór en na de verbetering?
3. Zijn er nog andere aanpassingen geweest die niet in de prompt of de regels staan, bijvoorbeeld in de sheet of in handmatige stappen?

Ik heb dit niet zelf vastgesteld en vul het niet aan.

## 7. Wat in de webhookkopie verandert, en wat niet

**Niet veranderd:**
- de Claude-prompt;
- het model;
- de rekenregels;
- de labels;
- de knock-outs;
- de aanbevelingen.

**Wel veranderd:**
- **Waar de invoer vandaan komt.** Een webhook (`lead.*`) vervangt de sheetrij.
- **Waar het resultaat heen gaat.** Een webhook-response vervangt de sheet.
- **Leeg land.** De app stuurt een leeg veld als `Onbekend`. Bij `land` moet module 7 dat weer leeg maken, anders geeft "onbekend" 2 punten in plaats van −1. Formule: `{{lower(trim(replace(1.lead.land; "Onbekend"; emptystring)))}}`. Daarmee blijft het gedrag gelijk aan sprint 6, waar een lege cel leeg bleef.
- **Extra profielvelden.** Bedrijfsomschrijving, assortiment en verkoopkanalen gaan, voorzien van een label, mee **in het veld opmerking**. Zo hoeft de prompt niet te veranderen. Dit levert Claude meer feitelijke informatie, wat de classificatie kan veranderen ten opzichte van sprint 6, waar die informatie handmatig in de sheet stond.
