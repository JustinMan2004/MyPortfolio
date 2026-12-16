# 15 – Opleverchecklist

> **Correctie sprint 7 (na oplevering van deze versie).** De simulatiemodus, de vooraf ingevulde demobedrijven en gesimuleerde AI-antwoorden zijn uit de app verwijderd. De app werkt nu met echte bedrijven, de webhookkopie van het oorspronkelijke Make-scenario (`04-make-koppeling.md`, `oorspronkelijk-scoringsmodel.md`) en Claude voor opzoeken en voorbereiding. Passages hieronder over "simulatie" of "demodata" beschrijven de eerdere versie en gelden niet meer als bewijs.

Status: ☐ = nog doen, ☑ = gedaan (alleen aangevinkt wat aantoonbaar is gedaan).

## Niveau 1 – Lokale demo
- ☑ App lokaal te starten, tests groen (`docs/07`)
- ☑ Alleen fictieve data, simulatiemodus duidelijk gelabeld
- ☐ Demo geoefend door de student (`docs/09`)

## Niveau 2 – Pilot met fictieve data
- ☐ **Goedkeuring opdrachtgever** voor de pilot
- ☐ **Beheer externe accounts:** wie is eigenaar van de Make-, Anthropic- en Supabase-accounts en van de hosting (bij voorkeur Jan Zandbergen, niet de student)
- ☐ Make-scenario gekloond en gekoppeld volgens `docs/04`; live test met fictieve leads
- ☐ Claude-modus aan met een eigen API-sleutel op de server (nooit in git of chat)
- ☐ **Gebruikersbeheer:** Supabase-project, registratie uit, accounts aangemaakt, `ALLOWED_EMAILS`
- ☐ **Opslag:** hosting met persistente schijf; `DATA_ENCRYPTION_KEY` en `SESSION_SECRET` ingesteld; HTTPS gecontroleerd
- ☐ **Mogelijke gebruikskosten** in kaart: Make (operaties), Anthropic (tokens), hosting, Supabase. Bedragen niet ingevuld: opzoeken bij de leveranciers
- ☐ Praktijktest volgens `docs/08`

## Niveau 3 – Pilot met echte bedrijfsdata
- ☐ **Privacybeoordeling** door Jan Zandbergen: rechtsgrond, belangenafweging, pre-DPIA (`docs/05` §6, §16)
- ☐ **Leveranciersvoorwaarden** volledig gelezen (B5–B12)
- ☐ **Verwerkersovereenkomsten** geaccepteerd of ondertekend
- ☐ **Bewaartermijnen** vastgesteld, ook in Make
- ☐ **Back-up/herstel:** versleutelde back-up van het gegevensbestand en de sleutel apart bewaard; hersteltest gedaan
- ☐ Datalekprocedure vastgesteld
- ☐ Productcatalogus lokaal geplaatst (niet in git)

## Niveau 4 – Productie
- ☐ **Monitoring:** foutmeldingen en storingen van Make en Claude worden gezien
- ☐ **Onderhoud:** updates van afhankelijkheden (let op xlsx); aanpassingen in scoringsregels met nieuw versienummer
- ☐ **Verantwoordelijkheden** belegd: eigenaar, beheerder, privacycontact
- ☐ Opslag mogelijk naar een database met back-ups
- ☐ Toegang en rechten periodiek nagelopen
- ☐ Formele acceptatie door Jan Zandbergen
