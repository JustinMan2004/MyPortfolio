/**
 * Schermafbeeldingen voor het portfolio (sprint 7). Start de app in het geheugen met NAGEBOOTSTE koppelingen
 * (tests/fakeServices.ts: geen externe aanroepen, geen kosten). De getoonde AI-uitkomsten zijn dus NIET echt;
 * dat staat bij elk bewijsstuk vermeld. Bedrijfsnamen zijn fictief.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { startApp } from '../tests/helpers';
import { startFakeWebsite } from '../tests/fakeServices';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = path.resolve(process.env.OUT ?? '../docs/portfolio/bewijs/sprint-7');
const STATIC = path.resolve('dist/public');
fs.mkdirSync(OUT, { recursive: true });

async function main() {
  const site = await startFakeWebsite();
  const app = await startApp({ anthropicApiKey: '', allowLocalFetch: true }, [], { staticDir: STATIC });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const shot = async (name: string, full = false) => { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: full }); console.log('ok', name); };

  await page.goto(app.base);
  await page.getByRole('button', { name: 'Doorgaan als ontwikkelgebruiker' }).click();
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();

  // 1. Bedrijf opzoeken (via Make: app leest de website, Claude in Make haalt de feiten eruit)
  await page.goto(app.base + '/#/leads?nieuw=1');
  await page.getByLabel('Bedrijfsnaam').fill('Fictief Testbedrijf');
  await page.getByLabel('Website').fill(site.url);
  await page.getByLabel(/^Land/).fill('Nederland');
  await page.getByRole('button', { name: 'Openbare informatie opzoeken' }).click();
  await page.getByText('Opgezochte openbare informatie: controleer dit eerst').waitFor();
  await shot('sales-assistant-bedrijf-opzoeken-en-controleren', true);
  await page.getByRole('button', { name: 'Klantprofiel opslaan' }).click();
  await page.getByRole('heading', { name: 'Fictief Testbedrijf' }).waitFor();
  await shot('sales-assistant-klantprofiel-overzicht', true);

  // 2. Wat gaat naar AI (privacy) en beoordelen via Make
  await page.getByRole('button', { name: 'Laten beoordelen' }).click();
  await page.getByRole('dialog').getByText('Dit wordt nooit verstuurd').waitFor();
  await shot('sales-assistant-wat-gaat-naar-ai');
  await page.getByRole('dialog').getByRole('button', { name: 'Versturen voor beoordeling' }).click();
  await page.getByRole('heading', { name: 'Opbouw van de leadscore' }).waitFor({ timeout: 15000 });
  await shot('sales-assistant-opbouw-leadscore', true);

  // 3. Gespreksvoorbereiding vanuit het leadoverzicht
  await page.goto(app.base + '/#/leads');
  await page.getByRole('button', { name: /Gesprek voorbereiden: Fictief Testbedrijf/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Voorbereiding maken' }).click();
  await page.getByText('Bedrijfssamenvatting en waarom (niet) interessant').waitFor({ timeout: 15000 });
  await shot('sales-assistant-gespreksvoorbereiding', true);

  // 4. Overzichten
  await page.goto(app.base + '/#/leads');
  await page.waitForTimeout(500);
  await shot('sales-assistant-leadoverzicht');
  await page.goto(app.base + '/#/');
  await page.waitForTimeout(500);
  await shot('sales-assistant-dashboard');
  await page.goto(app.base + '/#/instellingen');
  await page.waitForTimeout(500);
  await shot('sales-assistant-instellingen-koppelingen', true);

  await browser.close(); await app.close(); await site.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
