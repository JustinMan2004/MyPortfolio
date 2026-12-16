# 04 – Make.com-koppeling: stap voor stap

> **Geen geheime waarden.** Deze handleiding bevat er geen. Sleutels zet je alleen in het bestand `sales-assistant/.env` op je eigen computer of server. Nooit in de chat, in documenten of in git.
>
> **Het bestaande scenario blijft ongewijzigd.** Je maakt een **kopie** (clone). "Leadbeoordelaar Jan Zandbergen v2 (sprint 6)" blijft als referentie bestaan.
>
> **Volledig model.** Zie `oorspronkelijk-scoringsmodel.md`.

## Hoe het straks werkt

1. In de app voeg je een bedrijf toe en klik je **Laten beoordelen**. Je ziet eerst welke gegevens worden verstuurd.
2. De **server** van de app stuurt per lead één verzoek naar een **webhook** in de Make-kopie.
3. In Make doet de **oorspronkelijke Claude-module** de classificatie, met dezelfde prompt en hetzelfde model.
4. Daarna rekenen de **oorspronkelijke rekenmodules (7–11)** de score, het label en de status uit.
5. Make stuurt de classificatie én zijn uitkomst direct terug (**Webhook response**).
6. De app rekent dezelfde regels na. Zijn de uitkomsten gelijk, dan krijgt de lead *Beoordeeld* en zie je de opbouw van de score. Zijn ze verschillend, dan krijgt de lead *Controle nodig*.

**Zolang de koppeling niet is ingesteld:**
- de app toont **"Beoordeling nog niet uitgevoerd"**;
- er verschijnt nooit een geschatte of willekeurige score.

## Wat de app naar Make stuurt (één lead per verzoek)

```json
{
  "requestId": "…",
  "rulesVersion": "S6-v2",
  "lead": {
    "id": "opaque-referentie",
    "bedrijfsnaam": "…", "branche": "…", "land": "…", "type_klant": "…",
    "omvang": "…", "website": "…", "opmerking": "…", "bron": "…"
  },
  "leads": [ { "...": "dezelfde lead nogmaals, voor compatibiliteit" } ]
}
```

**Header.** Het verzoek bevat de header `x-make-apikey`, met het geheim uit `MAKE_WEBHOOK_SECRET`.

**Lege velden** worden `"Onbekend"`.

**Nooit meegestuurd:** contactpersoon, e-mail, telefoon, notities, adres en plaats.

**Het veld `opmerking`** bevat ook de bedrijfsomschrijving, het assortiment en de verkoopkanalen, elk met een label ervoor. Zo hoeft de prompt niet te veranderen.

## Stand van zaken (16-12-2026)

Met jouw toestemming is de kopie in Make **aangemaakt** door Claude Code (via de Make-koppeling). Stap 1 t/m 6 hieronder zijn daarmee gedaan. Het originele scenario (ID 10275528) is **niet aangepast**.

- **Naam:** "Leadbeoordelaar v3 webhook (sprint 7) - kopie, origineel ongewijzigd" (scenario-ID 10359948).
- **Status:** staat **uit** en is **nooit gedraaid**.
- **Opbouw:**
  1. Custom webhook.
  2. Claude-module, met **dezelfde prompt, hetzelfde model en dezelfde max tokens** als v2.1. Alleen het blok `LEAD` wijst nu naar `1.lead.*`.
  3. Parse JSON, met dezelfde datastructuur.
  4. Router:
     - **JSON compleet:** de vijf rekenmodules, met de formules van v2.1 letterlijk overgenomen. Alleen de modulenummers zijn aangepast, en `land` is aangepast zoals in stap 5. Daarna *Transform to JSON* en een *Webhook response* met de body uit stap 6.
     - **JSON onvolledig:** een *Webhook response* zonder `make_result`. De app zet de lead dan op CONTROLEREN.
  5. Foutroutes: bij een fout in Claude, Parse JSON of de rekenregels volgt een *Webhook response* met `error`, daarna *Ignore*.

**Update (zelfde dag): AI-route voor de app.** Na de kopie is er een router toegevoegd direct na de webhook:
- **Route 1 – Leadbeoordeling** (filter: `lead.id` bestaat): de keten hierboven, ongewijzigd.
- **Route 2 – AI-hulp voor de app** (filter: `task` = `ai`): één Claude-module (Claude Haiku 5.5, ingebouwd in Make, max 8000 tokens) met als prompt `system` + `prompt` uit het verzoek, en een *Webhook response* met de tekst van Claude.

