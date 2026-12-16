"""Maakt de HTML-bronnen van het sprint 7-bewijs (worden daarna met Playwright naar PDF/PNG gezet).

Gebruik: python3 scripts/portfolio-docs.py <uitvoermap-html>
Bevat geen geheime waarden, geen webhook-URL en geen persoonsgegevens.
"""
import html
import pathlib
import sys

OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parent.parent

CSS = """
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
body { font-family: 'Inter', 'Segoe UI', Arial, sans-serif; color: #0f1f3a; font-size: 10.5pt; line-height: 1.5; }
h1 { font-size: 21pt; margin: 0 0 2mm; color: #0b2447; }
h2 { font-size: 14pt; color: #0b2447; border-bottom: 2px solid #1f7a4d; padding-bottom: 1mm; margin: 7mm 0 3mm; break-after: avoid; }
h3 { font-size: 11.5pt; color: #0b2447; margin: 5mm 0 2mm; break-after: avoid; }
.sub { color: #4a5b78; margin-bottom: 5mm; }
.meta { display: flex; gap: 6mm; flex-wrap: wrap; font-size: 9pt; color: #4a5b78; border-top: 1px solid #d5dce8; border-bottom: 1px solid #d5dce8; padding: 2mm 0; margin-bottom: 5mm; }
table { width: 100%; border-collapse: collapse; margin: 2mm 0 4mm; font-size: 9.5pt; }
th, td { border: 1px solid #d5dce8; padding: 1.6mm 2mm; vertical-align: top; text-align: left; }
th { background: #0b2447; color: #fff; font-weight: 600; }
tr { break-inside: avoid; }
.note { background: #fff7e6; border-left: 4px solid #d99000; padding: 2.5mm 3mm; margin: 3mm 0; break-inside: avoid; }
.ok { background: #eaf6ef; border-left: 4px solid #1f7a4d; padding: 2.5mm 3mm; margin: 3mm 0; break-inside: avoid; }
.todo { background: #fdecec; border-left: 4px solid #b42318; padding: 2.5mm 3mm; margin: 3mm 0; break-inside: avoid; }
pre { background: #0f1f3a; color: #e8eef8; padding: 3mm; border-radius: 2mm; font-size: 7.8pt; line-height: 1.4; white-space: pre-wrap; word-break: break-word; break-inside: auto; }
code { font-family: 'JetBrains Mono', Consolas, monospace; font-size: 8.8pt; }
.prompt { background: #f2f5fa; border: 1px solid #d5dce8; padding: 3mm; border-radius: 2mm; white-space: pre-wrap; font-size: 9pt; margin: 2mm 0 4mm; }
.tag { display: inline-block; background: #e6ecf5; color: #0b2447; border-radius: 2mm; padding: 0 2mm; font-size: 8.5pt; margin-right: 1mm; }
img.shot { width: 100%; border: 1px solid #d5dce8; border-radius: 2mm; margin: 2mm 0 1mm; }
.cap { font-size: 8.5pt; color: #4a5b78; margin-bottom: 4mm; }
ul { margin: 1mm 0 3mm; padding-left: 6mm; }
li { margin-bottom: 1mm; }
.foot { margin-top: 8mm; font-size: 8.5pt; color: #4a5b78; border-top: 1px solid #d5dce8; padding-top: 2mm; }
"""

META = '<div class="meta"><span>Justin Man</span><span>Minor Futureproof met AI</span><span>Sprint 7</span><span>Praktijkcase Jan Zandbergen (geen officieel product)</span><span>16 december 2026</span></div>'


def page(title, sub, body):
    return f"""<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>{html.escape(title)}</title><style>{CSS}</style></head>
<body><h1>{html.escape(title)}</h1><div class="sub">{sub}</div>{META}{body}
<div class="foot">Gemaakt met Claude Code als programmeerhulp. Alle cijfers in dit document zijn gecontroleerd in de code, de testuitvoer of de Make-uitvoeringsgeschiedenis. Er staan geen sleutels, webhookadressen of persoonsgegevens in.</div></body></html>"""


def esc(s):
    return html.escape(s)


def src(path, start, end):
    lines = (ROOT / path).read_text(encoding='utf-8').splitlines()
    return esc('\n'.join(lines[start - 1:end]))


def shot(name, cap):
    return f'<img class="shot" src="file://{ROOT.parent}/docs/portfolio/bewijs/sprint-7/{name}"><div class="cap">{cap}</div>'


