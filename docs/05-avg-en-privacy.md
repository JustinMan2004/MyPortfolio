# 05 – AVG en privacy

> **Geen juridisch advies en geen conformiteitsverklaring.** Dit document beschrijft de technische en organisatorische maatregelen in de app en de punten die Jan Zandbergen nog moet beoordelen. Er wordt **niet** gesteld dat de oplossing volledig AVG-conform is.
>
> **Over de bronnen.** De bronnen hieronder zijn op **16-12-2026** geraadpleegd via een zoekmachine. Gelezen zijn de titel, de URL en een samenvatting van de inhoud; de **volledige teksten zijn niet gelezen**. Conclusies die daarop steunen, hebben daarom de status **Nog te verifiëren**. De website van de Autoriteit Persoonsgegevens (autoriteitpersoonsgegevens.nl) kwam niet in de resultaten voor en is dus **niet** geraadpleegd. Rechtsorde.nl is niet geraadpleegd.

## Bronnenlijst (geraadpleegd 16-12-2026)
| # | Bron | URL |
|---|---|---|
| B1 | AVG, Verordening (EU) 2016/679, NL-tekst (EUR-Lex, ELI) | https://eur-lex.europa.eu/eli/reg/2016/679/oj/nld |
| B2 | AVG, artikel 22 (EUR-Lex) | https://eur-lex.europa.eu/eli/reg/2016/679/art_22/oj/nld |
| B3 | EDPB – gids voor het mkb: datalekken | https://www.edpb.europa.eu/sme/assess-the-risks/data-breaches_nl |
| B4 | AP-lijst van verwerkingen waarvoor een DPIA verplicht is (Staatscourant 2019, 64418) | https://zoek.officielebekendmakingen.nl/stcrt-2019-64418.pdf |
| B5 | Anthropic – Data Processing Addendum | https://www.anthropic.com/legal/data-processing-addendum |
| B6 | Anthropic – Commercial Terms | https://www.anthropic.com/legal/commercial-terms |
| B7 | Make – Terms and conditions (documentenoverzicht met DPA, juli 2023) | https://www.make.com/en/terms-and-conditions |
| B8 | Make – Technical and organizational measures | https://www.make.com/technical-and-organizational-measures.pdf |
| B9 | Make – Standard contractual clauses | https://www.make.com/standard-contractual-clauses.pdf |
| B10 | Supabase – Data Processing Addendum | https://supabase.com/legal/dpa |
| B11 | Supabase – GDPR-handleiding | https://supabase.com/docs/guides/security/gdpr |
| B12 | Render – Data Processing Addendum | https://render.com/dpa |

## 1. Doel van de verwerking
(a) Leads beoordelen en prioriteren, (b) verkoopgesprekken voorbereiden, (c) contacten, notities en vervolgacties beheren (licht CRM) voor de accountmanager(s) van Jan Zandbergen. De app heeft geen andere functies, zoals marketingmailingen of verrijking uit externe bronnen.

## 2. Categorieën van verwerkte gegevens
| Categorie | Voorbeelden | Naar AI? |
|---|---|---|
| Bedrijfsgegevens | Bedrijfsnaam, branche, land, type klant, omvang, website, opmerking, bron | Ja, na filtering |
| Beoordelingsgegevens | Classificatie, score, label, menselijke beoordeling met reden | Uitkomst alleen bij gespreksvoorbereiding |
| CRM-gegevens | Contactpersoon, functie, zakelijk e-mailadres, telefoon, interne notities, contactmomenten, vervolgacties | **Nooit** |
| Gebruikersgegevens | E-mailadres, naam en sessie van de accountmanager | Nee |

## 3. Mogelijke persoonsgegevens
- CRM-gegevens van contactpersonen bij prospects.
- Per ongeluk ingevoerde gegevens in vrije tekst (opmerking).
- De bedrijfsnaam van een eenmanszaak kan een natuurlijke persoon aanwijzen. Of en hoe vaak dit voorkomt in echte leadlijsten, is **Nog te verifiëren**.
- Gegevens van de gebruikers zelf.

