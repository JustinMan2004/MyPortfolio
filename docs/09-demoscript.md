# 09 – Demoscript (ongeveer 10 minuten)

> **Correctie sprint 7 (na oplevering van deze versie).** De simulatiemodus, de vooraf ingevulde demobedrijven en gesimuleerde AI-antwoorden zijn uit de app verwijderd. De app werkt nu met echte bedrijven, de webhookkopie van het oorspronkelijke Make-scenario (`04-make-koppeling.md`, `oorspronkelijk-scoringsmodel.md`) en Claude voor opzoeken en voorbereiding. Passages hieronder over "simulatie" of "demodata" beschrijven de eerdere versie en gelden niet meer als bewijs.

**Voorbereiding:** app lokaal starten (`npm run dev` in `sales-assistant/`), inloggen, via Instellingen eerst *Demodata verwijderen* en daarna *Demodata laden*. Houd `demo/voorbeeldleads.csv` klaar. Alles werkt in **simulatiemodus**; zeg dat er hardop bij.

| # | Onderdeel (tijd) | Wat laat ik zien | Waar klik ik | Wat vertel ik (studententaal) | Criterium |
|---|---|---|---|---|---|
| 1 | Probleem en aanleiding (1 min) | Dashboard | – | "De accountmanager werkte met twee losse AI-hulpjes: een Make-scenario voor leadbeoordeling en een losse gespreksvoorbereider. Gegevens werden heen en weer gekopieerd. Nu zit alles in één app." | LU1 |
| 2 | Feedback sprint 6 (1 min) | Overeenstemmingskaart op het dashboard | Dashboard | "In sprint 6 was de overeenstemming 16 van 20 (80%). Dat is een historisch cijfer, geen nieuwe meting. Het doel is minimaal 85%. De nieuwe meting moet nog in de praktijktest gebeuren." | AC3.1 (doel) |
| 3 | Ontwerpkeuzes (1 min) | Leaddetail met gekleurde kaarten | Leads → D-01 | "Claude bepaalt alleen de kenmerken. De score komt uit vaste regels die je hier ziet. Feiten, AI en eigen beoordeling hebben elk een eigen kaart." | KC1.1, LU2 |
| 4 | Live demo (3 min) | Import → beoordelen → resultaat → voorbereiding → notitie en vervolgactie | Leads importeren → bestand kiezen → Controleren → importeren → *Geïmporteerde leads laten beoordelen* → privacyvenster → Versturen. Daarna Leads → *Voorbereiden* bij een warme lead → Voorbereiding maken. Daarna in de lead een notitie en vervolgactie toevoegen. | "Eén bestand, in één keer beoordeeld. Foute regels worden aangewezen. Vanuit de lijst heb je in twee klikken een gespreksvoorbereiding." | AC1.2 (gesimuleerd), AC1.3, KC1.2, KC1.3 |
| 5 | Privacy (1 min) | Transparantievenster bij D-17 met fictief telefoonnummer en e-mail | Leads → D-17 → Gesprek voorbereiden | "Voor elke verzending zie je precies wat naar AI gaat. Contactgegevens worden tegengehouden of weggepoetst. CRM-gegevens gaan nooit mee." | AC2.2, KC2.2 |
| 6 | Technische testresultaten (1 min) | `07-technisch-testverslag.md` | – | "64 automatische tests en een browsertest met 19 controles slagen. Een live Make-koppeling is niet getest." | AC2.2, KC2.3 |
| 7 | Praktijkvalidatie (1 min) | `08-praktijktest-accountmanager.md` | – | Alleen vertellen wat echt is uitgevoerd. Is de test nog niet gedaan, zeg dat dan. | AC3.1–KC3.3 |
| 8 | Beperkingen (30 s) | – | – | "Simulatie in plaats van live Make en Claude. Juridische punten moeten Jan Zandbergen nog beoordelen. Er is geen officiële huisstijl gebruikt." | Eerlijkheid |
| 9 | Vervolgstappen (30 s) | `15-opleverchecklist.md` | – | "Make live koppelen, de praktijktest doen, verwerkersovereenkomsten laten beoordelen en daarna een pilot met fictieve data." | LU5 |

**Terugvaloptie:** werkt de live demo niet, laat dan de schermafbeeldingen in `docs/screenshots/` zien.
