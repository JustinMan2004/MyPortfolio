# 10 – Gebruikershandleiding Sales Assistant

Voor de accountmanager. Er is geen technische kennis nodig. De afbeeldingen tonen **fictieve** demogegevens.

## 1. Inloggen
Open de app via het adres dat je van de beheerder hebt gekregen. Vul je e-mailadres en wachtwoord in en klik op **Inloggen**. Zelf een account aanmaken kan niet; vraag dit aan de beheerder. (In de ontwikkelversie staat er de knop **Doorgaan als ontwikkelgebruiker**.)
![Inloggen](screenshots/01-inloggen.png)

## 2. Dashboard begrijpen
Het dashboard laat zien hoeveel leads er zijn, per label (WARM, TWIJFEL, KOUD) en per status. Daarnaast zie je wat aandacht nodig heeft (bijvoorbeeld *Controle nodig* of *Verwerking mislukt*), welke vervolgacties vandaag of te laat zijn, en hoe vaak jij het met de AI eens was. Klik op een tegel om de bijbehorende leads te zien.
![Dashboard](screenshots/03-dashboard.png)

## 3. Leadlijst importeren
1. Klik links op **Leads importeren**.
2. Download eventueel het **Excel-sjabloon** of **CSV-sjabloon** en vul het in.
3. Kies je bestand (Excel of CSV, maximaal 5 MB en 1000 regels).
4. Controleer bij *Kolommen koppelen* of elke kolom bij het juiste veld staat. Alleen *Bedrijfsnaam* is verplicht.
5. Klik op **Controleren** en daarna op importeren.

![Stap 1](screenshots/10-import-stap1.png)
![Kolommen koppelen](screenshots/11-import-kolommen.png)

## 4. Foutieve import corrigeren
Na *Controleren* krijgt elke regel een status: **geldig**, **waarschuwing**, **fout**, **leeg** of **dubbel**. Foutregels en lege regels worden niet geïmporteerd. Dubbele regels worden alleen geïmporteerd als je dat aanvinkt. Pas het bestand aan (bijvoorbeeld een ontbrekende bedrijfsnaam), klik op **Ander bestand** en importeer opnieuw. Klopt de koppeling van de kolommen niet, klik dan op **Koppeling aanpassen**.
![Controle](screenshots/12-import-controle.png)

## 5. Beoordeling starten
Na de import klik je op **Geïmporteerde leads laten beoordelen**. Of: ga naar **Leads**, vink leads aan en klik op **Laten beoordelen**. Er opent een venster dat precies laat zien wat er naar de AI gaat. Klik op **Versturen voor beoordeling**. Tijdens de verwerking staat de status op *In behandeling*. Is er iets mislukt, klik dan op **Mislukte opnieuw**.
![Transparantie](screenshots/05-transparantie-privacycontrole.png)

## 6. Resultaten interpreteren
- **WARM**: hoge score, waarschijnlijk interessant. Neem snel contact op.
- **TWIJFEL**: eerst aanvullen of controleren.
- **KOUD**: lage score of een knock-out, zoals een concurrent of een te kleine afnemer.
- **Regelstatus** OK / AANVULLEN / CONTROLEREN zegt of er genoeg informatie was.
In de tabel *Vaste scoringsregels* zie je per regel hoeveel punten er zijn gegeven en waarom.
![Leadoverzicht](screenshots/04-leadoverzicht.png)

## 7. Feiten vs. AI-inschattingen
Op de detailpagina van een lead heeft elk soort informatie een eigen kaart:
- **Aangeleverde informatie** = feiten uit jouw bestand.
- **AI-inschatting** = wat de AI denkt. Dit kan fout zijn.
- **Vaste scoringsregels** = de rekensom.
- **Menselijke beoordeling** = jouw oordeel.
- **Contact (CRM)** = jouw eigen gegevens, die nooit naar AI gaan.
Een grijs label **Simulatie** betekent dat er geen echte AI is gebruikt.
![Leaddetail](screenshots/06-leaddetail.png)