## 4. Dataminimalisatie (technisch geborgd)
- **Allowlist per AI-doel** (`shared/privacy.ts`). CRM-velden staan in geen enkele allowlist (tests P1, P2).
- **Detectie** van e-mail, telefoon, IBAN, 9-cijferige nummers, profiel-URL's en namen met aanspreekvorm. Bij een vondst wordt niet verzonden tot de gebruiker heeft gecontroleerd, en ook daarna worden de gevonden stukken vervangen (P3–P5, P10).
- **Transparantievenster**: vóór elke verzending ziet de gebruiker exact wat er verstuurd wordt en wat nooit.
- **Opaque ID's** naar Make, ingekorte velden, geen CRM in prompts.
- Restrisico: een naam zonder aanspreekvorm wordt niet herkend (zie 18).

## 5. Doelbinding
De gegevens die naar AI gaan, worden alleen gebruikt voor de classificatie of de gespreksvoorbereiding. De prompts verbieden het verzinnen of toevoegen van gegevens. Of de externe diensten de gegevens voor eigen doelen gebruiken (bijvoorbeeld training), hangt af van hun voorwaarden. Volgens de samenvattingen van B5/B6 vallen API-gegevens onder de commerciële voorwaarden en de DPA: **Nog te verifiëren** in de volledige tekst.

## 6. Mogelijke rechtsgrond en benodigde beoordeling
Voor B2B-acquisitie ligt **gerechtvaardigd belang** (art. 6 lid 1 sub f AVG, B1) voor de hand. Dat vraagt een vastgelegde belangenafweging (doel, noodzaak, afweging) door Jan Zandbergen. **Nog te verifiëren / besluit van de organisatie.**

## 7. Bewaartermijnen
- In de app instelbaar (7–730 dagen, standaard 180). Daarna worden gespreksvoorbereidingen verwijderd en de bewaarde AI-invoer gewist (`purge()` in `server/app.ts`). Leads en CRM blijven tot de gebruiker ze verwijdert.
- Een termijn voor CRM-gegevens van niet-interessante leads moet Jan Zandbergen vaststellen. **Besluit nodig.**
- Bewaartermijnen bij Anthropic (API-logs) en Make (uitvoeringslogs): de zoekresultaten gaven **tegenstrijdige** termijnen uit niet-officiële bronnen. **Nog te verifiëren** in B5–B9. Stel in Make de bewaring van uitvoeringsgegevens zo kort mogelijk in.

## 8. Rechten van betrokkenen
Inzage en overdraagbaarheid: export per gebruiker (JSON) en export naar Excel. Rectificatie: gegevens zijn per lead te bewerken. Verwijdering: per lead, inclusief alle gekoppelde gegevens (F8), of alles (F10). Een procedure voor verzoeken van contactpersonen (wie handelt af, binnen welke termijn) moet Jan Zandbergen vastleggen. **Nog te verifiëren.**

## 9. Toegangsbeheer
- Persoonlijke accounts via Supabase Auth; zelf registreren is niet mogelijk (registratie uitschakelen in Supabase), eventueel extra beperkt met `ALLOWED_EMAILS`.
- De app slaat geen wachtwoorden op. Sessie in een ondertekende httpOnly-cookie (SameSite=strict, Secure in productie), maximaal 8 uur.
- Elke opvraging filtert op de eigenaar; een andere gebruiker krijgt "niet gevonden" (A3). Wijzigende verzoeken vereisen een app-header (CSRF, A2). Inlogpogingen zijn beperkt.
- De ontwikkel-login zonder wachtwoord wordt in productie geweigerd (A5).