Hiermee werken **bedrijfsinformatie opzoeken** en **gespreksvoorbereiding** ook zonder eigen Anthropic-sleutel (`ANTHROPIC_API_KEY` leeg). Omdat de Claude-module in Make niet op internet kan zoeken, leest de app zelf de homepage en maximaal 3 relevante subpagina's van de bedrijfswebsite en stuurt die tekst mee. Zonder website vraagt de app Claude eerst om het webadres en gebruikt dat alleen als de site bereikbaar is; de gebruiker moet het resultaat dan extra controleren. Kosten: Make-operaties en Make-AI-tegoed per opdracht.

Gekozen model in route 2: **Claude Haiku 5.5**, omdat dat het enige Claude-model is dat Make niet als "Paid plans only" markeert, en omdat het oorspronkelijke scenario ook Haiku 5.5 gebruikt. Is je Make-abonnement betaald, dan kun je in de module een zwaarder model kiezen.

**Wat jij nog moet doen:**
- **Stap 2.3:** de API-sleutel op de webhook zetten. Dat doe je zelf in Make.
- **Stap 7:** `.env` invullen.
- **Stap 8:** de eerste test.

Het webhookadres staat in Make bij de eerste module. Het staat bewust niet in deze openbare repository.

## Stappen in Make (door jou uit te voeren, of door mij na jouw toestemming)

### Stap 1 – Kopie maken
1. Open in Make het scenario **Leadbeoordelaar Jan Zandbergen v2 (sprint 6)**.
2. Klik rechtsboven op **⋯** en dan op **Clone**.
3. Noem de kopie **"Leadbeoordelaar v3 webhook (sprint 7)"**.
4. Open daarna **alleen de kopie**.

### Stap 2 – Webhook als start
1. Verwijder in de kopie de startmodules die de sheet lezen en leegmaken ("Leads ophalen" en "Oude AI-resultaten wissen").
2. Klik op het lege startpunt en kies **Webhooks → Custom webhook**.
3. Klik **Add**, geef de webhook de naam `jz-sales-assistant`, en klik **Show advanced settings** → **API Key authentication** → **Add**. Kies zelf een lange willekeurige tekst als sleutel. Dit is het geheim dat straks in `.env` komt.
4. Bij **Data structure** laat je Make de structuur bepalen: klik **Redetermine data structure**. Doe daarna stap 7 van dit document ("Eerste test") één keer, zodat Make een voorbeeld ontvangt.
5. Kopieer het **webhookadres**: dat begint met `https://hook.eu2.make.com/…`. Dit adres gaat in `.env` als `MAKE_WEBHOOK_URL`.

### Stap 3 – Claude-module (module 3) koppelen aan de webhook
1. Open de Claude-module. **Laat het model, de max tokens en de hele prompttekst zoals ze zijn.**
2. Vervang alleen onderaan, in het blok `LEAD`, de sheetvelden `{{1.0}}` … `{{1.8}}` door de webhookvelden:

| In de prompt | Oud (sheet) | Nieuw (webhook) |
|---|---|---|
| id | `1.0` | `lead.id` |
| bedrijfsnaam | `1.1` | `lead.bedrijfsnaam` |
| branche | `1.2` | `lead.branche` |
| land | `1.3` | `lead.land` |
| type klant | `1.4` | `lead.type_klant` |
| omvang | `1.5` | `lead.omvang` |
| website | `1.6` | `lead.website` |
| opmerking | `1.7` | `lead.opmerking` |
| bron | `1.8` | `lead.bron` |

### Stap 4 – Parse JSON en foutroute
- Laat **Parse JSON** (module 4) en de bestaande foutroutes staan.

### Stap 5 – Rekenmodules 7–11
- Laat **alle formules** in de modules 7, 8, 9, 10 en 11 ongewijzigd.
- Pas in **module 7** alleen de variabele `land` aan. Die verwees naar de sheet (`1.3`) en wordt:

```
{{lower(trim(replace(1.lead.land; "Onbekend"; emptystring)))}}
```

Waarom: de app stuurt een leeg land als "Onbekend". In sprint 6 was een leeg land leeg, en dat gaf −1 (onbekend). Zonder deze aanpassing zou "onbekend" 2 punten krijgen.

### Stap 6 – Antwoord teruggeven in plaats van de sheet
1. Verwijder of ontkoppel de module die naar **Resultaten_S6** schrijft (module 5). Doe dit alleen in de kopie.
2. Voeg aan het eind toe: **Webhooks → Webhook response**.
   - **Status:** `200`.
   - **Custom headers:** `Content-Type` = `application/json`.
   - **Body:** vul in en koppel de velden zoals hieronder.

