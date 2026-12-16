# Opdracht: sprint 7 toevoegen aan mijn portfoliosite en online zetten

Voeg sprint 7 toe aan mijn portfoliosite (https://justin-man-portfolio.vercel.app) **op precies dezelfde manier als sprint 6**, en zet de site daarna online zoals je dat bij de vorige sprints hebt gedaan.

## Wat je moet doen
1. **Sprint 7 vervangen.** Vervang in de sprintgegevens het lege sprint 7-object (status "Gepland") door het object `sprint` hieronder.
2. **Stories toevoegen.** Voeg de 3 stories uit `stories` toe aan de lijst met stories (ids s7-us1 t/m s7-us3).
3. **Bewijsstukken toevoegen.** Voeg de 15 items uit `evidence` toe aan de bewijsbank.
4. **Bestanden plaatsen.** Download de 15 bestanden hieronder en zet ze in de map `public/bewijs/sprint-7/`, zodat ze bereikbaar zijn op `/bewijs/sprint-7/<bestandsnaam>`. Het zijn PDF's, PNG's en één xlsx.
5. **Niets anders wijzigen.** Laat sprint 1 t/m 6 en sprint 8 ongewijzigd. Bouw de site en zet hem online.
6. **Controleren.** Controleer na het online zetten:
   - Sprint 07 staat op "Voltooid".
   - De sprint 7-pagina toont 3 stories, 15 bewijsstukken, LU1 t/m LU5, feedback en reflectie.
   - Elke bewijslink opent zonder 404.
   - Daarna geef je mij de link.

## Belangrijk (eerlijkheid)
- De 8 schermafbeeldingen van de Sales Assistant komen uit een **testomgeving** met een fictief bedrijf en nagebootste AI-antwoorden. Dat staat in de beschrijving van elk item en moet zo blijven.
- Verander geen cijfers en voeg geen resultaten toe. Een geslaagde echte run van begin tot eind en de praktijktest met een accountmanager zijn **nog niet gedaan**. De 16/20 (80%) is de nulmeting uit sprint 6, geen nieuwe meting.

## Bestanden om te downloaden (openbare GitHub-links)
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/Verbeterverslag-sales-assistant-sprint-6-naar-7.pdf
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/Prompts-sprint-7-Justin-Man.pdf
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/Privacy-en-verantwoorde-AI-sprint-7.pdf
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/Testverslag-sales-assistant-sprint-7.pdf
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/Codefragmenten-sales-assistant-sprint-7.pdf
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/make-scenario-sales-assistant-sprint-7.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-opbouw-leadscore.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-wat-gaat-naar-ai.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-bedrijf-opzoeken-en-controleren.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-klantprofiel-overzicht.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-gespreksvoorbereiding.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-leadoverzicht.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-dashboard.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/sales-assistant-instellingen-koppelingen.png
- https://raw.githubusercontent.com/JustinMan2004/MyPortfolio/claude/keen-carson-6tlhpd/docs/portfolio/bewijs/sprint-7/Logboek-t-m-sprint-7-Justin-Man.xlsx

## Gegevens (zelfde formaat als sprint 6)
```json
{
  "sprint": {
    "number": 7,
    "title": "Sprint 7",
    "theme": "Professionele integratie: één Sales Assistant met echte koppelingen",
    "period": "December 2026",
    "summary": "De AI-leadbeoordelaar (Make + Claude) en de gespreksvoorbereider zijn samengevoegd tot één app voor een accountmanager. De leadbeoordeling gaat via een kopie van het eigen Make-model (Claude classificeert, vaste regels rekenen), de app rekent na en toont de opbouw van de score. Privacy is ingebouwd en getest. Een geslaagde echte run van begin tot eind en de praktijktest met een accountmanager staan nog open.",
    "focusAreas": [
      "Samenvoegen van twee AI-oplossingen",
      "Echte Make/Claude-koppeling i.p.v. simulatie",
      "Privacy by design",
      "Testen en eerlijke rapportage"
    ],
    "status": "Afgerond",
    "activities": [
      "Hoofdopdracht in 20 fases voor Claude Code geschreven",
      "Eerste versie afgekeurd (simulatie) en correctieopdracht geschreven",
      "Kopie van het Make-scenario met webhook gemaakt (origineel ongewijzigd)",
      "AI-route in Make toegevoegd zodat geen apart AI-tegoed nodig is",
      "Websitelezer en bot-controle-herkenning gebouwd",
      "81 geautomatiseerde tests, alle geslaagd",
      "Eerste echte Make-uitvoering geanalyseerd en fout opgelost"
    ],
    "feedback": [
      {
        "date": "",
        "from": "groep 1 show and grow",
        "feedback": "Vorige sprint kreeg ik als feedback dat mijn AI-oplossingen goed werkten, maar dat ik ze professioneler en praktischer inzetbaar moest maken. Daarom ben ik deze sprint aan de slag gegaan met het samenvoegen van beide oplossingen tot één gebruiksvriendelijke omgeving. Hierbij heb ik extra aandacht besteed aan privacy, betrouwbaarheid en het behoud van mijn bestaande beoordelingsmodel.",
        "action": "Ik ben aan de slag gegaan met het samenvoegen van beide AI-oplossingen, zodat de accountmanager vanuit één omgeving echte leads kan importeren, beoordelen en gesprekken kan voorbereiden. Hierbij heb ik extra aandacht besteed aan gebruiksvriendelijkheid en het veilig verwerken van bedrijfs- en contactgegevens."
      }
    ],
    "selfEvaluation": [
      {
        "code": "LU-1",
        "level": "-",
        "argument": "",
        "evidenceIds": [],
        "storyIds": []
      },
      {
        "code": "LU-2",
        "level": "-",
        "argument": "Ik heb mijn twee AI-oplossingen samengevoegd tot één app. Daarin kan ik leads importeren, ze laten beoordelen via mijn eigen Make-model, een gesprek voorbereiden en alles bijhouden. De app slaagt voor alle 81 tests, maar ik claim LU2 nog niet, omdat ik nog niet kan aantonen dat de oplossing in de praktijk werkt. Mijn enige echte test met Make en Claude liep vast op een foutje. Dat heb ik opgelost, maar ik heb nog geen test gedaan die van begin tot eind goed ging. Ook zijn er nog punten die niet helemaal goed werken: beveiligde websites kan de app niet lezen, en twintig leads achter elkaar heb ik nog niet getest. Ik wil de oplossing eerst volledig werkend hebben voordat ik een accountmanager van Jan Zandbergen laat testen. Daarom blijft de 80% uit sprint 6 voorlopig mijn nulmeting. In sprint 8 doe ik eerst een volledige echte test, en daarna laat ik Jan Zandbergen meekijken.",
        "evidenceIds": [
          "s7-verbeterverslag",
          "s7-testverslag",
          "s7-make",
          "s7-score",
          "s7-opzoeken",
          "s7-profiel",
          "s7-gesprek",
          "s7-leads",
          "s7-dashboard"
        ],
        "storyIds": [
          "s7-us1",
          "s7-us2",
          "s7-us3"
        ]
      },
      {
        "code": "LU-3",
        "level": "V",
        "argument": "Ik vind dat ik LU3 deze sprint voldoende heb laten zien. Na de feedback van vorige sprint heb ik privacy deze keer in de app zelf gebouwd, in plaats van het alleen op te schrijven. Er gaan alleen bedrijfsgegevens naar de AI. Namen, e-mailadressen, telefoonnummers en notities gaan er nooit heen, en als die toch in een tekst staan, haalt de app ze eruit. Voordat er iets naar de AI gaat, zie je precies wat er wordt verstuurd. Gegevens worden versleuteld opgeslagen en iedereen logt in met een eigen account. De AI bepaalt de score niet zelf, en een mens beslist altijd. Een bewuste keuze was dat ik de nep-AI-uitkomsten uit de app heb gehaald, omdat die er goed uitzagen maar niet eerlijk waren. Wat nog ontbreekt, is een nieuwe juridische check en een verwerkersovereenkomst voordat je de app echt kunt gebruiken.",
        "evidenceIds": [
          "s7-privacy",
          "s7-testverslag",
          "s7-naar-ai",
          "s7-opzoeken"
        ],
        "storyIds": [
          "s7-us1",
          "s7-us2",
          "s7-us3"
        ]
      },
      {
        "code": "LU-4",
        "level": "V",
        "argument": "Ik denk dat ik LU4 deze sprint voldoende heb laten zien. Ik heb Claude Code gebruikt om de app te bouwen. Dat deed ik met een opdracht in 20 fases en duidelijke regels, zoals niks verzinnen en niks \"werkend\" noemen wat niet getest is. In Make heb ik de Claude-module gebruikt. Toen een eigen Claude-sleutel geld bleek te kosten, heb ik ervoor gezorgd dat Claude via Make loopt, zodat ik geen extra tegoed hoef te kopen. Omdat Claude via Make niet zelf kan zoeken, leest de app eerst de website van het bedrijf, en Claude mag alleen die tekst gebruiken. Bij mijn eerste echte test zag ik dat Claude netjes \"niet gevonden\" zei bij een verkeerde website en niks verzon.",
        "evidenceIds": [
          "s7-prompts",
          "s7-code",
          "s7-make",
          "s7-instellingen"
        ],
        "storyIds": [
          "s7-us1",
          "s7-us2",
          "s7-us3"
        ]
      },
      {
        "code": "LU-5",
        "level": "V",
        "argument": "Ik denk dat ik LU5 deze sprint voldoende heb laten zien. Ik ben begonnen met de feedback van groep 1 en heb daar drie user stories van gemaakt. Toen ik de eerste versie zelf opstartte, zag ik dat de AI nog nagedaan werd met nepbedrijven. Daar was ik niet tevreden mee, dus heb ik zelf een nieuwe opdracht geschreven om het echt te laten werken. Ik heb ook zelf keuzes gemaakt: mijn originele Make-scenario blijft onaangeraakt, ik werk met een kopie en ik koop geen extra AI-tegoed. Make, de sleutels en de app heb ik stap voor stap zelf ingesteld, ook toen dat lastig was. Ik ben eerlijk over wat nog niet af is: de echte test van begin tot eind en de praktijktest met een accountmanager. Die pak ik op in sprint 8.",
        "evidenceIds": [
          "s7-verbeterverslag",
          "s7-prompts",
          "s7-logboek"
        ],
        "storyIds": [
          "s7-us1",
          "s7-us3"
        ]
      }
    ],
    "reflection": {
      "date": "",
      "learned": "Ik heb geleerd hoe ik twee bestaande AI-oplossingen kan samenbrengen en hoe belangrijk het is om te controleren of AI mijn oorspronkelijke beoordelingsmodel daadwerkelijk gebruikt.",
      "keep": "Ik blijf kritisch kijken naar wat Claude oplevert en houd bij het ontwikkelen rekening met de gebruiksvriendelijkheid en privacy van de accountmanager.",
      "change": "Ik wil de oplossing verder laten testen door een accountmanager om te achterhalen hoe bruikbaar deze in de praktijk is en welke verbeteringen nog nodig zijn."
    }
  },
  "stories": [
    {
      "id": "s7-us1",
      "sprintNumber": 7,
      "type": "User Story",
      "title": "Eén app: importeren, beoordelen en beheren",
      "description": "Als accountmanager van Jan Zandbergen wil ik vanuit één overzichtelijke applicatie mijn eigen leads kunnen importeren, beoordelen en beheren, zodat ik mijn verkoopactiviteiten efficiënter kan uitvoeren.",
      "acceptanceCriteria": [
        "Ik kan een eigen Excel- of CSV-bestand met leads uploaden en deze laten beoordelen door de AI-leadbeoordelaar.",
        "Ik kan vanuit het leadoverzicht per lead een gespreksvoorbereiding genereren en de onderbouwing van de leadbeoordeling bekijken.",
        "Ik kan per lead notities, contactmomenten, statussen en vervolgacties toevoegen, aanpassen en opslaan."
      ],
      "qualityCriteria": [
        "De resultaten van de leadbeoordeling worden consistent en overzichtelijk weergegeven, met een duidelijke scheiding tussen feiten en AI-inschattingen.",
        "De accountmanager kan vanuit het leadoverzicht binnen maximaal drie klikken een gespreksvoorbereiding starten.",
        "De koppeling tussen beide AI-oplossingen neemt alle benodigde gegevens correct over, zonder dubbele of ontbrekende informatie."
      ],
      "date": "Sprint 7",
      "linkedOutcomeIds": [
        2,
        4
      ],
      "tags": [
        "integratie",
        "Make",
        "CRM"
      ],
      "status": "Afgerond",
      "context": "Feedback uit sprint 6 en de Show & Grow: de AI-oplossingen werkten, maar moesten professioneler en praktischer inzetbaar worden. De leadbeoordelaar en de gespreksvoorbereider stonden nog los van elkaar.",
      "approachOrUserStory": "Met Claude Code een opdracht in 20 fases uitgevoerd. De eerste versie simuleerde de AI; die heb ik afgekeurd en met een correctieopdracht laten vervangen door echte koppelingen: een kopie van mijn Make-scenario (origineel ongewijzigd) en een AI-route via de ingebouwde Claude van Make.",
      "outcomeOrConclusion": "Eén app \"Jan Zandbergen | Sales Assistant\" voor importeren, beoordelen, gesprek voorbereiden en CRM. 81 van 81 geautomatiseerde tests slagen. Een geslaagde echte run van begin tot eind is nog niet aangetoond."
    },
    {
      "id": "s7-us2",
      "sprintNumber": 7,
      "type": "User Story",
      "title": "Veilig verwerken van klant- en bedrijfsgegevens",
      "description": "Als accountmanager van Jan Zandbergen wil ik dat mijn klant- en bedrijfsgegevens veilig worden verwerkt en opgeslagen, zodat ik de applicatie verantwoord kan gebruiken zonder vertrouwelijke informatie onnodig met externe AI-diensten te delen.",
      "acceptanceCriteria": [
        "De applicatie heeft een professionele en consistente vormgeving die aansluit bij de huisstijl van Jan Zandbergen.",
        "De volledige workflow is vanuit één applicatie te gebruiken zonder handmatige tussenstappen",
        "De applicatie verwerkt minimaal 20 leads achter elkaar zonder gegevensverlies en geeft bij foutieve invoer een duidelijke foutmelding."
      ],
      "qualityCriteria": [
        "De juridische onderbouwing is gebaseerd op actuele en betrouwbare bronnen, zoals de AVG en de Autoriteit Persoonsgegevens.",
        "In geen van de uitgevoerde privacytests worden onnodige persoonsgegevens doorgestuurd naar externe AI-diensten.",
        "De getroffen privacy- en beveiligingsmaatregelen zijn controleerbaar en voorzien van concreet bewijsmateriaal, zoals testresultaten en schermafbeeldingen zonder gevoelige gegevens."
      ],
      "date": "Sprint 7",
      "linkedOutcomeIds": [
        3
      ],
      "tags": [
        "privacy",
        "AVG",
        "beveiliging"
      ],
      "status": "Afgerond",
      "context": "Feedback uit sprint 6: meer aandacht voor privacy en ethiek, zoals waar gegevens worden opgeslagen en wat er naar AI gaat.",
      "approachOrUserStory": "Privacy in de app ingebouwd: allowlist per AI-doel, automatisch verwijderen van e-mail/telefoon/IBAN, overzicht van wat wel en nooit naar AI gaat, versleutelde opslag, inloggen per gebruiker en verwijderen/exporteren.",
      "outcomeOrConclusion": "Alle privacytests slagen (allowlist, redactie, toegang, versleuteling). Voor echt gebruik zijn nog een verwerkersovereenkomst en DPIA-afweging nodig."
    },
    {
      "id": "s7-us3",
      "sprintNumber": 7,
      "type": "User Story",
      "title": "Zelfstandig gebruiken en AI-resultaten controleren",
      "description": "Als accountmanager van Jan Zandbergen wil ik de applicatie zelfstandig kunnen gebruiken en de AI-resultaten kunnen controleren en aanpassen, zodat ik kan beoordelen of de applicatie daadwerkelijk waarde toevoegt aan mijn dagelijkse werkzaamheden.",
      "acceptanceCriteria": [
        "Ik kan alleen met een persoonlijk en geautoriseerd account toegang krijgen tot de applicatie en de voor mij bestemde gegevens.",
        "Persoonsgegevens en vertrouwelijke informatie die niet noodzakelijk zijn voor de AI-beoordeling worden niet doorgestuurd naar externe AI-diensten.",
        "Ik kan opgeslagen leads en bijbehorende persoonsgegevens bekijken, aanpassen en verwijderen."
      ],
      "qualityCriteria": [
        "De praktijktest wordt uitgevoerd onder vergelijkbare omstandigheden, zodat de resultaten met en zonder AI eerlijk met elkaar kunnen worden vergeleken.",
        "De gebruikershandleiding is geschreven in begrijpelijke taal en stelt de accountmanager in staat om zonder aanvullende uitleg de volledige workflow te doorlopen.",
        "De accountmanager heeft feedback gegeven op het geleverde product"
      ],
      "date": "Sprint 7",
      "linkedOutcomeIds": [
        3,
        5
      ],
      "tags": [
        "menselijke controle",
        "gebruik"
      ],
      "context": "Een accountmanager moet de AI-uitkomsten kunnen controleren en zelf de beslissing nemen. Ik heb in deze sprint geen toegang tot Jan Zandbergen.",
      "approachOrUserStory": "Menselijke beoordeling (goedkeuren, aanpassen met reden, afwijzen), zichtbare opbouw van de score, bronnen bij opgezochte gegevens en eerlijke meldingen als iets niet gevonden is.",
      "outcomeOrConclusion": "Controle en aanpassen werken in de app. De praktijktest met een accountmanager is nog niet uitgevoerd; 16/20 (80%) uit sprint 6 blijft de nulmeting."
    }
  ],
  "evidence": [
    {
      "id": "s7-verbeterverslag",
      "title": "Verbeterverslag Sales Assistant sprint 6 naar 7",
      "sprintNumber": 7,
      "type": "PDF",
      "whatMade": "Vergelijking van de twee losse oplossingen (sprint 6) met de samengevoegde app, inclusief wat nog open staat voor de Claude-koppeling.",
      "howMadeOrTech": "Opgesteld met Claude Code op basis van de code, tests en Make-configuratie; als PDF gegenereerd.",
      "learningOutcomeCodes": [
        "LU-2",
        "LU-5"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/Verbeterverslag-sales-assistant-sprint-6-naar-7.pdf",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-prompts",
      "title": "Prompts sprint 7",
      "sprintNumber": 7,
      "type": "PDF",
      "whatMade": "Mijn opdrachten aan Claude Code (hoofdopdracht, correctie, sturende prompts) en de prompts die de app zelf gebruikt.",
      "howMadeOrTech": "Uittreksels uit de werksessie en de broncode.",
      "learningOutcomeCodes": [
        "LU-4",
        "LU-5"
      ],
      "storyIds": [
        "s7-us1",
        "s7-us3"
      ],
      "url": "/bewijs/sprint-7/Prompts-sprint-7-Justin-Man.pdf",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-privacy",
      "title": "Privacy en verantwoorde AI sprint 7",
      "sprintNumber": 7,
      "type": "PDF",
      "whatMade": "Overzicht van de ingebouwde privacymaatregelen met de tests die ze controleren, en ethische afwegingen.",
      "howMadeOrTech": "Allowlist, redactie, versleutelde opslag, inloggen; gecontroleerd met geautomatiseerde tests.",
      "learningOutcomeCodes": [
        "LU-3"
      ],
      "storyIds": [
        "s7-us2"
      ],
      "url": "/bewijs/sprint-7/Privacy-en-verantwoorde-AI-sprint-7.pdf",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-testverslag",
      "title": "Testverslag Sales Assistant sprint 7",
      "sprintNumber": 7,
      "type": "PDF",
      "whatMade": "81 geautomatiseerde tests (alle geslaagd), de eerste echte Make-uitvoering en wat nog niet getest is.",
      "howMadeOrTech": "vitest, TypeScript-controle, Make-uitvoeringsgeschiedenis.",
      "learningOutcomeCodes": [
        "LU-2",
        "LU-3"
      ],
      "storyIds": [
        "s7-us1",
        "s7-us2"
      ],
      "url": "/bewijs/sprint-7/Testverslag-sales-assistant-sprint-7.pdf",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-code",
      "title": "Codefragmenten Sales Assistant",
      "sprintNumber": 7,
      "type": "PDF",
      "whatMade": "Rekenregels, privacyfilter, Claude via Make en de nacontrole van Make met uitleg.",
      "howMadeOrTech": "TypeScript (React, Express).",
      "learningOutcomeCodes": [
        "LU-4"
      ],
      "storyIds": [
        "s7-us1",
        "s7-us2"
      ],
      "url": "/bewijs/sprint-7/Codefragmenten-sales-assistant-sprint-7.pdf",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-make",
      "title": "Make-scenario sprint 7 (schema)",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Schema van de webhookkopie van de leadbeoordelaar met de nieuwe AI-route.",
      "howMadeOrTech": "Nagetekend uit de Make-configuratie; origineel scenario ongewijzigd.",
      "learningOutcomeCodes": [
        "LU-2",
        "LU-4"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/make-scenario-sales-assistant-sprint-7.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-score",
      "title": "Opbouw van de leadscore",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Per criterium de AI-classificatie, de vaste rekenregel en de punten. Testomgeving met nagebootste AI-antwoorden en fictief bedrijf.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-2"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-opbouw-leadscore.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-naar-ai",
      "title": "Wat gaat er naar de AI",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Venster dat vóór verzenden toont wat wel en nooit naar AI gaat. Testomgeving, fictieve gegevens.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-3"
      ],
      "storyIds": [
        "s7-us2"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-wat-gaat-naar-ai.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-opzoeken",
      "title": "Bedrijf opzoeken en controleren",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Openbare bedrijfsgegevens met bronnen, eerst controleren dan opslaan. Testomgeving met nagebootste testwebsite.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-2",
        "LU-3"
      ],
      "storyIds": [
        "s7-us1",
        "s7-us3"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-bedrijf-opzoeken-en-controleren.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-profiel",
      "title": "Klantprofiel",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Klantprofiel met bedrijfs-, commerciële en CRM-gegevens. Testomgeving.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-2"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-klantprofiel-overzicht.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-gesprek",
      "title": "Gespreksvoorbereiding",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Gespreksvoorbereiding op basis van de beoordeling. Testomgeving met nagebootste AI-antwoorden.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-2"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-gespreksvoorbereiding.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-leads",
      "title": "Leadoverzicht",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Leadoverzicht met status, score en label. Testomgeving.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-2"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-leadoverzicht.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-dashboard",
      "title": "Dashboard",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Dashboard met cijfers uit de opgeslagen gegevens. Testomgeving.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-2"
      ],
      "storyIds": [
        "s7-us1"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-dashboard.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-instellingen",
      "title": "Instellingen en koppelingen",
      "sprintNumber": 7,
      "type": "Afbeelding / screenshot",
      "whatMade": "Status van de Make- en Claude-koppeling zonder geheime waarden. Testomgeving.",
      "howMadeOrTech": "Playwright-schermafbeelding van de app.",
      "learningOutcomeCodes": [
        "LU-4"
      ],
      "storyIds": [
        "s7-us2"
      ],
      "url": "/bewijs/sprint-7/sales-assistant-instellingen-koppelingen.png",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    },
    {
      "id": "s7-logboek",
      "title": "Logboek t/m sprint 7",
      "sprintNumber": 7,
      "type": "Excel-bestand",
      "whatMade": "Logboek met planning, feedback, zelfevaluatie en reflectie van sprint 7.",
      "howMadeOrTech": "Excel.",
      "learningOutcomeCodes": [
        "LU-5"
      ],
      "storyIds": [],
      "url": "/bewijs/sprint-7/Logboek-t-m-sprint-7-Justin-Man.xlsx",
      "status": "Opgeleverd",
      "dateAdded": "2026-12-16"
    }
  ]
}
```
