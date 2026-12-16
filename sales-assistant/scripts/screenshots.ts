/**
 * Visuele controle + rookproef met Playwright. Start de app zelf (in het geheugen, zonder bestanden).
 *
 * Ronde A – ZONDER koppelingen (de situatie na installatie): schermafbeeldingen naar ../docs/screenshots/.
 *   Controleert dat er nergens een score verschijnt zolang Make niet is gekoppeld.
 * Ronde B – met NAGEBOOTSTE koppelingen (tests/fakeServices.ts, alleen lokaal, geen externe aanroepen):
 *   alleen om de schermen met een uitkomst te controleren. Deze schermafbeeldingen gaan naar SMOKE_OUT
 *   (standaard een tijdelijke map) en NIET naar de documentatie, omdat de uitkomsten nagebootst zijn.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startApp } from '../tests/helpers';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DOCS_OUT = path.resolve('..', 'docs', 'screenshots');
const SMOKE_OUT = process.env.SMOKE_OUT ?? path.join(os.tmpdir(), 'jz-smoke-nagebootst');
const STATIC = path.resolve('dist/public');
if (!fs.existsSync(path.join(STATIC, 'index.html'))) throw new Error('Eerst bouwen: npm run build');
fs.mkdirSync(DOCS_OUT, { recursive: true });
fs.mkdirSync(SMOKE_OUT, { recursive: true });

const results: { ronde: string; stap: string; ok: boolean; info?: string }[] = [];
let ronde = 'A';
const check = (stap: string, ok: boolean, info?: string) => { results.push({ ronde, stap, ok, info }); console.log(`${ok ? 'OK  ' : 'FOUT'} [${ronde}] ${stap}${info ? ' – ' + info : ''}`); };

async function main() {
  const browser = await chromium.launch();
  const consoleErrors: string[] = [];

  // ---------------- Ronde A: geen koppelingen ----------------
  {
    const app = await startApp({}, [], { integrations: false, staticDir: STATIC });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('console', (m: any) => { if (m.type() === 'error' && !/status of 401/.test(m.text())) consoleErrors.push(m.text()); });
    const shot = async (name: string, full = true) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(DOCS_OUT, name + '.png'), fullPage: full }); };

    await page.goto(app.base);
    await page.getByRole('button', { name: 'Doorgaan als ontwikkelgebruiker' }).waitFor();
    await shot('01-inloggen', false);
    await page.getByRole('button', { name: 'Doorgaan als ontwikkelgebruiker' }).click();
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
    check('Leeg dashboard zonder vooraf ingevulde bedrijven', await page.getByText('Nog geen leads').isVisible());
    check('Praktijkcase-melding zichtbaar', await page.getByText(/Praktijkcase \(minor Futureproof met AI\)/).isVisible());
    check('Status Make/Claude: niet ingesteld', (await page.getByText('Make: niet ingesteld').count()) > 0);
    check('Geen knop om demodata te laden', (await page.getByRole('button', { name: /demodata laden/i }).count()) === 0);
    await shot('02-dashboard-leeg', false);

    await page.getByRole('button', { name: 'Bedrijf toevoegen' }).click();
    await page.getByLabel('Bedrijfsnaam').fill('Voorbeeld Groothandel');
    await page.getByLabel('Website').fill('voorbeeld-groothandel.example');
    await page.getByLabel(/^Land/).fill('Nederland');
    check('Opzoeken niet aangeboden zonder Claude-koppeling', (await page.getByRole('button', { name: 'Openbare informatie opzoeken' }).count()) === 0);
    await shot('03-bedrijf-toevoegen', false);
    await page.getByRole('button', { name: 'Zelf invullen' }).click();
    await page.getByLabel('Branche').fill('Foodservice-groothandel (fictief voorbeeld)');
    await page.getByRole('button', { name: 'Klantprofiel opslaan' }).click();
    await page.getByRole('heading', { name: 'Voorbeeld Groothandel' }).waitFor();
    check('Klantprofiel met zes tabbladen', (await page.getByRole('tab').count()) === 6);
    check('Kop toont "Beoordeling nog niet uitgevoerd"', await page.getByText('Beoordeling nog niet uitgevoerd').first().isVisible());
    await shot('04-klantprofiel-overzicht');

    await page.getByRole('button', { name: 'Laten beoordelen' }).click();
    await page.getByRole('dialog').getByText('Beoordeling nog niet uitgevoerd').waitFor();
    const sendDisabled = await page.getByRole('dialog').getByRole('button', { name: /Versturen|Verstuur/ }).first().isDisabled().catch(() => true);
    check('Verzenddialoog: niet gekoppeld, versturen niet mogelijk', sendDisabled);
    await shot('05-beoordelen-niet-gekoppeld', false);
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: 'Leadbeoordeling' }).click();
    check('Tab Leadbeoordeling: geen score, wel melding', await page.getByText('Beoordeling nog niet uitgevoerd.').isVisible() && (await page.getByText(/\/ 100/).count()) === 0);
    await shot('06-leadbeoordeling-niet-uitgevoerd');
    await page.getByRole('tab', { name: 'Contactgegevens' }).click();
    await shot('07-contactgegevens');

    await page.goto(app.base + '/#/leads');
    await page.getByRole('columnheader', { name: /Volgende actie/ }).waitFor();
    const heads = await page.locator('thead th').allInnerTexts();
    check('Leadtabel heeft de gevraagde kolommen', ['Naam', 'Land', 'Branche', 'Score', 'Classificatie', 'Contact', 'Commerciële status', 'Volgende actie'].every((h) => heads.some((x: string) => x.includes(h))), heads.join(' | '));
    await shot('08-leadoverzicht', false);
    await page.goto(app.base + '/#/instellingen');
    await page.getByText('Leadbeoordeling (Make.com-scenario met Claude + vaste regels)').waitFor();
    await shot('09-instellingen-koppelingen');
    await page.goto(app.base + '/#/import');
    await page.waitForTimeout(300);
    await shot('10-import-stap1');
    await page.goto(app.base + '/#/help');
    await page.waitForTimeout(300);
    await shot('11-help');

    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, storageState: await ctx.storageState() });
    const mp = await m.newPage();
    await mp.goto(app.base + '/#/leads');
    await mp.waitForTimeout(600);
    await mp.screenshot({ path: path.join(DOCS_OUT, '12-mobiel-leads.png'), fullPage: false });
    await m.close(); await ctx.close(); await app.close();
  }

  // ---------------- Ronde B: nagebootste koppelingen (niet voor documentatie) ----------------
  ronde = 'B';
  {
    const app = await startApp({}, [], { staticDir: STATIC });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m: any) => { if (m.type() === 'error' && !/status of 401/.test(m.text())) consoleErrors.push(m.text()); });
    const shot = async (name: string) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(SMOKE_OUT, name + '.png'), fullPage: true }); };
    await page.goto(app.base);
    await page.getByRole('button', { name: 'Doorgaan als ontwikkelgebruiker' }).click();
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();

    await page.goto(app.base + '/#/leads?nieuw=1');
    await page.getByLabel('Bedrijfsnaam').fill('Dubbelnaam');
    await page.getByRole('button', { name: 'Openbare informatie opzoeken' }).click();
    await page.getByText('Meerdere bedrijven gevonden').waitFor();
    check('Meerdere kandidaten: gebruiker moet kiezen', (await page.getByRole('button', { name: 'Dit bedrijf' }).count()) === 2);
    await page.getByLabel('Bedrijfsnaam').fill('Fictief Testbedrijf');
    await page.getByRole('button', { name: 'Openbare informatie opzoeken' }).click();
    await page.getByText('Opgezochte openbare informatie: controleer dit eerst').waitFor();
    check('Opgezochte e-mail van persoon niet overgenomen', !(await page.getByLabel('Bedrijfsomschrijving').inputValue()).includes('jan.tester@'));
    await shot('b1-profiel-controleren');
    await page.getByRole('button', { name: 'Klantprofiel opslaan' }).click();
    await page.getByRole('heading', { name: 'Fictief Testbedrijf' }).waitFor();

    await page.getByRole('button', { name: 'Laten beoordelen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Versturen|Verstuur/ }).first().click();
    await page.getByRole('heading', { name: 'Opbouw van de leadscore' }).waitFor({ timeout: 10000 });
    const rows = await page.locator('table').first().locator('tbody tr').count();
    check('Opbouw van de leadscore: 6 criteria', rows === 6, String(rows));
    check('Totaal en label zichtbaar', await page.getByText('Totaalscore').isVisible() && await page.getByText('Label volgens de regels').isVisible());
    check('Controle Make = app zichtbaar', await page.getByText(/Dit komt overeen/).isVisible());
    await shot('b2-opbouw-leadscore');

    // ≤ 3 klikken vanuit het leadoverzicht naar een voorbereiding
    await page.goto(app.base + '/#/leads');
    await page.getByRole('button', { name: /Gesprek voorbereiden: Fictief Testbedrijf/ }).click(); // klik 1
    await page.getByRole('dialog').getByRole('button', { name: 'Voorbereiding maken' }).click(); // klik 2
    await page.getByText('Bedrijfssamenvatting en waarom (niet) interessant').waitFor({ timeout: 10000 });
    check('Gespreksvoorbereiding in 2 klikken vanuit het leadoverzicht', true);
    check('Alleen echte JZ-productgroepen (Fietsen gefilterd)', !(await page.getByText('Fietsen').count()));
    await shot('b3-gespreksvoorbereiding');
    await ctx.close(); await app.close();
  }

  check('Geen fouten in de browserconsole', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
  fs.writeFileSync(path.join(DOCS_OUT, 'resultaten.json'), JSON.stringify({ datum: new Date().toISOString(), toelichting: 'Ronde A zonder koppelingen; ronde B met nagebootste koppelingen (alleen lokaal, uitkomsten niet echt).', results }, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} stappen OK. Schermafbeeldingen ronde B (nagebootst): ${SMOKE_OUT}`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
