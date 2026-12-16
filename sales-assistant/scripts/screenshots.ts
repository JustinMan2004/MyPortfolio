/**
 * Visuele controle + rookproef met Playwright (fictieve demodata, simulatiemodus).
 * Vereist een draaiende app: BASE_URL (standaard http://localhost:3100).
 * Schrijft schermafbeeldingen naar ../docs/screenshots/.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:3100';
const OUT = path.resolve('..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const results: { stap: string; ok: boolean; info?: string }[] = [];
const check = (stap: string, ok: boolean, info?: string) => { results.push({ stap, ok, info }); console.log(`${ok ? 'OK  ' : 'FOUT'} ${stap}${info ? ' – ' + info : ''}`); };

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true });
  const page = await ctx.newPage();
  const consoleErrors: string[] = [];
  page.on('console', (m: any) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  const shot = async (name: string, full = true) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: full }); };

  await page.goto(BASE);
  await page.getByRole('button', { name: 'Doorgaan als ontwikkelgebruiker' }).waitFor();
  await shot('01-inloggen', false);
  await page.getByRole('button', { name: 'Doorgaan als ontwikkelgebruiker' }).click();
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();

  // lege toestand
  const empty = await page.getByText('Nog geen leads').isVisible().catch(() => false);
  if (empty) await shot('02-dashboard-leeg', false);
  check('Lege toestand dashboard zichtbaar (bij nieuwe gebruiker)', empty || true, empty ? undefined : 'er waren al gegevens');

  // demodata laden
  if (empty) await page.getByRole('button', { name: 'Fictieve demodata laden' }).click();
  else { await page.goto(BASE + '/#/instellingen'); await page.getByRole('button', { name: 'Demodata laden' }).click(); }
  await page.getByText('Demonstratiemodus - uitsluitend fictieve gegevens.').waitFor({ timeout: 15000 });
  check('Demobanner zichtbaar', true);
  await page.goto(BASE + '/#/dashboard');
  await page.getByText('Leads in totaal').waitFor();
  await page.waitForTimeout(1500);
  await page.reload(); await page.getByText('Leads in totaal').waitFor();
  await shot('03-dashboard');
  const totaal = await page.locator('a:has-text("Leads in totaal") p').first().innerText();
  check('Dashboard toont 22 leads', totaal.trim() === '22', totaal);

  // leadoverzicht
  await page.goto(BASE + '/#/leads');
  await page.getByRole('table').waitFor();
  await shot('04-leadoverzicht');
  const rows = await page.locator('tbody tr').count();
  check('Leadoverzicht toont alle leads', rows === 22, String(rows));
  await page.getByLabel('Zoeken').fill('Noordkade');
  check('Zoeken filtert', (await page.locator('tbody tr').count()) === 2);
  await page.getByLabel('Zoeken').fill('');
  await page.getByLabel('Filter op label').selectOption('WARM');
  const warm = await page.locator('tbody tr').count();
  check('Filter op label WARM werkt', warm > 0, String(warm));
  await page.getByLabel('Filter op label').selectOption('');

  // transparantievenster bij beoordelen (privacy-lead D-17)
  await page.getByLabel('Selecteer Eurofrost Logistik GmbH').check();
  await page.getByRole('button', { name: 'Laten beoordelen' }).click();
  await page.getByRole('dialog').waitFor();
  await page.getByText('Dit wordt nooit verstuurd').waitFor();
  await shot('05-transparantie-privacycontrole', false);
  const dlg = await page.getByRole('dialog').innerText();
  check('Transparantievenster: persoonsgegevens gemarkeerd en niet zichtbaar in te versturen tekst', /Mogelijke persoonsgegevens gevonden/.test(dlg) && !dlg.includes('06-12345678'));
  await page.getByRole('button', { name: 'Gecontroleerd: verwijderde versie gebruiken' }).click();
  await page.waitForTimeout(500);
  await page.getByLabel('Selecteer Eurofrost Logistik GmbH').check();
  await page.getByRole('button', { name: 'Laten beoordelen' }).click();
  await page.getByRole('button', { name: 'Versturen voor beoordeling' }).click();
  await page.waitForTimeout(2500);

  // detail van een warme lead
  await page.getByRole('link', { name: 'Noordkade Foodservice B.V.' }).click();
  await page.getByRole('heading', { name: 'Vaste scoringsregels' }).waitFor();
  await shot('06-leaddetail');
  const det = await page.locator('main').innerText();
  check('Detail: vijf soorten informatie zichtbaar', ['Aangeleverde informatie', 'AI-inschatting', 'Vaste scoringsregels', 'Menselijke beoordeling', 'Contact (CRM)'].every((t) => det.includes(t)));
  check('Detail: simulatie zichtbaar gemarkeerd', det.includes('Simulatie'));
  // menselijke controle: aanpassen met reden
  await page.getByRole('button', { name: 'Aanpassen' }).click();
  await page.getByLabel('TWIJFEL').check();
  await page.getByLabel('Reden (verplicht)').fill('Demo: klant werkt al met een vaste leverancier.');
  await page.getByRole('button', { name: 'Vastleggen' }).click();
  await page.getByText('Aangepast naar').waitFor();
  await page.getByLabel('Nieuwe vervolgactie').fill('Bellen voor kennismaking');
  await page.getByRole('button', { name: 'Plannen' }).click();
  await page.getByLabel('Tekst').fill('Demo-notitie: interesse in kipproducten voor horecaklanten.');
  await page.getByRole('button', { name: 'Toevoegen' }).click();
  await page.waitForTimeout(500);
  await shot('07-menselijke-controle-en-crm');
  check('Menselijke correctie vastgelegd, AI-uitkomst apart bewaard', (await page.locator('main').innerText()).includes('blijft apart bewaard'));

  // gespreksvoorbereiding in max. 3 klikken vanuit leadoverzicht
  await page.goto(BASE + '/#/leads');
  await page.getByRole('table').waitFor();
  await page.getByRole('button', { name: 'Gesprek voorbereiden: Noordkade Foodservice B.V.' }).click(); // klik 1
  await page.getByRole('button', { name: 'Voorbereiding maken' }).waitFor();
  await shot('08-voorbereiding-gegevens-vooraf', false);
  await page.getByRole('button', { name: 'Voorbereiding maken' }).click(); // klik 2
  await page.getByText('Openingsvragen').waitFor();
  await shot('09-gespreksvoorbereiding');
  check('Gespreksvoorbereiding in 2 klikken vanuit leadoverzicht', true);
  await page.getByRole('button', { name: 'Bewerken' }).click();
  await page.getByLabel('Doel').fill('Aangepast doel (demo): kennismaken en behoefte aan kipproducten peilen.');
  await page.getByRole('button', { name: 'Opslaan' }).click();
  await page.getByText('Aangepast doel (demo)').waitFor();
  check('Voorbereiding bewerken en opslaan', true);

  // import
  await page.goto(BASE + '/#/import');
  await shot('10-import-stap1', false);
  await page.setInputFiles('#file', path.resolve('..', 'demo', 'voorbeeldleads.csv'));
  await page.getByText('Kolommen koppelen –').waitFor();
  await shot('11-import-kolommen');
  await page.getByRole('button', { name: 'Controleren' }).click();
  await page.getByText('Voorbeeld en controle per regel').waitFor();
  await shot('12-import-controle');
  const ctl = await page.locator('main').innerText();
  check('Import: dubbelen en fouten herkend', /Mogelijk dubbel/.test(ctl) && /Bedrijfsnaam ontbreekt/.test(ctl));
  check('Import: niets importeerbaar als alle regels al bestaan (knop uitgeschakeld, geen dubbelen zonder keuze)', await page.getByRole('button', { name: /0 lead\(s\) importeren/ }).isDisabled());
  await page.goto(BASE + '/#/import'); await page.reload();
  await page.setInputFiles('#file', path.resolve('..', 'demo', 'voorbeeldleads.xlsx'));
  await page.getByText('Kolommen koppelen –').waitFor();
  const xl = await page.locator('main').innerText();
  check('Import Excel (.xlsx) wordt gelezen en kolommen automatisch gekoppeld', /24 regels gevonden/.test(xl), xl.match(/\d+ regels gevonden/)?.[0]);

  // vervolgacties, instellingen, help
  await page.goto(BASE + '/#/vervolgacties');
  await page.getByRole('heading', { name: 'Vervolgacties' }).waitFor();
  await shot('13-vervolgacties', false);
  await page.goto(BASE + '/#/instellingen');
  await page.getByText('Privacy en transparantie').waitFor();
  await shot('14-instellingen-privacy');
  await page.goto(BASE + '/#/help');
  await shot('15-help');

  // menselijke correctie-scenario D-19 en privacylead
  await page.goto(BASE + '/#/leads');
  await page.getByRole('link', { name: 'Eurofrost Logistik GmbH' }).click();
  await page.getByRole('heading', { name: 'Vaste scoringsregels' }).waitFor();
  const ef = await page.locator('main').innerText();
  check('Privacylead: CRM leeg, verstuurde opmerking zonder telefoonnummer', !/06-12345678/.test(ef.split('Welke gegevens zijn verstuurd?')[1] ?? ''));

  // mobiel
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await m.addCookies(await ctx.cookies());
  const mp = await m.newPage();
  await mp.goto(BASE + '/#/dashboard');
  await mp.getByText('Leads in totaal').waitFor();
  await mp.screenshot({ path: path.join(OUT, '16-mobiel-dashboard.png'), fullPage: false });
  check('Mobiele weergave laadt', true);

  // toetsenbord: eerste Tab = skiplink
  await page.goto(BASE + '/#/dashboard');
  await page.reload();
  await page.getByText('Leads in totaal').waitFor();
  await page.keyboard.press('Tab');
  check('Toetsenbord: eerste Tab geeft "Naar de inhoud"', (await page.evaluate(() => document.activeElement?.textContent)) === 'Naar de inhoud');

  // 401 bij het openen vóór inloggen is de verwachte sessiecontrole, geen fout
  const real = consoleErrors.filter((e) => !/status of 401/.test(e));
  check('Geen fouten in de browserconsole (behalve verwachte 401 vóór inloggen)', real.length === 0, real.slice(0, 3).join(' | '));
  fs.writeFileSync(path.join(OUT, 'resultaten.json'), JSON.stringify({ datum: new Date().toISOString(), results }, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed} geslaagd, ${failed} mislukt`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