# ---------------------------------------------------------------- Make-schema (PNG)
MAKE_SCHEMA = """<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><style>
body{margin:0;font-family:'Inter','Segoe UI',Arial,sans-serif;background:#f4f6fa;color:#0f1f3a}
.wrap{padding:28px 32px;width:1500px}
h1{font-size:24px;margin:0 0 4px;color:#0b2447}.s{color:#4a5b78;margin-bottom:20px;font-size:14px}
.row{display:flex;align-items:center;gap:10px;margin:10px 0}
.m{background:#fff;border:2px solid #0b2447;border-radius:14px;padding:10px 12px;min-width:150px;font-size:13px;text-align:center}
.m b{display:block;font-size:14px}.m small{color:#4a5b78}
.ai{border-color:#7c3aed;background:#f5f0ff}.rule{border-color:#1f7a4d;background:#eaf6ef}.resp{border-color:#0b5cad;background:#e8f1fb}.err{border-color:#b42318;background:#fdecec}
.arr{font-size:22px;color:#4a5b78}
.lane{border:1px dashed #9aa8bf;border-radius:16px;padding:12px 14px;margin:14px 0;background:#fff}
.lt{font-weight:700;color:#0b2447;margin-bottom:4px}.lf{font-size:12px;color:#4a5b78;margin-bottom:6px}
.leg{display:flex;gap:18px;font-size:13px;margin-top:14px}.leg span{display:flex;align-items:center;gap:6px}.d{width:14px;height:14px;border-radius:4px;border:2px solid}
</style></head><body><div class="wrap">
<h1>Make-scenario "Leadbeoordelaar v3 webhook (sprint 7)": kopie van het origineel</h1>
<div class="s">Nagetekend uit de werkelijke scenarioconfiguratie (moduulnummers zoals in Make). Het originele sprint 6-scenario is niet gewijzigd. Geen geheime waarden of webhookadres getoond.</div>
<div class="row"><div class="m"><b>1 · Webhook</b><small>Sales Assistant-app<br>API-sleutel in header</small></div><div class="arr">→</div><div class="m"><b>22 · Router</b><small>"Soort verzoek"</small></div></div>
<div class="lane"><div class="lt">Route A: Leadbeoordeling (filter: lead.id bestaat). Werkwijze uit sprint 6, ongewijzigd</div>
<div class="lf">Claude classificeert alleen; de score komt uit vaste rekenregels (versie S6-v2)</div>
<div class="row"><div class="m ai"><b>2 · Claude</b><small>oorspronkelijke prompt v2.1<br>alleen classificatie</small></div><div class="arr">→</div>
<div class="m"><b>4 · Parse JSON</b><small>controle op geldige uitvoer</small></div><div class="arr">→</div>
<div class="m"><b>7 · Router</b><small>JSON compleet?</small></div><div class="arr">→</div>
<div class="m rule"><b>9 · 11 · 13 · 14 · 15</b><small>vaste rekenregels<br>deelscores → score → label</small></div><div class="arr">→</div>
<div class="m resp"><b>16 → 17 · Antwoord</b><small>classificatie + score<br>+ deelscores naar app</small></div></div>
<div class="row"><div class="m err"><b>3/5 · 6/8 · 18-21</b><small>foutroutes: nette foutmelding<br>i.p.v. een verzonnen score</small></div><div class="m resp"><b>10 → 12 · Antwoord</b><small>JSON onvolledig:<br>"Controle nodig", geen score</small></div></div></div>
<div class="lane"><div class="lt">Route B: AI-taak (filter: task = "ai"). Nieuw in sprint 7</div>
<div class="lf">Bedrijf opzoeken en gespreksvoorbereiding via de ingebouwde Claude van Make, zonder aparte Anthropic-sleutel of extra tegoed</div>
<div class="row"><div class="m ai"><b>23 · Claude</b><small>systeeminstructie + opdracht<br>uit de app (alleen bedrijfsgegevens)</small></div><div class="arr">→</div>
<div class="m resp"><b>24 · Antwoord</b><small>tekst terug naar app<br>(status 200)</small></div><div class="arr"> </div>
<div class="m err"><b>25 → 26 · Fout</b><small>status 502: app toont<br>"Claude gaf geen antwoord"</small></div></div></div>
<div class="leg"><span><i class="d" style="border-color:#7c3aed;background:#f5f0ff"></i>AI (Claude)</span><span><i class="d" style="border-color:#1f7a4d;background:#eaf6ef"></i>vaste regels</span><span><i class="d" style="border-color:#0b5cad;background:#e8f1fb"></i>antwoord naar app</span><span><i class="d" style="border-color:#b42318;background:#fdecec"></i>foutafhandeling</span></div>
</div></body></html>"""
(OUT / 'make-schema.html').write_text(MAKE_SCHEMA, encoding='utf-8')