## 10. Verwerkers en subverwerkers
| Partij | Vermoedelijke rol | Bron | Status |
|---|---|---|---|
| Anthropic (Claude API) | Verwerker | B5, B6 | Nog te verifiëren |
| Make (onderdeel van Celonis) | Verwerker; Claude is dan subverwerker in de keten | B7–B9 | Nog te verifiëren |
| Supabase (Auth) | Verwerker voor gebruikersaccounts | B10, B11 | Nog te verifiëren |
| Hosting, bijv. Render | Verwerker | B12 (subverwerkers volgens samenvatting op render.com/trust) | Nog te verifiëren |
| Google (sheet uit sprint 6) | Verwerker | Niet onderzocht; niet meer nodig in de nieuwe keten | Nog te verifiëren |
De lijsten van subverwerkers van elke partij moeten in de originele documenten worden bekeken.

## 11. Verwerkersovereenkomsten
Alle vier de partijen publiceren een DPA (B5, B7, B10, B12). Volgens een niet-officiële bron geldt de DPA van Make alleen voor betaalde abonnementen: **Nog te verifiëren**. Jan Zandbergen moet beoordelen of de standaard-DPA's volstaan en ze laten accepteren of ondertekenen. **Besluit en actie van de organisatie.**

## 12. Internationale gegevensdoorgifte
Anthropic, Make/Celonis, Supabase en Render zijn (deels) buiten de EER gevestigd. Make publiceert standaardcontractbepalingen (B9). Bij Supabase is de regio van het project te kiezen (B11). Welk doorgiftemechanisme per partij geldt, is **Nog te verifiëren**.

## 13. Gegevensopslag
- Eén gegevensbestand op de server (`DATA_DIR`), buiten git, met bestandsrechten 600.
- **Versleuteld opgeslagen** met AES-256-GCM als `DATA_ENCRYPTION_KEY` is ingesteld. Dat is verplicht in productie (tests S2–S4).
- Verzending: in productie alleen via HTTPS (Secure-cookies, https-eis voor de Make-webhook; de Claude API wordt via https aangeroepen). Het afdwingen van HTTPS hangt af van de hostingomgeving: **Nog te verifiëren** bij de uitrol.
- Back-up en herstel zijn nog niet ingericht (zie `15-opleverchecklist.md`).

## 14. Gebruik van AI-diensten
- Leadbeoordeling: Claude classificeert alleen; score en label komen uit vaste, controleerbare regels.
- Gespreksvoorbereiding: Claude maakt voorstellen. De app controleert achteraf (alleen artikelnummers uit de catalogus, geen productadvies bij knock-out). De prompt verbiedt het verzinnen van namen, prijzen, certificeringen en klantrelaties.
- Elke AI-uitkomst is herkenbaar als AI-inschatting. Er zijn geen gesimuleerde uitkomsten meer; zonder koppeling toont de app "Beoordeling nog niet uitgevoerd".
- **Opzoeken van bedrijfsinformatie** (Claude met webzoekfunctie): alleen bedrijfsnaam, website, land en plaats gaan naar Anthropic. Wat terugkomt, wordt gefilterd op persoonsgegevens en door de gebruiker gecontroleerd. De opdracht aan Claude verbiedt namen en persoonlijke contactgegevens van medewerkers.
- **Eenmanszaken.** Bij een eenmanszaak of vof kan de bedrijfsnaam een persoonsnaam zijn, en is bedrijfsinformatie dus mogelijk een persoonsgegeven. De app herkent een naam met aanspreekvorm. Een "kale" persoonsnaam als bedrijfsnaam herkent ze niet altijd: **Restrisico, beoordeling door de gebruiker**.
- **Herkomst van contactgegevens** wordt intern bijgehouden (openbaar, handmatig, import, voorbeeld). Voorbeeldcontactgegevens krijgen geen bel- of maillink, zodat niemand per ongeluk wordt benaderd.
- De indeling onder de EU AI-verordening is **Nog te verifiëren**.

