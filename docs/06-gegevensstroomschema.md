# 06 – Gegevensstroomschema

```mermaid
flowchart TD
  U[Accountmanager] -->|xlsx/csv, in de browser gelezen| B[Browser]
  B -->|rijen + kolomkoppeling| S[Server Sales Assistant]
  S -->|opslaan per gebruiker| D[(Opslag: leads, CRM, beoordelingen,<br/>voorbereidingen, tijdlijn)]
  S -->|privacyfilter: allowlist + detectie + redactie| F{Persoonsgegevens<br/>gevonden?}
  F -->|ja| C[Controle nodig:<br/>gebruiker controleert eerst]
  C -->|bevestigd, gegevens vervangen| F2[Gefilterde bedrijfsgegevens]
  F -->|nee| F2
  F2 -->|leadbeoordeling: HTTPS + geheim| M[Make-webhook]
  M -->|bedrijfsgegevens| A[Claude API]
  A -->|classificatie JSON| M
  M -->|resultaat + requestId/itemRef| S
  S -->|vaste regels| D
  F2 -->|gespreksvoorbereiding + beoordelingsuitkomst| A2[Claude API]
  A2 -->|voorbereiding JSON| S
  D -. nooit naar AI .-> X[Contactpersoon, e-mail, telefoon,<br/>notities, contactmomenten, vervolgacties]
  S -->|inloggen| SB[Supabase Auth]
```

In **simulatiemodus** stoppen beide AI-stromen bij de server: er gaat niets naar Make of Claude.

## Verwerkingstabel

| Verwerking | Gegevens | Bron | Ontvanger | Doel | Bewaren | Maatregel |
|---|---|---|---|---|---|---|
| Import | Bedrijfsgegevens, CRM-velden | Bestand van gebruiker | Server (opslag, versleuteld met AES-256-GCM in productie) | Leadbeheer | Tot verwijdering door gebruiker | Validatie, formules niet uitgevoerd, max. 5 MB/1000 regels |
| Leadbeoordeling | Bedrijfsnaam, branche, land, type klant, omvang, website, opmerking (gefilterd), bron | Opslag | Make → Claude | Prioriteren | App: invoer tot bewaartermijn; extern: Nog te verifiëren | Allowlist, detectie, opaque ID, geheim, idempotentie |
| Resultaat | Classificatie, score, label | Make | Opslag | Prioriteren, overeenstemming meten | Tot verwijdering | Origineel onveranderlijk, review apart |
| Gespreksvoorbereiding | Bedrijfsvelden (gefilterd) + beoordelingsuitkomst | Opslag | Claude | Gesprek voorbereiden | Bewaartermijn (standaard 180 dagen) | Allowlist, geen CRM, controle op artikelnummers |
| CRM | Contactpersoon, functie, e-mail, telefoon, notities, contactmomenten, vervolgacties | Gebruiker | Alleen opslag | Relatiebeheer | Tot verwijdering | Nooit naar AI, alleen eigen account |
| Inloggen | E-mail, sessie | Gebruiker | Supabase Auth | Toegang | Sessie max. 8 uur | Geen wachtwoordopslag in de app |
| Export | Gekozen gegevens | Opslag | Gebruiker (bestand) | Inzage, overdracht | Verantwoordelijkheid gebruiker | CRM alleen na expliciete keuze, formule-injectie voorkomen |


**Opslag en transport.** De opslag op de server is versleuteld met AES-256-GCM als `DATA_ENCRYPTION_KEY` is ingesteld; in productie is dat verplicht (tests S1–S4). Externe aanroepen (Make, Claude, Supabase) gaan via https. De verbinding tussen browser en app is alleen versleuteld als de hosting HTTPS afdwingt: controleer dit bij de uitrol (zie `15-opleverchecklist.md`).