# ---------------------------------------------------------------- 1. Verbeterverslag
verbeter = f"""
<h2>1. Waar ik vandaan kwam (sprint 6)</h2>
<p>Aan het eind van sprint 6 had ik twee losse AI-oplossingen voor de praktijkcase Jan Zandbergen:</p>
<table><tr><th style="width:22%">Oplossing</th><th>Hoe het werkte</th><th style="width:32%">Beperking</th></tr>
<tr><td><b>AI-leadbeoordelaar</b></td><td>Make.com-scenario. Leads kwamen uit Google Sheets. Claude classificeerde het bedrijf en vaste rekenregels in Make maakten er een score (0-100) en een label WARM / TWIJFEL / KOUD van.</td><td>Werkte alleen vanuit een spreadsheet. Een accountmanager moest zelf de sheet vullen en de uitkomsten teruglezen.</td></tr>
<tr><td><b>Gespreksvoorbereider</b></td><td>Losse webpagina met een lichte CRM (lijst, gesprekskaart, notities, status, export).</td><td>Losstaand van de leadbeoordelaar. De beoordeling moest met de hand worden overgenomen.</td></tr></table>
<p>Uit de sprint 6-meting kwam een overeenstemming van <b>16 van de 20 leads (80%)</b> tussen AI en een accountmanager. Dat is een <b>historische nulmeting</b> en geen nieuwe meting uit sprint 7.</p>

<h2>2. Eerste versie in sprint 7, en waarom ik die heb afgekeurd</h2>
<p>Ik heb Claude Code eerst een grote opdracht in 20 fases gegeven: één app met dashboard, import, leadoverzicht, gespreksvoorbereiding, CRM, inloggen, privacy en tests (zie het promptdocument). De eerste versie zag er goed uit, maar toen ik hem zelf startte zag ik:</p>
<ul><li>er stonden <b>fictieve demo-leads</b> in en de leadbeoordeling was <b>nagebootst</b> (geen echte Make en geen echte Claude);</li>
<li>daardoor kon ik niet zien of mijn eigen beoordelingsmodel echt werd gebruikt.</li></ul>
<p>Ik heb daarom een correctieopdracht geschreven ("BELANGRIJKE CORRECTIE"): stop met simuleren, gebruik echte bedrijven, echte AI en mijn oorspronkelijke Make-model, en maak de rekensom zichtbaar.</p>

<h2>3. Wat er nu anders is</h2>
<table><tr><th style="width:24%">Onderdeel</th><th style="width:38%">Eerst</th><th>Nu (sprint 7)</th></tr>
<tr><td>Aantal tools</td><td>Twee losse oplossingen</td><td>Eén app "Jan Zandbergen | Sales Assistant": leads importeren → beoordelen → gesprek voorbereiden → CRM</td></tr>
<tr><td>Leadbeoordeling</td><td>In de eerste app-versie nagebootst</td><td>Via een <b>kopie</b> van mijn eigen Make-scenario: Claude classificeert, vaste regels (S6-v2) rekenen. De app rekent dezelfde regels na en meldt elk verschil als "Controle nodig".</td></tr>
<tr><td>Uitleg van de score</td><td>Alleen een getal en label</td><td>Tabel "Opbouw van de leadscore": per criterium de classificatie, de rekenregel en de punten.</td></tr>
<tr><td>Bedrijfsgegevens</td><td>Met de hand intypen</td><td>Bedrijf opzoeken: de app leest de openbare website (maximaal 4 pagina's), Claude vat samen met bronvermelding, en de gebruiker controleert alles vóór het opslaan.</td></tr>
<tr><td>Claude-toegang</td><td>Eigen Anthropic API-sleutel nodig (kost tegoed)</td><td>Zonder sleutel via een tweede route in Make met de ingebouwde Claude van Make. Een eigen sleutel blijft mogelijk.</td></tr>
<tr><td>Testdata</td><td>Fictieve demoleads in de app</td><td>Geen demo- of simulatiefuncties meer in de app (test N3 controleert dit). Nagebootste antwoorden bestaan alleen nog in de geautomatiseerde tests.</td></tr>
<tr><td>Privacy</td><td>Filter in de losse tool</td><td>Centrale allowlist per AI-doel, automatische verwijdering van e-mail, telefoon en IBAN, versleutelde opslag, inloggen per gebruiker (zie privacydocument)</td></tr>
<tr><td>Beveiligde websites</td><td>n.v.t.</td><td>Een bot-controle of captcha wordt herkend: dan "niet gevonden" in plaats van gokken</td></tr></table>

<h2>4. Make-scenario</h2>
<p>Het originele sprint 6-scenario heb ik <b>niet aangepast</b>. Ik heb een kopie gemaakt met een webhook in plaats van Google Sheets. In die kopie staat de Claude-prompt van de leadbeoordelaar woord voor woord, en ook de rekenregels zijn hetzelfde. Er is één route bij gekomen voor de andere AI-taken.</p>
<img class="shot" src="make-schema.png"><div class="cap">Schema van het Make-scenario (sprint 7), nagetekend uit de configuratie.</div>

<h2>5. Resultaat in beeld</h2>
<div class="note">De schermafbeeldingen hieronder komen uit de <b>testomgeving</b>: fictieve bedrijfsnaam ("Fictief Testbedrijf"), een nagebootste testwebsite en nagebootste AI-antwoorden (zichtbaar aan het woord "SIMULATIE" in de onderbouwing). Zo laat ik zien hoe de schermen werken zonder echte persoonsgegevens te gebruiken. Het zijn <b>geen</b> resultaten van een echte AI-beoordeling.</div>
{shot('sales-assistant-opbouw-leadscore.png', 'Opbouw van de leadscore: classificatie, vaste rekenregel en punten per criterium, plus de controle Make ↔ app.')}
{shot('sales-assistant-wat-gaat-naar-ai.png', 'Vóór het versturen ziet de gebruiker wat er naar de AI gaat en wat nooit. Persoonsgegevens in vrije tekst zijn al vervangen.')}

<h2>6. Wat er nog moet gebeuren met de Claude-koppeling</h2>
<table><tr><th style="width:34%">Punt</th><th>Status op 16 december 2026</th></tr>
<tr><td>Make-kopie met AI-route</td><td>Aangemaakt en actief. Structuur gecontroleerd via de Make-configuratie.</td></tr>
<tr><td>Eerste echte uitvoering</td><td>Eén echte uitvoering (16-12, 18:54). Door een typfout (slogro.nl) kwam er een beveiligingspagina terug. Claude antwoordde terecht "niet gevonden" en verzon niets. De laatste Make-stap faalde daarna op een lege extra header. <b>Opgelost</b> door die header te verwijderen.</td></tr>
<tr><td>Geslaagde echte end-to-end-run</td><td class="todo"><b>Nog niet aangetoond.</b> Volgende stap: in de app één echt bedrijf opzoeken (juist gespeld), laten beoordelen en een gesprek voorbereiden. Daarna de Make-geschiedenis vastleggen als bewijs.</td></tr>
<tr><td>Praktijktest met een accountmanager</td><td class="todo">Niet uitgevoerd. Ik heb in deze sprint geen toegang tot Jan Zandbergen. De vragenlijst en het testplan liggen klaar (docs 08).</td></tr>
<tr><td>Webzoeken</td><td>Via Make zoekt Claude niet zelf op internet. De app leest de bedrijfswebsite zelf en geeft die tekst mee. Met een eigen Anthropic-sleutel kan Claude wel zoeken, maar daarvoor is tegoed nodig.</td></tr>
<tr><td>Sleutelbeheer</td><td>De Make-API-sleutel is tijdens het werken in een chat terechtgekomen. Ik vervang hem in de Make-keychain en in mijn lokale .env-bestand.</td></tr></table>
"""
(OUT / 'verbeterverslag.html').write_text(page('Verbeterverslag Sales Assistant: sprint 6 naar sprint 7', 'Van twee losse AI-oplossingen naar één app met echte koppelingen', verbeter), encoding='utf-8')

