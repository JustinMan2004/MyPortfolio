# 10 – Gebruikershandleiding Sales Assistant

Deze handleiding is voor de accountmanager. Technische kennis is niet nodig.

- De afbeeldingen tonen de app **zonder koppelingen**, met één fictief voorbeeldbedrijf.
- Dit is een praktijkcase van een student en geen officieel product van Jan Zandbergen.

## 1. Inloggen
Open de app via het adres dat je van de beheerder hebt gekregen. Log in met je e-mailadres en wachtwoord. In de ontwikkelversie klik je op **Doorgaan als ontwikkelgebruiker**.

![Inloggen](screenshots/01-inloggen.png)

## 2. Dashboard
Het dashboard laat zien:
- het aantal leads, hoeveel daarvan beoordeeld zijn en hoeveel niet;
- de verdeling over WARM, TWIJFEL en KOUD;
- de meest interessante leads;
- open en te late vervolgacties;
- recent beoordeelde leads.

Links onderin zie je of de koppelingen met **Make** en **Claude** actief zijn.

![Dashboard leeg](screenshots/02-dashboard-leeg.png)

## 3. Een bedrijf toevoegen
1. Ga naar **Leads** en klik op **Bedrijf toevoegen**.
2. Vul de **naam** of de **website** in. Land en plaats helpen als dezelfde naam in meerdere landen bestaat.
3. Kies een van twee opties:
   - **Openbare informatie opzoeken**, als Claude gekoppeld is. De app zoekt op het web naar openbare bedrijfsgegevens en laat de bronnen zien. Vindt ze meerdere bedrijven met deze naam, dan kies je het juiste.
   - **Zelf invullen.**
4. **Controleer** alle gegevens en pas ze zo nodig aan. Klik daarna op **Klantprofiel opslaan**.

Elk bedrijf heeft één profiel. Staat het bedrijf er al, dan krijg je een link naar het bestaande profiel.

Is er te weinig informatie, dan meldt de app **"Onvoldoende informatie voor een betrouwbare beoordeling"** en zie je wat ontbreekt.

![Bedrijf toevoegen](screenshots/03-bedrijf-toevoegen.png)

## 4. Een lijst importeren (Excel of CSV)
1. Kies **Leads importeren** en dan je bestand (maximaal 5 MB en 1000 regels).
2. Koppel de kolommen. Alleen *Bedrijfsnaam* is verplicht.
3. Klik op **Controleren** en daarna op importeren. Foutieve, lege en dubbele regels worden niet geïmporteerd.
4. Na de import kun je **Bedrijfsinformatie opzoeken**. Een voortgangsbalk laat zien hoe ver het opzoeken is. Daarna kun je **Laten beoordelen**.

![Import](screenshots/10-import-stap1.png)

## 5. Het klantprofiel
Elk bedrijf heeft zes tabbladen:

| Tabblad | Wat je ziet |
|---|---|
| **Overzicht** | Openbare bedrijfsinformatie (met bronnen), het bedrijfsprofiel en de commerciële gegevens |
| **Leadbeoordeling** | De opbouw van de leadscore en jouw eigen beoordeling |
| **Gespreksvoorbereiding** | Bewaarde voorbereidingen, en een knop om een nieuwe te maken |
| **Contactgegevens** | Contactpersoon en algemene contactgegevens. Deze gaan **nooit** naar AI |
| **Notities en geschiedenis** | Notities, contactmomenten en alles wat er met de lead gebeurde |
| **Vervolgacties** | Geplande acties, open en afgerond |

![Klantprofiel](screenshots/04-klantprofiel-overzicht.png)

## 6. Laten beoordelen
1. Klik op **Laten beoordelen**. Het venster laat precies zien welke gegevens naar de leadbeoordelaar gaan.
2. De leadbeoordelaar in Make werkt zo:
   - **Claude** bepaalt wat voor bedrijf het is (de classificatie). Claude geeft zelf geen score.
   - De **vaste rekenregels** van de oorspronkelijke leadbeoordelaar berekenen de score (0–100) en het label.

Is de koppeling met Make nog niet ingesteld, dan zie je **"Beoordeling nog niet uitgevoerd"**. Er verschijnt dan nooit een geschatte of willekeurige score.

![Niet gekoppeld](screenshots/05-beoordelen-niet-gekoppeld.png)

