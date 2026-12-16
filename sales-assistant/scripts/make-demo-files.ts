/** Maakt /demo/voorbeeldleads.xlsx en .csv uit de FICTIEVE demodata. */
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { DEMO_LEADS } from '../shared/demoData';
import { TEMPLATE_HEADERS } from '../shared/importing';

const out = path.resolve('..', 'demo');
fs.mkdirSync(out, { recursive: true });
const rows = DEMO_LEADS.map((d) => [d.externalId, d.bedrijfsnaam, d.branche, d.land, d.typeKlant, d.omvang, d.website, d.opmerking, d.bron,
  d.externalId === 'D-01' ? 'J. Voorbeeld (fictief)' : '', d.externalId === 'D-01' ? 'inkoop@noordkade-foodservice.example' : '', d.externalId === 'D-01' ? '+31 20 000 0000' : '',
  d.scenario ? `Demoscenario: ${d.scenario}` : '']);
// extra testregels: een lege regel en een regel zonder bedrijfsnaam
rows.push(['', '', '', '', '', '', '', '', '', '', '', '', '']);
rows.push(['D-23', '', 'Groothandel', 'Nederland', '', '', 'geen-geldige-website', 'Regel zonder bedrijfsnaam (moet als fout worden gemeld)', 'Fictief', '', '', '', '']);
const aoa = [TEMPLATE_HEADERS, ...rows];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Leads');
XLSX.writeFile(wb, path.join(out, 'voorbeeldleads.xlsx'));
const esc = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
fs.writeFileSync(path.join(out, 'voorbeeldleads.csv'), '﻿' + aoa.map((r) => r.map((c) => esc(String(c))).join(';')).join('\r\n') + '\r\n');
fs.writeFileSync(path.join(out, 'LEESMIJ.md'), `# Demobestanden\n\nUitsluitend **fictieve** gegevens. Websites gebruiken het gereserveerde domein \`.example\`; telefoonnummers en namen zijn verzonnen.\n\n- \`voorbeeldleads.xlsx\` en \`voorbeeldleads.csv\` (puntkomma-gescheiden, UTF-8): ${DEMO_LEADS.length} fictieve bedrijven plus een lege regel en een regel zonder bedrijfsnaam om de foutafhandeling te tonen.\n- Scenario's: ${DEMO_LEADS.filter((d) => d.scenario).map((d) => `${d.externalId} ${d.scenario}`).join('; ')}.\n\nOpnieuw maken: \`cd sales-assistant && npm run demo:files\`.\n`);
console.log('Demobestanden geschreven naar', out);