# ---------------------------------------------------------------- 2. Prompts
p1 = (pathlib.Path(sys.argv[2]).read_text(encoding='utf-8') if len(sys.argv) > 2 else '')
p21 = (pathlib.Path(sys.argv[3]).read_text(encoding='utf-8') if len(sys.argv) > 3 else '')


def excerpt(t, n):
    t = t.strip()
    return esc(t[:n] + ('\n\n[…ingekort; volledige opdracht is ' + str(len(t)) + ' tekens…]' if len(t) > n else ''))


def headings(t):
    return ''.join(f'<li>{esc(l.lstrip("# ").strip())}</li>' for l in t.splitlines() if l.startswith('# ') and 'PROJECT' not in l)


prompts = f"""
<h2>1. Mijn opdrachten aan Claude Code</h2>
<p>Ik werk met Claude Code als ontwikkelhulp. Ik schrijf de opdracht en de randvoorwaarden. Claude Code bouwt, test en documenteert. Daarna controleer ik zelf of het klopt.</p>
<h3>Prompt 1: Hoofdopdracht sprint 7 (± {len(p1)//1000}k tekens, 20 fases)</h3>
<p>Opbouw: rol, achtergrond (mijn twee oplossingen), hoofddoel, werkafspraken en daarna de fases:</p>
<ul style="columns:2;font-size:9pt">{headings(p1)}</ul>
<div class="prompt">{excerpt(p1, 2600)}</div>
<h3>Veiligheidsregels die ik in de prompt heb gezet</h3>
<ul><li>Gebruik geen echte persoonsgegevens tijdens de ontwikkeling.</li><li>Gebruik geen echte API-sleutels in de broncode en toon geen geheime waarden.</li>
<li>Wijzig geen bestaande Make-scenario's zonder toestemming. Publiceer niets en maak geen betaalde diensten aan zonder toestemming.</li>
<li>Claim nooit dat iets werkt wanneer je dit niet hebt gecontroleerd. Verzin geen testresultaten, feedback of juridische conclusies.</li>
<li>Presenteer een gesimuleerde koppeling nooit als een werkende productiekoppeling.</li></ul>

<h3>Prompt 2: Correctie na de eerste versie</h3>
<p>Na het bekijken van de eerste versie zag ik nagebootste beoordelingen en fictieve leads. Ik schreef daarom een correctieopdracht:</p>
<ul style="columns:2;font-size:9pt">{''.join(f'<li>{esc(l.lstrip("# ").strip())}</li>' for l in p21.splitlines() if l.startswith('## '))}</ul>
<div class="prompt">{excerpt(p21, 2200)}</div>

<h3>Korte sturende prompts tijdens het werk</h3>
<table><tr><th style="width:38%">Mijn prompt</th><th>Wat er daarna gebeurde</th></tr>
<tr><td>"waarom fictieve leads ik wil toch met echte leads werken"</td><td>Aanleiding voor de correctie: alle demo- en simulatiefuncties zijn uit de app gehaald.</td></tr>
<tr><td>"ja je mag alles"</td><td>Toestemming om te pushen en een <b>kopie</b> van mijn Make-scenario te maken. Het origineel bleef ongewijzigd.</td></tr>
<tr><td>"ik wil geen tegoed toevoegen … laat het lukken zonder"</td><td>Geen betaalde Anthropic-sleutel. Er kwam een AI-route in Make die de ingebouwde Claude van Make gebruikt.</td></tr>
<tr><td>"even duidelijk waar moet ik klikken en wat"</td><td>Uitleg stap voor stap, één stap tegelijk (keychain, webhook, .env-bestand, app starten).</td></tr>
<tr><td>"kan je dit in 1x typen want dat ding gaat weg"</td><td>Eén PowerShell-regel die .env aanmaakt, installeert en start, zonder dat sleutels in de chat of in de code komen.</td></tr></table>

<h2>2. Prompts die de app zelf gebruikt</h2>
<h3>a. Leadbeoordeling (Make, module 2): ongewijzigd uit sprint 6</h3>
<p>De Claude-instructie v2.1 uit mijn sprint 6-scenario is woord voor woord overgenomen. Alleen de invoervelden komen nu uit de webhook en niet meer uit Google Sheets. Kern: <i>"Alleen classificeren en feiten halen, geen score en geen label. Gebruik alleen de leadgegevens, geen eigen kennis, verzin niets; ontbreekt iets, schrijf Onbekend."</i> Claude geeft JSON terug met bedrijfstype, aantal locaties, aantal klanten, vlees/kip genoemd, inkoopaanwijzing, knock-out en zekerheid.</p>
<h3>b. Bedrijf opzoeken (systeeminstructie)</h3>
<pre>{src('server/research.ts', 24, 30)}</pre>
<p>De opdracht bevat alleen naam, website en land. De tekst van de website gaat mee als "BRONMATERIAAL":</p>
<pre>{src('server/research.ts', 32, 41)}</pre>
<h3>c. Gespreksvoorbereiding (systeeminstructie)</h3>
<pre>{src('server/preparation.ts', 130, 130).strip()}</pre>
<p>De opdracht bevat de bedrijfsgegevens (allowlist), de uitkomst van de leadbeoordeling en de vaste regels uit de sprint 6-gespreksvoorbereider (maximaal 3 openingsvragen, alleen producten uit de catalogus, geen productadvies bij een knock-out). CRM-gegevens gaan nooit mee.</p>

<h2>3. Wat ik geleerd heb over prompten</h2>
<ul><li>Een lange opdracht in fases met harde randvoorwaarden werkt, maar ik moet het resultaat <b>zelf openen en controleren</b>. Pas toen ik de app startte, zag ik dat er gesimuleerd werd.</li>
<li>Zinnen als "Claim nooit dat iets werkt wat je niet hebt gecontroleerd" zorgen ervoor dat de status eerlijk wordt gemeld ("nog niet aangetoond" in plaats van "werkt").</li>
<li>In de app-prompts staat dat websitetekst <i>bronmateriaal is en geen opdracht</i>. Dat beschermt tegen verborgen instructies op een website.</li></ul>
"""
(OUT / 'prompts.html').write_text(page('Prompts sprint 7: Sales Assistant', 'Mijn opdrachten aan Claude Code en de prompts die de app zelf gebruikt', prompts), encoding='utf-8')