```json
{
  "id": "{{1.lead.id}}",
  "classification": {{3.textResponse}},
  "make_result": {
    "score": {{11.score}},
    "label": "{{11.label}}",
    "status": "{{11.status}}",
    "subscores": {
      "sectorfit": {{8.pS}},
      "typeAfnemer": {{8.pT}},
      "schaal": {{9.pSc}},
      "assortiment": {{8.pA}},
      "land": {{8.pL}},
      "inkoop": {{8.pI}}
    }
  }
}
```

**Toelichting bij de body:**
- `classification` mag de ruwe tekst van Claude zijn, of het geparste object. Kies in de mapper het **antwoordveld van de Claude-module**; de exacte naam van dat veld kan afwijken. Gebruik je het ruwe antwoord, zet het dan tussen aanhalingstekens als tekst. De app kan beide lezen.
- Een **negatieve deelscore** betekent onbekend. De app begrijpt −1, `"Onbekend"` en `null`.

3. **Foutroute.** Geef bij een fout in Claude of Parse JSON ook een **Webhook response**, met status `200` en deze body:
   ```json
   { "id": "{{1.lead.id}}", "error": "Classificatie mislukt: {{korte foutomschrijving}}" }
   ```
   De lead krijgt dan *Verwerking mislukt* en kan opnieuw worden verstuurd.

### Stap 7 – Instellingen in de app (`sales-assistant/.env`)
Open `.env` met Kladblok en vul in:

```
MAKE_WEBHOOK_URL=   (het webhookadres uit stap 2)
MAKE_WEBHOOK_SECRET=   (de API-sleutel uit stap 2)
```

Sla op en herstart de app: in de terminal **Ctrl+C**, en dan `npm.cmd run dev`.
- Links onder in de app staat nu **Make: gekoppeld**.
- `MAKE_CALLBACK_SECRET` en `PUBLIC_BASE_URL` zijn **niet** nodig zolang je de directe Webhook response gebruikt.

### Stap 8 – Eerste test (pas na jouw akkoord over kosten)
Elke beoordeling kost Make-operaties en een kleine hoeveelheid Claude-tokens op jouw Anthropic-account in Make.

1. Zet de kopie in Make **aan** (scheduling: *Immediately as data arrives*).
2. Voeg in de app **één** bedrijf toe, bijvoorbeeld een bekende groothandel, en klik **Laten beoordelen**.
3. Controleer in Make bij **History** van de kopie:
   - Komen alleen bedrijfsgegevens binnen, zonder contactpersoon, e-mail, telefoon of notities?
   - Gaf de Claude-module JSON terug?
4. Controleer in de app, tabblad **Leadbeoordeling**:
   - De tabel "Opbouw van de leadscore" is gevuld.
   - Onderaan staat **"Dit komt overeen"**: Make en de app rekenden hetzelfde.
5. Staat er **"Dit wijkt af"**, kijk dan of stap 5 of de mapping in stap 6 klopt.

## Problemen oplossen

| Melding in de app | Oorzaak | Oplossing |
|---|---|---|
| Beoordeling nog niet uitgevoerd: koppeling niet ingesteld | `.env` mist URL of geheim | Stap 7 |
| Make antwoordde met status 401 | API-sleutel klopt niet | De sleutel in Make en in `.env` moet gelijk zijn |
| Make gaf geen beoordeling terug | De Webhook response ontbreekt, of de kopie staat uit | Stap 6, en de kopie aanzetten |
| Make reageerde niet binnen 150 seconden | Make is traag of de kopie staat uit | Kopie aanzetten. Eventueel `MAKE_TIMEOUT_SECONDS` verhogen (Make wacht zelf maximaal 180 s) |
| Afwijking tussen Make en de app | Mapping of landveld afwijkend | Stap 5 en 6 nalopen |
| Controle nodig – AANVULLEN | Kerngegevens onbekend (sector, type of schaal) | Bedrijfsinformatie aanvullen of opzoeken, opnieuw beoordelen |

## Wat is getest en wat niet

- **Lokaal getest** met een **nagebootste** Make-webhook (`tests/api.test.ts` en `tests/fakeServices.ts`):
  - het geheim in de header;
  - alleen gefilterde velden en opaque ID's;
  - synchroon antwoord, callback, afwijking (ook per deelscore), ongeldige JSON, Make-fout en time-out;
  - het opnieuw versturen van alleen mislukte leads;
  - geen koppeling → *Beoordeling nog niet uitgevoerd*.

  De nagebootste webhook gebruikt een **testclassificatie zonder AI**. Die zegt dus niets over de kwaliteit van de echte beoordeling.
- **Niet getest:** een echte run van de Make-kopie. Daarvoor zijn nodig: de kopie, jouw sleutels in `.env` en jouw akkoord over de kosten. Status: **Nog niet uitgevoerd**.
