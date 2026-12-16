/** Importvalidatie: gedeeld door browser (voorbeeld) en server (definitieve controle). */
import type { CompanyFields, CrmFields } from './types';
import { scanText } from './privacy';

export type ImportField = keyof CompanyFields | keyof CrmFields | 'externalId' | 'negeren';

export const IMPORT_FIELDS: { field: ImportField; label: string; group: 'bedrijf' | 'crm' | 'overig'; aliases: string[] }[] = [
  { field: 'externalId', label: 'Eigen ID', group: 'overig', aliases: ['id', 'lead id', 'leadid', 'nummer', 'nr'] },
  { field: 'bedrijfsnaam', label: 'Bedrijfsnaam', group: 'bedrijf', aliases: ['bedrijfsnaam', 'bedrijf', 'company', 'company name', 'naam bedrijf', 'organisatie', 'organisation', 'organization'] },
  { field: 'branche', label: 'Branche', group: 'bedrijf', aliases: ['branche', 'sector', 'industry', 'industrie'] },
  { field: 'land', label: 'Land', group: 'bedrijf', aliases: ['land', 'country'] },
  { field: 'typeKlant', label: 'Type klant', group: 'bedrijf', aliases: ['type klant', 'type_klant', 'klanttype', 'type', 'customer type'] },
  { field: 'omvang', label: 'Omvang', group: 'bedrijf', aliases: ['omvang', 'grootte', 'size', 'locaties', 'vestigingen'] },
  { field: 'website', label: 'Website', group: 'bedrijf', aliases: ['website', 'url', 'site', 'web'] },
  { field: 'opmerking', label: 'Opmerking', group: 'bedrijf', aliases: ['opmerking', 'opmerkingen', 'omschrijving', 'beschrijving', 'description', 'toelichting'] },
  { field: 'bron', label: 'Bron', group: 'bedrijf', aliases: ['bron', 'source', 'herkomst'] },
  { field: 'contactpersoon', label: 'Contactpersoon (CRM)', group: 'crm', aliases: ['contactpersoon', 'contact', 'naam contactpersoon', 'contact person'] },
  { field: 'functie', label: 'Functie contactpersoon (CRM)', group: 'crm', aliases: ['functie', 'rol', 'job title', 'function'] },
  { field: 'email', label: 'E-mail (CRM)', group: 'crm', aliases: ['email', 'e-mail', 'e-mailadres', 'mail'] },
  { field: 'telefoon', label: 'Telefoon (CRM)', group: 'crm', aliases: ['telefoon', 'telefoonnummer', 'phone', 'tel'] },
  { field: 'interneNotities', label: 'Interne notities (CRM)', group: 'crm', aliases: ['notities', 'interne notities', 'notes', 'aantekeningen'] },
];

export const MAX_ROWS = 1000;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_LEN: Partial<Record<ImportField, number>> = { opmerking: 2000, interneNotities: 4000, omvang: 500 };
const DEFAULT_MAX = 300;

const norm = (s: string) => s.toLowerCase().replace(/[_\s]+/g, ' ').trim();

export function autoMap(headers: string[]): Record<string, ImportField> {
  const used = new Set<ImportField>();
  const map: Record<string, ImportField> = {};
  for (const h of headers) {
    const n = norm(h);
    const hit = IMPORT_FIELDS.find((f) => !used.has(f.field) && f.aliases.includes(n));
    map[h] = hit ? hit.field : 'negeren';
    if (hit) used.add(hit.field);
  }
  return map;
}