## 7. De opbouw van de leadscore lezen
Op het tabblad **Leadbeoordeling** staat per criterium een regel. De criteria zijn: sectorfit, type afnemer, schaal, assortiment, land en inkoopaanwijzing. Per criterium zie je:
- de **vastgestelde classificatie**, door Claude (paars);
- de **toegepaste rekenregel**, vast (blauw);
- de **toegekende punten**;
- de **onderbouwing**.

Daaronder staan het totaal (maximaal 100), het label, eventuele knock-outs, de ontbrekende informatie, de bronnen en de datum.

De app rekent de uitkomst van Make na. Bij een verschil krijgt de lead **Controle nodig**.

Wat de labels betekenen:
- **WARM**: hoge prioriteit.
- **TWIJFEL**: jij beslist; vaak eerst aanvullen.
- **KOUD**: lage prioriteit of een knock-out.

![Leadbeoordeling](screenshots/06-leadbeoordeling-niet-uitgevoerd.png)

## 8. Beoordeling goedkeuren, aanpassen of afwijzen
Klik onder de opbouw op **Goedkeuren**, **Aanpassen** of **Afwijzen**. Bij aanpassen en afwijzen is een reden verplicht. De oorspronkelijke uitkomst blijft apart bewaard.

## 9. Gespreksvoorbereiding
Klik op **Gesprek voorbereiden**: in het leadoverzicht via **Voorbereiden**, of in het klantprofiel. Daarna klik je op **Voorbereiding maken**.

Claude gebruikt het klantprofiel en de leadbeoordeling, maar **geen** contactgegevens. De voorbereiding bevat:
- een bedrijfssamenvatting en waarom het bedrijf (niet) interessant is;
- een analyse van de beoordeling;
- mogelijke klantbehoeften en relevante productgroepen van Jan Zandbergen;
- kansen;
- het doel van het gesprek;
- openings- en verdiepende vragen;
- bezwaren met een mogelijke reactie;
- vervolgstappen.

Je kunt de voorbereiding bewerken, kopiëren, downloaden of afdrukken. Controleer alles zelf en doe geen toezeggingen over prijs, levertijd of certificering.

## 10. Contactgegevens, notities en vervolgacties
- **Contactgegevens.** Gebruik bij voorkeur algemene bedrijfsgegevens, zoals het receptienummer of info@. Voorbeeldgegevens krijgen geen bel- of maillink.
- **Notities en geschiedenis.** Kies *Notitie* of *Contactmoment*. Noteer liever een functie dan een naam.
- **Vervolgacties.** Vul een omschrijving en een datum in. Te late acties worden rood.

![Contactgegevens](screenshots/07-contactgegevens.png)

## 11. Leadoverzicht
De tabel toont per lead: naam, land, branche, score, classificatie, contact, commerciële status en volgende actie. Je kunt zoeken, sorteren en filteren.

Selecteer leads om ze in één keer op te zoeken, te beoordelen, te exporteren of te verwijderen.

![Leadoverzicht](screenshots/08-leadoverzicht.png)

## 12. Instellingen en privacy
In **Instellingen** zie je:
- welke koppelingen actief zijn;
- welke gegevens naar welke AI gaan;
- de bewaartermijn.

Je kunt hier ook al je gegevens exporteren of verwijderen.

![Instellingen](screenshots/09-instellingen-koppelingen.png)

## 13. Veelvoorkomende problemen
| Probleem | Oplossing |
|---|---|
| "Beoordeling nog niet uitgevoerd" | De Make-koppeling is niet ingesteld. Zie `04-make-koppeling.md`. |
| Knop "Openbare informatie opzoeken" ontbreekt | De Claude-koppeling is niet ingesteld. Vul de gegevens zelf in. |
| "Meerdere bedrijven gevonden" | Kies het juiste bedrijf, of vul de website of het land in. |
| "Verwerking mislukt" | Klik in **Leads** op **Mislukte opnieuw**. |
| "Controle nodig – AANVULLEN" | Er ontbreken kerngegevens. Vul ze aan of zoek ze op, en beoordeel opnieuw. |
| "Afwijking tussen Make en de app" | Laat de beheerder de Make-kopie controleren (`04`, stap 5 en 6). |
| Verzending geblokkeerd door de privacycontrole | Haal contactgegevens uit de bedrijfsvelden. |

![Help](screenshots/11-help.png)

## 14. Mobiel en uitloggen
Op de telefoon open je het menu met de knop linksboven. Uitloggen doe je links onderin.

![Mobiel](screenshots/12-mobiel-leads.png)