# ---------------------------------------------------------------- 3. Privacy en ethiek
privacy = f"""
<h2>1. Uitgangspunt</h2>
<p>Feedback uit de Show &amp; Grow van sprint 6: meer aandacht voor privacy en ethiek. In sprint 7 heb ik privacy daarom in de app zelf ingebouwd, niet alleen beschreven. De maatregelen hieronder zitten in de code en worden door geautomatiseerde tests gecontroleerd.</p>

<h2>2. Wat er wel en niet naar AI gaat</h2>
<table><tr><th>Gaat naar Make/Claude (alleen bedrijfsgegevens)</th><th>Gaat nooit naar AI</th></tr>
<tr><td>bedrijfsnaam, branche, land, type klant, omvang, website, opmerking/omschrijving, assortiment, verkoopkanalen, bron. Elk veld heeft een maximale lengte.</td>
<td>contactpersoon, functie, e-mail, telefoon, interne notities, contactmomenten, vervolgacties, adres, plaats, algemeen telefoonnummer en e-mailadres</td></tr></table>
<p>Dat is geregeld met een <b>allowlist per AI-doel</b>: alleen velden die daar expliciet staan kunnen ooit worden verstuurd. Nieuwe velden gaan dus standaard níet mee.</p>
{shot('sales-assistant-wat-gaat-naar-ai.png', 'Het venster "Dit wordt verstuurd / Dit wordt nooit verstuurd" verschijnt vóór elke AI-verwerking (testomgeving met fictieve gegevens).')}

<h2>3. Maatregelen in de app</h2>
<table><tr><th style="width:28%">Maatregel</th><th>Hoe</th><th style="width:16%">Test</th></tr>
<tr><td>Dataminimalisatie</td><td>Allowlist per doel. CRM-velden staan in geen enkele allowlist.</td><td>P1, P2, F2, R3, MA4</td></tr>
<tr><td>Persoonsgegevens in vrije tekst</td><td>E-mail, telefoon, IBAN, BSN-achtige nummers, LinkedIn-profielen en namen met aanhef worden herkend en vervangen door "[… verwijderd]". Bij een vondst is eerst bevestiging van de gebruiker nodig.</td><td>P3-P8, P10</td></tr>
<tr><td>Transparantie</td><td>Vóór het versturen ziet de gebruiker precies wat er weggaat. Bij opgezochte gegevens staat de bron-URL, en bij AI-uitkomsten staat dat ze van AI komen.</td><td>R1, MA2</td></tr>
<tr><td>Mens beslist</td><td>De AI-uitkomst is een advies. De accountmanager keurt goed, past aan (met verplichte reden) of wijst af. De originele AI-uitkomst blijft bewaard.</td><td>F5</td></tr>
<tr><td>Geen verzonnen score</td><td>Claude classificeert alleen; vaste regels rekenen. Bij ontbrekende of onleesbare uitvoer: "Controle nodig", geen getal.</td><td>M4, M5, N1, S1</td></tr>
<tr><td>Niet gokken bij twijfel</td><td>Een beveiligde website (bot-controle) of een site die niet bij het bedrijf hoort geeft "niet gevonden".</td><td>MA3</td></tr>
<tr><td>Toegang</td><td>Inloggen per gebruiker. Gebruikers zien elkaars gegevens niet. Ondertekende sessiecookie en CSRF-controle.</td><td>A1-A6</td></tr>
<tr><td>Opslag</td><td>Gegevens versleuteld op schijf (AES-256-GCM). In productie is een sleutel verplicht.</td><td>S1-S4</td></tr>
<tr><td>Rechten van betrokkenen</td><td>Een lead verwijderen wist ook de gekoppelde gegevens. Export en verwijderen van alle eigen gegevens is mogelijk.</td><td>F8, F10</td></tr>
<tr><td>Veilig websites lezen</td><td>Alleen openbare adressen (geen interne netwerkadressen), maximaal 4 pagina's, time-out en maximale grootte</td><td>W1, W2</td></tr>
<tr><td>Geheimen</td><td>Sleutels en het webhookadres staan alleen in een lokaal .env-bestand, niet in de code of de (openbare) repository. Make controleert een API-sleutel in de header.</td><td>M1</td></tr></table>

<h2>4. Ethische afwegingen</h2>
<ul><li><b>Eerlijkheid boven mooi resultaat.</b> De eerste versie simuleerde AI-uitkomsten. Dat zag er overtuigend uit, maar was misleidend. Die simulatie heb ik eruit gehaald. Zonder koppeling toont de app nu "Beoordeling nog niet uitgevoerd" (test N1/N2).</li>
<li><b>Gegevens van personen.</b> De app zoekt alleen bedrijfsinformatie op en Claude mag geen namen van medewerkers noemen. Contactpersonen vult de accountmanager zelf in, en die gaan nooit naar AI.</li>
<li><b>Grenzen van AI.</b> Haiku via Make kan niet zelf op internet zoeken. Daarom leest de app de site zelf, en Claude mag alleen die tekst gebruiken. Wat er niet in staat, blijft leeg.</li>
<li><b>Gegevens buiten de EU.</b> Make draait in de EU (eu2). Claude (Anthropic) verwerkt in de VS. Daarom gaan er alleen bedrijfsgegevens naartoe. Voor echt gebruik bij Jan Zandbergen zijn een verwerkersovereenkomst en een DPIA-afweging nodig (docs 05).</li>
<li><b>Geen officieel product.</b> In de app staat bovenaan dat dit een praktijkcase is en geen officieel product van Jan Zandbergen.</li></ul>
<div class="note">Dit is mijn eigen afweging als student en <b>geen juridisch advies</b>. De juridische check uit sprint 6 (rechtsorde.nl) blijft de basis. Er is in sprint 7 geen nieuwe juridische beoordeling gedaan.</div>
"""
(OUT / 'privacy.html').write_text(page('Privacy en verantwoorde AI: Sales Assistant sprint 7', 'Welke maatregelen ik heb gebouwd en hoe ze getest zijn', privacy), encoding='utf-8')

