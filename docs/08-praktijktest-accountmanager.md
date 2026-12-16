# 08 – Praktijktest met de accountmanager

> In te vullen door Justin samen met de accountmanager. Hier staat **geen** feedback of uitkomst ingevuld: alleen de opzet.

Datum: ………… Deelnemer (functie): ………… Begeleider: Justin Man
Versie app: sprint 7 (commit: …………) · Modus: ☐ Simulatie ☐ Make + Claude

## 0. Alternatieve praktijktest (geen toegang tot Jan Zandbergen)

De student heeft geen contact met of toegang tot Jan Zandbergen. De onderdelen A–E hieronder kunnen daarom niet door een accountmanager van Jan Zandbergen worden uitgevoerd. Voorstel voor een vervangende test:

**Tester.** Een **onafhankelijke commerciële professional**, bijvoorbeeld:
- een accountmanager of inkoper in de foodservice of groothandel uit het eigen netwerk;
- of een docent met salesachtergrond.

De tester is geen medewerker van Jan Zandbergen en wordt ook nooit zo genoemd, niet in de documentatie en niet in het eindrapport.

**Opzet:**
1. **Testset.** `demo/testset-bestaande-bedrijven.csv`: 24 bestaande bedrijven, alleen naam en land, geen scores. Importeren, informatie laten opzoeken en controleren, en beoordelen via het echte Make-scenario. Dat laatste kan pas na de koppeling en jouw akkoord over de kosten.
2. **Blind oordeel.** De tester geeft per bedrijf zijn eigen label (WARM, TWIJFEL of KOUD), **voordat** hij de app-uitkomst ziet. Daarvoor krijgt hij alleen het opgezochte bedrijfsprofiel en de uitleg uit `oorspronkelijk-scoringsmodel.md` over wat Jan Zandbergen verkoopt.
3. **Vergelijking.** Daarna wordt het oordeel vergeleken met de uitkomst van de app. Elke afwijking wordt met reden vastgelegd in de app, via *Aanpassen* of *Afwijzen*.
4. **Twee resultaten, apart gerapporteerd:**
   - **technische consistentie:** rekende Make hetzelfde als de app, en volgen de punten de regels? Dit is objectief te meten;
   - **commerciële inschatting:** komt het label overeen met het oordeel van de tester? Dit is een indicatie, geen validatie door Jan Zandbergen.
5. **Tijd en gebruiksvriendelijkheid.** Delen B–D met deze tester uitvoeren, vermeld als "onafhankelijke tester".
6. **Rapportage.**
   - Gebruik nooit de formulering "door de accountmanager van Jan Zandbergen gevalideerd".
   - De historische 80% (sprint 6) blijft een nulmeting. Een nieuw percentage geldt alleen voor deze tester en deze testset.

**Wat ik niet doe.** Ik verzin geen feedback, scores of testresultaten. Alles hieronder blijft leeg tot de test echt is uitgevoerd.

## A. Betrouwbaarheid (overeenstemming)
Doel: minimaal **17 van 20 (85%)**. Historische nulmeting sprint 6: 16/20 (80%).
Werkwijze: laat de accountmanager per lead eerst **zonder** de AI-uitkomst te zien een label kiezen. Laat daarna de app beoordelen (via Make + Claude, niet in simulatie). Gebruik in de app "Goedkeuren" of "Aanpassen", zodat de overeenstemming ook in het dashboard wordt bijgehouden.

| # | Lead (bedrijfsnaam) | Label accountmanager | Label app | Score app | Overeen (ja/nee) | Toelichting bij verschil |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |
| 7 | | | | | | |
| 8 | | | | | | |
| 9 | | | | | | |
| 10 | | | | | | |
| 11 | | | | | | |
| 12 | | | | | | |
| 13 | | | | | | |
| 14 | | | | | | |
| 15 | | | | | | |
| 16 | | | | | | |
| 17 | | | | | | |
| 18 | | | | | | |
| 19 | | | | | | |
| 20 | | | | | | |
| | **Totaal overeen** | | | | **…/20 = …%** | |

## B. Tijdsbesparing
Voorwaarden voor een eerlijke vergelijking (KC3.2): dezelfde persoon, vergelijkbare leads (andere 20 leads voor de meting zonder app, of dezelfde na minimaal een week), dezelfde informatiebronnen, met een stopwatch, en zonder hulp tijdens de meting. Noteer de afwijkingen.

| Taak | Oude werkwijze (min) | Met de app (min) | Gemeten hoe? |
|---|---|---|---|
| 20 leads beoordelen | | | |
| 1 gesprek voorbereiden | | | |
| Vervolgacties van een week plannen | | | |

## C. Gebruiksvriendelijkheid (1 = helemaal oneens, 5 = helemaal eens)
| # | Stelling | Score | Opmerking |
|---|---|---|---|
| 1 | Ik kon zonder hulp leads importeren. | | |
| 2 | Het was duidelijk welke gegevens naar AI gaan. | | |
| 3 | Ik begreep waarom een lead WARM, TWIJFEL of KOUD is. | | |
| 4 | Het verschil tussen AI-inschatting en vaste regels was duidelijk. | | |
| 5 | Goedkeuren, aanpassen of afwijzen ging makkelijk. | | |
| 6 | De gespreksvoorbereiding is bruikbaar voor een echt gesprek. | | |
| 7 | Notities en vervolgacties vastleggen ging snel. | | |
| 8 | Ik vond snel terug wat ik vandaag moet doen. | | |
| 9 | De app voelt betrouwbaar en professioneel. | | |
| 10 | Ik zou de app in mijn werk willen gebruiken. | | |

**Eindcijfer gebruiksvriendelijkheid (1–10), door de accountmanager:** …… (doel KC3.1: minimaal 7)

## D. Observatie zelfstandig gebruik
Opdracht aan de deelnemer: "Importeer het bestand, laat de leads beoordelen, controleer er twee, bereid één gesprek voor en plan een vervolgactie." De begeleider helpt niet en noteert alleen.

| Stap | Zelfstandig gelukt (ja/nee) | Tijd | Waar liep de deelnemer vast? |
|---|---|---|---|
| Importeren | | | |
| Laten beoordelen | | | |
| Controleren (2 leads) | | | |
| Gesprek voorbereiden | | | |
| Vervolgactie plannen | | | |

## E. Feedback en verwerking
| # | Feedback (letterlijk) | Prioriteit (hoog/midden/laag) | Besluit Justin | Verwerkt in versie | Status |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

Doel AC3.3: minimaal drie concrete verbeterpunten verwerken en per punt vastleggen welke commit of versie het oplost.