export function normalizeName(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\b(b\.?v\.?|n\.?v\.?|v\.?o\.?f\.?|gmbh|ltd|limited|s\.?l\.?|s\.?a\.?|s\.?r\.?o\.?|d\.?o\.?o\.?|a\.?s\.?|ag|bvba|sas|srl|spa|inc)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeWebsite(s: string): string | null {
  let w = String(s ?? '').trim();
  if (!w) return '';
  w = w.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  if (/\s/.test(w) || !/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/i.test(w)) return null;
  return w.toLowerCase();
}

export function domainOf(w: string): string {
  return (normalizeWebsite(w) || '').split('/')[0];
}

export type RowStatus = 'geldig' | 'waarschuwing' | 'fout' | 'leeg' | 'dubbel';

export interface ValidatedRow {
  rowNumber: number; // regelnummer in het bestand (kop = 1)
  values: Partial<Record<ImportField, string>>;
  errors: string[];
  warnings: string[];
  status: RowStatus;
  duplicateOf: string | null;
}

export interface ExistingLeadRef { id: string; bedrijfsnaam: string; land: string; website: string }

/** Zet een celwaarde veilig om naar tekst. Formules worden NOOIT uitgevoerd. */
export function cellToText(v: unknown): { text: string; formula: boolean } {
  if (v === null || v === undefined) return { text: '', formula: false };
  let t = v instanceof Date ? v.toISOString().slice(0, 10) : String(v);
  t = t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  const formula = /^[=+@]/.test(t) || /^-[^\d\s]/.test(t);
  if (formula) t = t.replace(/^[=+@-]+/, '').trim();
  return { text: t, formula };
}

export function validateRows(
  rows: unknown[][],
  headers: string[],
  mapping: Record<string, ImportField>,
  existing: ExistingLeadRef[] = [],
): { rows: ValidatedRow[]; summary: Record<RowStatus, number>; unmapped: string[] } {
  const summary: Record<RowStatus, number> = { geldig: 0, waarschuwing: 0, fout: 0, leeg: 0, dubbel: 0 };
  const seenNames = new Map<string, string>();
  const seenDomains = new Map<string, string>();
  for (const e of existing) {
    seenNames.set(normalizeName(e.bedrijfsnaam) + '|' + norm(e.land || ''), e.bedrijfsnaam);
    const d = domainOf(e.website);
    if (d) seenDomains.set(d, e.bedrijfsnaam);
  }
  const out: ValidatedRow[] = [];
  rows.slice(0, MAX_ROWS).forEach((row, i) => {
    const values: Partial<Record<ImportField, string>> = {};
    const errors: string[] = [];
    const warnings: string[] = [];
    headers.forEach((h, c) => {
      const f = mapping[h];
      if (!f || f === 'negeren') return;
      const { text, formula } = cellToText(Array.isArray(row) ? row[c] : undefined);
      if (formula) warnings.push(`Kolom "${h}" bevatte een formule of formule-teken; alleen de tekst is overgenomen.`);
      const max = MAX_LEN[f] ?? DEFAULT_MAX;
      let val = text;
      if (val.length > max) { warnings.push(`"${h}" is ingekort tot ${max} tekens.`); val = val.slice(0, max); }
      if (val) values[f] = values[f] ? values[f] + ' ' + val : val;
    });
    const rowNumber = i + 2;
    if (Object.values(values).every((v) => !v)) {
      summary.leeg++;
      out.push({ rowNumber, values, errors, warnings, status: 'leeg', duplicateOf: null });
      return;
    }
    if (!values.bedrijfsnaam) errors.push('Bedrijfsnaam ontbreekt.');
    if (values.website) {
      const w = normalizeWebsite(values.website);
      if (w === null) { warnings.push(`Ongeldige website "${values.website}" is leeggemaakt.`); values.website = ''; }
      else values.website = w;
    }
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) warnings.push('E-mailadres lijkt ongeldig (blijft alleen in het CRM).');
    for (const f of ['bedrijfsnaam', 'branche', 'typeKlant', 'omvang', 'opmerking', 'bron', 'website'] as const) {
      const hits = scanText(values[f] ?? '', f);
      if (hits.length) warnings.push(`Mogelijke persoonsgegevens in "${f}" (${[...new Set(hits.map((h) => h.type))].join(', ')}): dit gaat niet naar AI zonder jouw controle.`);
    }
    if (!values.branche && !values.typeKlant) warnings.push('Branche en type klant ontbreken: de beoordeling wordt minder betrouwbaar.');
    if (!values.land) warnings.push('Land ontbreekt.');

    let duplicateOf: string | null = null;
    if (values.bedrijfsnaam) {
      const key = normalizeName(values.bedrijfsnaam) + '|' + norm(values.land || '');
      const d = domainOf(values.website || '');
      duplicateOf = seenNames.get(key) ?? (d ? seenDomains.get(d) ?? null : null);
      if (!duplicateOf) {
        seenNames.set(key, values.bedrijfsnaam);
        if (d) seenDomains.set(d, values.bedrijfsnaam);
      }
    }
    const status: RowStatus = errors.length ? 'fout' : duplicateOf ? 'dubbel' : warnings.length ? 'waarschuwing' : 'geldig';
    summary[status]++;
    out.push({ rowNumber, values, errors, warnings, status, duplicateOf });
  });
  const unmapped = headers.filter((h) => !mapping[h] || mapping[h] === 'negeren');
  return { rows: out, summary, unmapped };
}

/** Kies het scheidingsteken van een CSV op basis van de eerste regel. */
export function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const counts = [';', ',', '\t', '|'].map((d) => [d, first.split(d).length - 1] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ',';
}

/** Eenvoudige, veilige CSV-parser (aanhalingstekens, regeleinden in cellen). */
export function parseCsv(text: string, delimiter = detectDelimiter(text)): string[][] {
  const t = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Voor export naar CSV/Excel: voorkom formule-injectie. */
export function safeCell(v: unknown): string {
  const s = String(v ?? '');
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

export const TEMPLATE_HEADERS = ['id', 'bedrijfsnaam', 'branche', 'land', 'type klant', 'omvang', 'website', 'opmerking', 'bron', 'contactpersoon', 'e-mail', 'telefoon', 'notities'];