## 15. Menselijke controle
De accountmanager keurt elke beoordeling goed, past hem aan of wijst hem af, met een verplichte reden bij aanpassen of afwijzen. De oorspronkelijke AI-uitkomst blijft apart bewaard (F5). De app neemt geen besluiten. Artikel 22 AVG (B2) gaat over besluiten die uitsluitend op geautomatiseerde verwerking berusten en rechtsgevolgen hebben voor natuurlijke personen. Dat lijkt hier niet aan de orde, maar is **Nog te verifiëren**.

## 16. Mogelijke noodzaak van een DPIA
De AP heeft een lijst gepubliceerd van verwerkingen waarvoor een DPIA verplicht is (B4, 2019; volgens een secundaire bron is die mogelijk herzien). Of deze verwerking daaronder valt, is **Nog te verifiëren**. Advies: voer een korte pre-DPIA uit, omdat er AI-diensten buiten de EER worden gebruikt.

## 17. Procedure bij een mogelijk datalek
Volgens de EDPB-gids (B3): een melding bij de toezichthouder zo snel mogelijk en uiterlijk binnen 72 uur na ontdekking, tenzij het lek waarschijnlijk geen risico oplevert; met een verklaring als het later wordt. Voorgestelde procedure:
1. Ontdekking melden aan Justin/beheerder en de privacyverantwoordelijke van Jan Zandbergen.
2. Lek beperken: sleutels roteren (`SESSION_SECRET`, `MAKE_*`, `ANTHROPIC_API_KEY`), toegang intrekken.
3. Vastleggen wat er is gebeurd, welke gegevens en hoeveel betrokkenen.
4. Jan Zandbergen beslist over een melding bij de AP en het informeren van betrokkenen.
5. Elk lek registreren.
Wie meldt namens Jan Zandbergen: **Nog te verifiëren / besluit nodig**.

## 18. Resterende risico's
| Risico | Maatregel | Restrisico |
|---|---|---|
| Naam zonder aanspreekvorm in vrije tekst gaat mee naar AI | Instructie in de UI, transparantievenster | Middel |
| Bewaring bij Make/Anthropic langer dan gewenst | Instellen en verifiëren | Onbekend (Nog te verifiëren) |
| Kwijtraken van `DATA_ENCRYPTION_KEY` betekent gegevensverlies | Sleutelbeheer, back-up | Middel |
| Exportbestanden met CRM-gegevens worden verspreid | CRM alleen na expliciete keuze, waarschuwing | Middel |
| xlsx-bibliotheek (0.18.5) met bekende kwetsbaarheden | Parsen alleen in de browser van de gebruiker, groottelimiet, server valideert opnieuw | Laag |
| Openbare repository | Geen echte gegevens, catalogus of geheimen in git | Laag |
| Opgezochte informatie bevat toch een persoon (bijv. eenmanszaak, eigenaar genoemd in omschrijving) | Redactie, instructie aan Claude, controle door gebruiker vóór opslaan | Middel |
| Lokale ontwikkelopslag met echte bedrijfsgegevens | Opslag versleuteld (sleutel wordt automatisch lokaal aangemaakt); `data/` en `.env` staan niet in git; geen echte persoonsgegevens invoeren | Laag |

## 19. Benodigde goedkeuring van Jan Zandbergen
Vóór gebruik met echte gegevens zijn nodig: (1) akkoord op het doel en de rechtsgrond, met een vastgelegde belangenafweging; (2) beoordeling en acceptatie van de verwerkersovereenkomsten (Anthropic, Make, Supabase, hosting); (3) een besluit over de pre-DPIA of DPIA; (4) bewaartermijnen; (5) de datalekprocedure; (6) wie toegang krijgt en wie beheert; (7) opname in het verwerkingsregister (voorzet in `06`); (8) toestemming voor het gebruik en de kosten van de externe diensten.
