# Demo- en testbestanden

## testset-bestaande-bedrijven.csv (praktijktest sprint 7)
24 bestaande bedrijven uit verschillende branches en landen. Het bestand bevat **alleen de bedrijfsnaam en het land**, plus een kolom `dekking_testset`. Die kolom zegt waarom het bedrijf in de testset zit; de app negeert haar bij het importeren.

Wat er **niet** in staat:
- scores of labels;
- websites, omvang of andere bedrijfsgegevens;
- contactgegevens.

Die gegevens moeten via de app worden opgezocht (Claude met webzoekfunctie) en daarna gecontroleerd. De beoordeling moet via het echte Make-scenario lopen.

Gebruik:
1. Leads importeren → kies dit bestand → koppel `bedrijfsnaam` en `land`.
2. Selecteer de geïmporteerde leads → *Bedrijfsinformatie opzoeken*.
3. Controleer per lead het profiel. Bij "Meerdere bedrijven gevonden" kies je het juiste bedrijf.
4. *Laten beoordelen*. Dit kost Make-operaties en Claude-tokens: alleen na akkoord.

## voorbeeldleads.xlsx / voorbeeldleads.csv (importvoorbeeld)
Deze bestanden bevatten uitsluitend **fictieve** bedrijven. Ze laten alleen het importformaat en de foutafhandeling zien, zoals lege regels en dubbelen. Gebruik ze niet als testset, en niet voor beoordelingen die iets moeten zeggen.