## 8. Beoordeling aanpassen
Klik in de kaart *Menselijke beoordeling* op **Goedkeuren**, **Aanpassen** of **Afwijzen**. Bij aanpassen of afwijzen vul je een reden in en klik je op **Vastleggen**. De oorspronkelijke AI-uitkomst blijft bewaard. Jouw oordeel telt mee in de overeenstemming op het dashboard.
![Menselijke controle](screenshots/07-menselijke-controle-en-crm.png)

## 9. Gespreksvoorbereiding genereren
Klik in het leadoverzicht bij een lead op **Voorbereiden**, of in de lead op **Gesprek voorbereiden**. Controleer wat er naar de AI gaat en klik op **Voorbereiding maken**. Je kunt de voorbereiding **Bewerken**, **Kopiëren**, **Downloaden** of **Afdrukken / PDF**. Alle voorbereidingen staan ook onder **Gespreksvoorbereiding** in het menu. Controleer productadvies altijd zelf.
![Voorbereiding](screenshots/09-gespreksvoorbereiding.png)

## 10. Notities toevoegen
In de lead kies je onder *Contact (CRM)* **Notitie** of **Contactmoment**, typ de tekst en klik op **Toevoegen**. Noteer liever een functie ("inkoper") dan een naam.

## 11. Vervolgactie plannen
In de lead vul je bij *Vervolgactie* een omschrijving en een datum in en klik je op **Plannen**. Onder **Vervolgacties** in het menu zie je alle open acties. Acties die te laat zijn, worden rood gemarkeerd. Vink een actie af als die klaar is.
![Vervolgacties](screenshots/13-vervolgacties.png)

## 12. Gegevens wijzigen/verwijderen
- Wijzigen: in de lead klik je op **Bewerken**.
- Eén of meer leads verwijderen: vink ze aan in **Leads**, klik op **Verwijderen** en daarna op **Definitief verwijderen**. Daarmee worden ook de notities, voorbereidingen en vervolgacties van die lead verwijderd.
- Alles van jezelf: kies in **Instellingen** *Alles exporteren (JSON)* of *Alles verwijderen*.

## 13. Verantwoord omgaan met vertrouwelijke gegevens
- Zet geen namen, telefoonnummers of e-mailadressen in het veld *Opmerking*. Die horen in *Contact (CRM)*.
- Lees het venster *Wat gaat er naar AI?* voordat je verstuurt.
- Exporteer CRM-gegevens alleen als het nodig is, en bewaar exportbestanden niet op gedeelde plekken.
- Log uit op een gedeelde computer.
- Denk je dat er iets is uitgelekt? Meld het direct aan je leidinggevende of de privacyverantwoordelijke.
![Instellingen](screenshots/14-instellingen-privacy.png)

## 14. Veelvoorkomende problemen
| Probleem | Oplossing |
|---|---|
| "Verwerking mislukt" | Klik in **Leads** op **Mislukte opnieuw**. Blijft het mislukken, meld het dan aan de beheerder. |
| Status blijft "In behandeling" | Wacht een paar minuten. Na de ingestelde tijd wordt de status vanzelf *Verwerking mislukt*. |
| "Controle nodig" | De AI-uitkomst was onvolledig of week af. Beoordeel de lead zelf. |
| Import geeft fouten | Zie stap 4. Controleer of de kolom *Bedrijfsnaam* gevuld is. |
| Verzending geblokkeerd door privacycontrole | Verwijder de contactgegevens uit *Opmerking* of bevestig bewust dat ze weggelaten mogen worden. |
| Geen productadvies | Er is geen productcatalogus ingesteld, of de lead is een knock-out. |
| Uitgelogd | De sessie verloopt na maximaal 8 uur. Log opnieuw in. |
Kijk ook op de pagina **Help** in de app.
![Help](screenshots/15-help.png)

## 15. Uitloggen
Klik links onderin op **Uitloggen**. Op de telefoon open je eerst het menu.
![Mobiel](screenshots/16-mobiel-dashboard.png)