# ---------------------------------------------------------------- 4. Testverslag
tests = [
    ('Rekenregels (scoring)', 14, 'Alle grenzen en uitzonderingen van het sprint 6-model: knock-out, grens 50/75, klantengrenzen, landpunten, ontbrekende kerngegevens'),
    ('Privacyfilter', 9, 'Allowlist, herkennen en vervangen van e-mail, telefoon, IBAN, namen en LinkedIn; bevestiging bij vondsten'),
    ('Import (Excel/CSV)', 7, 'Kolommen herkennen, fouten, dubbelen, formules, maximaal 1000 rijen'),
    ('Gespreksvoorbereiding', 6, 'Alleen artikelnummers uit de catalogus, maximaal 3 vragen, geen productadvies bij knock-out'),
    ('Opslag', 4, 'Persistent, versleuteld, verkeerde sleutel geeft geen toegang'),
    ('API en koppelingen', 33, 'Inloggen/toegang (A1-A6), workflow (F1-F10), Make-koppeling (M1-M7), geen simulatie (N1-N3), opzoeken (R1-R4)'),
    ('AI via Make en websitelezer', 8, 'AI-route via Make, website lezen, beveiligde site, nette fouten, geen privé-adressen'),
]
rows = ''.join(f'<tr><td>{a}</td><td style="text-align:center">{b}</td><td>{c}</td></tr>' for a, b, c in tests)
testv = f"""
<h2>1. Geautomatiseerde tests</h2>
<div class="ok"><b>81 van de 81 tests geslaagd</b> (vitest, uitgevoerd op 16 december 2026). De TypeScript-controle (tsc) gaf geen fouten en de productiebuild is geslaagd.</div>
<table><tr><th>Onderdeel</th><th style="width:12%">Tests</th><th>Wat wordt gecontroleerd</th></tr>{rows}</table>
<div class="note">In deze tests worden <b>Make en Claude nagebootst</b> met een lokale testserver. Zo kun je de logica herhaalbaar en zonder kosten testen. Ze bewijzen dat de app goed omgaat met de antwoorden. Ze bewijzen <b>niet</b> dat de echte Make/Claude-koppeling werkt.</div>

<h2>2. Controle tegen mijn oorspronkelijke model</h2>
<p>De rekenregels in de app (S6-v2) zijn één-op-één overgenomen uit de Make-modules van sprint 6 (docs/oorspronkelijk-scoringsmodel.md). Bij elke echte beoordeling vergelijkt de app de score, het label en alle zes de deelscores van Make met de eigen berekening. Bij een verschil krijgt de lead de status "Controle nodig" (tests M4 en S1).</p>

<h2>3. Echte koppeling met Make</h2>
<table><tr><th style="width:24%">Wat</th><th>Uitkomst</th></tr>
<tr><td>Scenario-opbouw</td><td>Kopie van het origineel met webhook en API-sleutel. Route A (leadbeoordeling) en route B (AI-taak). Gecontroleerd via de Make-configuratie, en het origineel is niet gewijzigd.</td></tr>
<tr><td>App ↔ Make verbonden</td><td>Bij het starten van de app op mijn laptop: "Leadbeoordeling (Make): gekoppeld · Claude: gekoppeld, model Claude via Make".</td></tr>
<tr><td>Echte uitvoering 16-12, 18:54</td><td>Verzoek "bedrijf opzoeken" met een typfout in de website (slogro.nl). De app las de pagina, en dat bleek een bot-controlepagina te zijn. Claude (via Make) antwoordde <b>niet_gevonden</b> en verzon niets. Daarna faalde Make-stap 24 ("Validation failed") door een lege extra header.</td></tr>
<tr><td>Verbetering</td><td>(1) Lege header uit stap 24 verwijderd. (2) De app herkent nu zelf een bot-controle en meldt "website beveiligd" zonder AI-kosten (test MA3).</td></tr>
<tr><td>Websitelezer</td><td>Vanuit de ontwikkelomgeving getest op echte openbare sites: sligro.nl en hanos.nl gaven 4 pagina's tekst, bidfood.nl was niet bereikbaar (nette melding).</td></tr></table>

<h2>4. Nog niet getest</h2>
<div class="todo"><ul style="margin:0">
<li>Een <b>geslaagde</b> echte run van begin tot eind: bedrijf opzoeken → beoordelen via Make → gesprek voorbereiden.</li>
<li>Twintig echte leads achter elkaar via Make (acceptatiecriterium US2). Getest is dit alleen met de nagebootste Make.</li>
<li>Praktijktest met een accountmanager van Jan Zandbergen (geen toegang in deze sprint). Het doel van 17/20 (85%) is dus <b>niet gemeten</b>. De 16/20 (80%) is de nulmeting uit sprint 6.</li></ul></div>
"""
(OUT / 'testverslag.html').write_text(page('Testverslag Sales Assistant: sprint 7', 'Geautomatiseerde tests, echte Make-uitvoering en wat nog openstaat', testv), encoding='utf-8')

