# 04 – Make.com-koppeling: handleiding

> Deze handleiding bevat **geen** geheime waarden. Vul sleutels alleen in het `.env`-bestand op de server in, nooit in de chat, in documenten of in git.

## Hoe het werkt (in gewone taal)
1. In de app selecteer je leads en klik je **Laten beoordelen**. Je ziet eerst precies welke gegevens worden verstuurd.
2. De **server** van de app (niet je browser) stuurt de gefilterde bedrijfsgegevens naar een webhook in Make.
3. Make laat Claude elke lead **classificeren**, met dezelfde prompt als in sprint 6.
4. Make stuurt de classificatie terug. De app rekent de score uit met de **vaste regels**.
5. In de app staat daarna per lead: Beoordeeld, Controle nodig of Verwerking mislukt.

Zolang dit niet is ingesteld, draait de app in **simulatiemodus**. Je ziet dan overal het label "Simulatie", en er gaat niets naar Make of Claude.

## Huidige situatie
Het bestaande scenario "Leadbeoordelaar Jan Zandbergen v2 (sprint 6)" leest leads uit Google Sheets en schrijft het resultaat terug naar de sheet. Het heeft geen webhook. **Het bestaande scenario is niet gewijzigd.** Maak dus een **kopie**, zodat de sprint-6-versie als referentie blijft bestaan.

## Stappen (door Justin uit te voeren)
1. **Kopie maken** van het scenario in Make (Scenario → … → Clone). Noem de kopie bijvoorbeeld "Leadbeoordelaar v3 webhook (sprint 7)".
2. **Start vervangen**: verwijder de modules "Oude AI-resultaten wissen" en "Leads ophalen". Voeg als eerste module **Webhooks → Custom webhook** toe.
   - Voeg een **API key** toe aan de webhook (Make: *Add API key* bij de webhook), of controleer in een filter dat de header `x-make-apikey` gelijk is aan het afgesproken geheim. Dit geheim zet je op de server als `MAKE_WEBHOOK_SECRET`.
3. **Iterator** op `leads[]`. Elke lead bevat: `id`, `bedrijfsnaam`, `branche`, `land`, `type_klant`, `omvang`, `website`, `opmerking`, `bron`.
4. **Claude-module** ongewijzigd laten, maar de velden in de prompt koppelen aan de iterator in plaats van aan de sheetkolommen (A–I).
5. **Parse JSON** laten staan (inclusief de bestaande foutroutes).
6. **Resultaat teruggeven**, op een van twee manieren:
   - **A. Direct** (eenvoudigst, bij weinig leads): een **Array aggregator** en daarna **Webhooks → Webhook response** met status 200 en de body:
     ```json
     { "results": [ { "id": "<id uit de iterator>", "classification": { ...de JSON van Claude... } } ] }
     ```
   - **B. Via callback** (bij veel leads, langer dan 30 seconden): de webhook-response direct "Accepted" laten geven en na verwerking een **HTTP → Make a request** doen:
     - URL: de `callbackUrl` uit het verzoek (`<PUBLIC_BASE_URL>/api/integrations/make/callback`)
     - Methode POST, header `x-callback-secret` met het geheim uit `MAKE_CALLBACK_SECRET`
     - Body: `{ "requestId": "<requestId uit het verzoek>", "results": [ ... zoals hierboven ... ] }`
7. **Bij een fout** per lead: `{ "id": "...", "error": "korte omschrijving" }`. De lead krijgt dan *Verwerking mislukt* en kan met **Mislukte opnieuw** apart worden herhaald.
8. **Optioneel ter controle**: laat de rekenmodules (7–11) staan en stuur hun uitkomst mee als `"make_result": { "score": 85, "label": "WARM", "status": "OK" }`. De app vergelijkt die met haar eigen berekening en meldt elk verschil.
9. Zet in `.env` op de server: `ASSESSMENT_MODE=make`, `MAKE_WEBHOOK_URL` (https), `MAKE_WEBHOOK_SECRET`, `MAKE_CALLBACK_SECRET` en `PUBLIC_BASE_URL`. Herstart de app.
10. **Eerste test**: gebruik één fictieve lead uit `/demo/voorbeeldleads.csv`. Controleer in de geschiedenis van het Make-scenario dat **geen** contactpersoon, e-mail, telefoon of notitie binnenkomt.

## Wat is getest en wat niet
- **Lokaal getest** (`tests/api.test.ts`, M1–M7) met een **nagebootste** Make-webhook: geheime header, alleen gefilterde velden, opaque ID's, callback met fout en goed geheim, dubbele callback, synchroon antwoord, afwijking met Make, ongeldige JSON, Make-fout, alleen mislukte opnieuw, time-out.
- **Niet getest**: een echte Make-run. Daar is jouw toestemming voor nodig (kosten per run, en het wijzigen of klonen van een scenario). Status: *Externe controle nodig*.

## Kosten en risico's
- Elke beoordeling kost Make-operaties en Claude-tokens. De app voorkomt dubbele verzending (idempotentie), maar "Ook opnieuw beoordelen" kost wel opnieuw.
- Een gelekt webhookadres zonder API key kan misbruikt worden. Gebruik daarom altijd het geheim, en roteer het als je twijfelt.
