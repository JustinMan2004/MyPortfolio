# 14 – Acceptatiematrix

Regels bij deze matrix:
- Een knop is geen bewijs van een werkende workflow.
- Een gesimuleerde koppeling is geen bewijs van een productiekoppeling.
- Een technische privacymaatregel is geen juridische goedkeuring.
- Een feedbackformulier is geen bewijs van ontvangen feedback.

| ID | Criterium | Implementatie | Testmethode | Resultaat | Bewijslocatie | Status | Openstaande actie |
|---|---|---|---|---|---|---|---|
| AC1.1 | Professioneel, consistent ontwerp dat past bij de huisstijl van Jan Zandbergen | Eén ontwerpsysteem (kleuren, kaarten, badges), responsief | Schermafbeeldingen bekeken | Consistent; de officiële huisstijl was niet beschikbaar en is niet nagebootst | `docs/screenshots` | Voldoet gedeeltelijk | Huisstijlkleuren en logo van Jan Zandbergen ontvangen en in `src/index.css` zetten |
| AC1.2 | Volledige workflow vanuit één applicatie, zonder handmatige stappen in externe tools | Import → beoordeling (Make-adapter) → voorbereiding (Claude-adapter) → CRM | Tests F1–F10 en M1–M7 (nep-Make), rooktest | Werkt in simulatie en tegen een lokale nep-Make; live niet getest | `docs/07`, `docs/04` | Externe controle nodig | Make-scenario klonen volgens doc 04 en een live test met fictieve data uitvoeren |
| AC1.3 | ≥20 leads achter elkaar zonder gegevensverlies, met duidelijke foutmelding bij foute invoer | Bulkbeoordeling, idempotentie, importvalidatie | F2 (22 leads), F1, rooktest-import | 22 van 22 verwerkt; fout-, lege en dubbele regels herkend | `docs/07` FS06/FS10 | Voldoet aantoonbaar (in simulatie) | Herhalen met live Make |
| KC1.1 | Resultaten consistent en duidelijk; feiten en AI-inschattingen gescheiden | Aparte kaarten en labels, simulatielabel | Rooktest, schermafbeeldingen | Zichtbaar gescheiden | `docs/screenshots/06`, `07` | Voldoet aantoonbaar | Door de accountmanager laten bevestigen (praktijktest) |
| KC1.2 | Gespreksvoorbereiding vanuit het leadoverzicht in ≤3 klikken | Knop *Voorbereiden* in de rij | Rooktest | 2 klikken | `docs/screenshots/08`, `09`, `docs/07` FS22 | Voldoet aantoonbaar | – |
| KC1.3 | Koppeling tussen beide AI-oplossingen geeft alle benodigde gegevens correct door, zonder dubbelingen of ontbrekende gegevens | Voorbereiding gebruikt dezelfde lead en het beoordelingsresultaat; allowlist | G1–G6, F6, M1–M4 | Correct in tests | `docs/07` | Externe controle nodig | Live keten Make + Claude testen |
| AC2.1 | Volledige gegevensstroom in kaart; AVG-maatregelen onderbouwd met betrouwbare juridische bronnen, inclusief toepassing | Gegevensstroomschema, AVG-document | Documentanalyse | Stroom compleet; bronnen alleen via zoekresultaten bekeken | `docs/05`, `docs/06` | Voldoet gedeeltelijk | Bronnen volledig lezen; AP-website raadplegen |
| AC2.2 | ≥5 testscenario's voor privacy en toegangsbeveiliging, met gedocumenteerde resultaten | P1–P10, A1–A6, S1–S4 | Geautomatiseerde tests | Alle geslaagd | `docs/07` | Voldoet aantoonbaar | – |
| AC2.3 | API-sleutels niet zichtbaar in frontend of openbare code; versleuteld in transport en opslag; externe diensten beoordeeld op privacyvoorwaarden | Sleutels alleen op de server; AES-256-GCM-opslag; https naar externe diensten | A-tests, S1–S4, zoeken in de bundel | Sleutels niet in de frontend; opslag versleuteld; HTTPS naar de browser hangt af van de hosting; voorwaarden deels bekeken | `docs/05` §10–13, `docs/07` | Voldoet gedeeltelijk | HTTPS bij de uitrol controleren; DPA's volledig lezen |
| KC2.1 | Juridische onderbouwing met actuele, betrouwbare bronnen (AVG, AP) | EUR-Lex, EDPB, AP-lijst | – | AP-website niet geraadpleegd | `docs/05` | Voldoet gedeeltelijk | AP-bronnen toevoegen |
| KC2.2 | Geen privacytest stuurt onnodige persoonsgegevens naar externe AI | Allowlist, detectie, redactie | P1–P10 (simulatie, er gaat niets naar buiten) | Geen CRM of contactgegevens in de AI-invoer | `docs/07` | Voldoet aantoonbaar | – |
| KC2.3 | Maatregelen verifieerbaar, met concreet bewijs zonder gevoelige gegevens | Testverslag, schermafbeeldingen met fictieve data | – | Aanwezig | `docs/07`, `docs/screenshots` | Voldoet aantoonbaar | – |
| AC3.1 | Accountmanager beoordeelt ≥20 leads; vergelijking met AI; doel ≥85% overeenstemming | Overeenstemming in de app en op het dashboard | Praktijktest deel A | Niet uitgevoerd. Historisch (sprint 6): 16/20 = 80% | `docs/08` | Praktijktest nodig | Test uitvoeren |
| AC3.2 | Tijd met en zonder app gemeten en geanalyseerd | Protocol | Praktijktest deel B | Niet uitgevoerd | `docs/08` | Praktijktest nodig | Meting uitvoeren |
| AC3.3 | Feedback vastgelegd, ≥3 concrete verbeteringen verwerkt, duidelijke handleiding | Handleiding geschreven; feedbackformulier | Praktijktest deel C/E | Handleiding klaar; geen feedback ontvangen | `docs/10`, `docs/08` | Praktijktest nodig | Feedback verzamelen en 3 verbeteringen doorvoeren |
| KC3.1 | Accountmanager geeft gebruiksvriendelijkheid ≥7 op 1–10 | Vraag in de praktijktest | Praktijktest | Niet uitgevoerd | `docs/08` | Praktijktest nodig | – |
| KC3.2 | Praktijktest onder vergelijkbare omstandigheden | Voorwaarden beschreven | – | Niet uitgevoerd | `docs/08` deel B | Praktijktest nodig | – |
| KC3.3 | Handleiding in begrijpelijke taal; volledige workflow zonder extra uitleg | `docs/10` met schermafbeeldingen | Praktijktest | Niet getest met de gebruiker | `docs/10` | Praktijktest nodig | Laten volgen zonder hulp |