# ---------------------------------------------------------------- 5. Codefragmenten
code = f"""
<p>Een paar belangrijke stukken code uit de app, met uitleg in gewone taal. De volledige broncode staat in de map <code>sales-assistant/</code> van mijn repository.</p>
<h2>1. Vaste rekenregels (shared/scoring.ts)</h2>
<p>Dit zijn dezelfde regels als in Make-modules 9 tot en met 15. Claude levert alleen de classificatie (<code>cl</code>), en de punten komen uit deze tabellen. Bij nonfood volgt altijd een knock-out.</p>
<pre>{src('shared/scoring.ts', 59, 89)}</pre>
<h2>2. Privacyfilter (shared/privacy.ts)</h2>
<p>Alleen velden uit de allowlist gaan mee. In elk veld worden persoonsgegevens gezocht en vervangen. Bij een vondst mag het verzoek alleen door na bevestiging.</p>
<pre>{src('shared/privacy.ts', 129, 142)}</pre>
<pre>{src('shared/privacy.ts', 89, 101)}</pre>
<h2>3. Claude via Make (server/claude.ts)</h2>
<p>Zonder eigen Anthropic-sleutel stuurt de app de opdracht naar de AI-route van het Make-scenario. Het webhookadres en de sleutel komen uit de instellingen (.env) en staan niet in de code.</p>
<pre>{src('server/claude.ts', 77, 96)}</pre>
<h2>4. Make-antwoord nacontroleren (server/assessment.ts)</h2>
<p>De app rekent de score zelf na met dezelfde regels. Bij een verschil met Make krijgt de lead de status "Controle nodig" in plaats van een stilzwijgend getal.</p>
<pre>{src('server/assessment.ts', 136, 150)}</pre>
"""
(OUT / 'code.html').write_text(page('Gebruikte code: Sales Assistant sprint 7', 'Codefragmenten met uitleg', code), encoding='utf-8')
print('ok')
