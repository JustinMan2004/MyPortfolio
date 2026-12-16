/**
 * Centrale privacyfilter (allowlist per AI-doel).
 * Alleen velden die hier expliciet staan, kunnen ooit naar Make/Claude.
 * CRM-velden (contactpersoon, e-mail, telefoon, interne notities) staan in geen enkele allowlist.
 */
import type { CompanyFields, PrivacyFinding, RuleResult, Classification } from './types';

export type AiPurpose = 'leadbeoordeling' | 'gespreksvoorbereiding';

/** Allowlist: veld in de app -> sleutel in de AI-invoer, met maximale lengte. */
export const ALLOWLIST: Record<AiPurpose, { field: keyof CompanyFields; key: string; max: number }[]> = {
  leadbeoordeling: [
    { field: 'bedrijfsnaam', key: 'bedrijfsnaam', max: 200 },
    { field: 'branche', key: 'branche', max: 200 },
    { field: 'land', key: 'land', max: 80 },
    { field: 'typeKlant', key: 'type_klant', max: 200 },
    { field: 'omvang', key: 'omvang', max: 500 },
    { field: 'website', key: 'website', max: 200 },
    { field: 'opmerking', key: 'opmerking', max: 1500 },
    { field: 'bron', key: 'bron', max: 300 },
  ],
  gespreksvoorbereiding: [
    { field: 'bedrijfsnaam', key: 'bedrijfsnaam', max: 200 },
    { field: 'branche', key: 'branche', max: 200 },
    { field: 'land', key: 'land', max: 80 },
    { field: 'typeKlant', key: 'type_klant', max: 200 },
    { field: 'omvang', key: 'omvang', max: 500 },
    { field: 'website', key: 'website', max: 200 },
    { field: 'opmerking', key: 'opmerking', max: 1500 },
  ],
};

/** Velden die nooit naar AI gaan (ter documentatie en voor tests). */
export const NEVER_TO_AI = ['contactpersoon', 'functie', 'email', 'telefoon', 'interneNotities', 'notities', 'contactmomenten', 'vervolgacties'];

const PATTERNS: { type: PrivacyFinding['type']; re: RegExp }[] = [
  { type: 'e-mailadres', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { type: 'iban', re: /\b[A-Z]{2}\d{2}\s?(?:[A-Z0-9]{4}\s?){2,7}[A-Z0-9]{1,4}\b/g },
  { type: 'telefoonnummer', re: /(?:\+|00)\d[\d\s().-]{7,}\d|\b0\d[\d\s().-]{7,}\d\b/g },
  { type: 'bsn-achtig nummer', re: /\b\d{9}\b/g },
  { type: 'persoonlijk profiel', re: /linkedin\.com\/in\/[^\s]+|facebook\.com\/[^\s]+|instagram\.com\/[^\s]+/gi },
  {
    type: 'persoonsaanduiding',
    re: new RegExp(
      '(?:' + ['dhr', 'mevr', 'mw', 'mr', 'mrs', 'ms', 'meneer', 'mevrouw', 'contactpersoon', 'contact', 't.a.v', 'tav', 'aanspreekpunt', 'sr', 'sra', 'herr', 'frau', 'mister', 'naam']
        .map((w) => '\\b[' + w[0] + w[0].toUpperCase() + ']' + w.slice(1).replace(/\./g, '\\.') + '\\b').join('|') +
      ')\\.?\\s*:?\\s*(?:(?:van|de|der|den|von|ter|ten|el)\\s+)*\\p{Lu}[\\p{L}\'-]+(?:\\s+(?:van|de|der|den|von|el)?\\s*\\p{Lu}[\\p{L}\'-]+)?',
      'gu',
    ),
  },
];

function mask(s: string): string {
  if (s.length <= 4) return '****';
  return s.slice(0, 2) + '…' + s.slice(-2);
}

/** Zoekt mogelijke persoonsgegevens in vrije tekst. */
export function scanText(text: string, field = 'tekst'): PrivacyFinding[] {
  const out: PrivacyFinding[] = [];
  const t = String(text ?? '');
  for (const { type, re } of PATTERNS) {
    for (const m of t.matchAll(re)) {
      // jaartallen/aantallen met punten zijn geen telefoonnummers: minimaal 9 cijfers
      if (type === 'telefoonnummer' && m[0].replace(/\D/g, '').length < 9) continue;
      out.push({ field, type, preview: mask(m[0].trim()) });
    }
  }
  return out;
}

/** Vervangt gevonden persoonsgegevens door een neutrale markering. */
export function redactText(text: string): { text: string; count: number } {
  let t = String(text ?? '');
  let count = 0;
  for (const { type, re } of PATTERNS) {
    t = t.replace(re, (m) => {
      if (type === 'telefoonnummer' && m.replace(/\D/g, '').length < 9) return m;
      count++;
      return `[${type} verwijderd]`;
    });
  }
  return { text: t, count };
}

export function scanCompany(c: CompanyFields, purpose: AiPurpose = 'leadbeoordeling'): PrivacyFinding[] {
  return ALLOWLIST[purpose].flatMap(({ field }) => scanText(c[field] ?? '', field));
}

export interface AiPayloadResult {
  payload: Record<string, string>;
  findings: PrivacyFinding[];
  redactions: number;
  /** false = niet doorsturen zonder controle door de gebruiker */
  allowed: boolean;
}

/**
 * Bouwt de invoer voor een AI-doel. Alleen allowlist-velden, ingekort, en gevonden
 * persoonsgegevens altijd vervangen. Bij vondsten is akkoord van de gebruiker nodig.
 */
export function buildAiPayload(purpose: AiPurpose, company: CompanyFields, confirmed: boolean): AiPayloadResult {
  const payload: Record<string, string> = {};
  const findings: PrivacyFinding[] = [];
  let redactions = 0;
  for (const { field, key, max } of ALLOWLIST[purpose]) {
    const raw = String(company[field] ?? '').trim();
    findings.push(...scanText(raw, field));
    const r = redactText(raw);
    redactions += r.count;
    payload[key] = r.text.slice(0, max) || 'Onbekend';
  }
  return { payload, findings, redactions, allowed: findings.length === 0 || confirmed };
}

/** Aanvullende, niet-persoonlijke beoordelingsgegevens voor de gespreksvoorbereiding. */
export function assessmentContext(result: RuleResult | null, cl: Classification | null): Record<string, string> {
  if (!result) return { beoordeling: 'Nog niet beoordeeld' };
  return {
    label: result.label,
    score: String(result.score),
    status: result.status,
    knock_out: result.knockOut ? 'ja' : 'nee',
    reden_knock_out: result.knockOutReden || '',
    onderbouwing: redactText(cl?.onderbouwing ?? '').text,
    ontbrekende_informatie: redactText(cl?.ontbrekende_informatie ?? '').text,
    aanbeveling: result.aanbeveling,
    bedrijfstype: cl?.bedrijfstype ?? 'onbekend',
  };
}
