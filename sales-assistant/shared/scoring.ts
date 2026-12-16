/**
 * Vaste scoringsregels – 1-op-1 overgenomen uit het Make-scenario
 * "Leadbeoordelaar Jan Zandbergen v2 (sprint 6)" (modules 7–11).
 * Claude levert alleen de classificatie; deze functie bepaalt score, label en status.
 * Wijzig deze regels alleen samen met het Make-scenario en verhoog dan RULES_VERSION.
 */
import type { AiLabel, Classification, RuleResult, RuleStatus } from './types';

export const RULES_VERSION = 'S6-v2';

export const EU_LANDEN = [
  'oostenrijk', 'belgië', 'bulgarije', 'kroatië', 'cyprus', 'tsjechië', 'denemarken', 'estland', 'finland',
  'frankrijk', 'duitsland', 'griekenland', 'hongarije', 'ierland', 'italië', 'letland', 'litouwen', 'luxemburg',
  'malta', 'nederland', 'polen', 'portugal', 'roemenië', 'slowakije', 'slovenië', 'spanje', 'zweden',
];
export const EUROPA_NIET_EU = [
  'verenigd koninkrijk', 'zwitserland', 'noorwegen', 'ijsland', 'liechtenstein', 'servië', 'bosnië en herzegovina',
  'albanië', 'noord-macedonië', 'montenegro', 'moldavië', 'oekraïne', 'turkije', 'kosovo',
];

export const BEDRIJFSTYPES = [
  'groothandel', 'vleeshandel', 'horeca_keten', 'horeca_los', 'retail_keten', 'retail_los',
  'voedingsindustrie', 'nonfood_klein_voedingsschap', 'nonfood', 'onbekend',
] as const;

export const AANBEVELING = {
  knockOut: 'Niet opvolgen: valt af op de knock-out.',
  warm: 'Binnen twee weken contact opnemen voor een kennismaking; gesprek voorbereiden met de gespreksvoorbereider.',
  twijfelAanvullen: 'Eerst de ontbrekende gegevens aanvullen en de lead daarna opnieuw laten beoordelen.',
  twijfel: 'Salesmedewerker beslist; eerst navragen of er inkoopbehoefte is voor kip of convenience.',
  koud: 'Lage prioriteit: niet actief opvolgen.',
};

export class ClassificationError extends Error {}

/** Zet "1.603", "Onbekend", "" en getallen om zoals Make doet; onleesbaar = fout (status CONTROLEREN). */
export function parseAantal(v: unknown): number {
  let s = String(v ?? '').toLowerCase().trim().replace('onbekend', '-1').replace(/\./g, '').replace(/ /g, '');
  if (s === '') s = '-1';
  const n = Number(s);
  if (Number.isNaN(n)) throw new ClassificationError(`aantal niet leesbaar: "${String(v)}"`);
  return n;
}

const ja = (v: unknown) => String(v ?? '').toLowerCase().trim() === 'ja';

function pick(map: Record<string, number>, key: string, dflt: number): number {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : dflt;
}

export function landPunten(land: string): number {
  const l = String(land ?? '').toLowerCase().trim();
  if (l === '') return -1;
  if (EU_LANDEN.includes(l)) return 10;
  if (EUROPA_NIET_EU.includes(l)) return 5;
  return 2;
}

export function applyRules(cl: Classification, land: string): RuleResult {
  const bt = String(cl.bedrijfstype ?? '').toLowerCase().trim();
  const nL = parseAantal(cl.aantal_locaties);
  const nK = parseAantal(cl.aantal_klanten);
  const vlees = ja(cl.vlees_of_kip_genoemd);
  const ink = ja(cl.inkoopaanwijzing);
  const koClaude = ja(cl.knock_out);

  const pS = pick({ groothandel: 25, vleeshandel: 25, horeca_keten: 25, horeca_los: 25, retail_keten: 15, retail_los: 15, voedingsindustrie: 15, nonfood_klein_voedingsschap: 5, nonfood: 0 }, bt, -1);
  const pT = pick({ groothandel: 20, vleeshandel: 15, horeca_keten: 15, retail_keten: 10, voedingsindustrie: 10, horeca_los: 5, retail_los: 5, nonfood_klein_voedingsschap: 0, nonfood: 0 }, bt, -1);
  const sL = nL >= 20 ? 20 : nL >= 5 ? 14 : nL >= 2 ? 8 : nL >= 1 ? 3 : -1;
  const sK = nK > 1000 ? 20 : nK >= 200 ? 14 : nK >= 50 ? 8 : nK >= 1 ? 3 : -1;
  const pA = vlees ? 15 : pick({ groothandel: 10, vleeshandel: 15, retail_keten: 10, retail_los: 10, voedingsindustrie: 10, horeca_keten: 6, horeca_los: 6, nonfood_klein_voedingsschap: 0, nonfood: 0 }, bt, -1);
  const pL = landPunten(land);
  const pI = ink ? 10 : pick({ groothandel: 5, vleeshandel: 5, horeca_keten: 5, retail_keten: 5 }, bt, 0);

  const ko = koClaude || bt === 'nonfood' || bt === 'nonfood_klein_voedingsschap';
  const pSc = Math.max(sL, sK);
  const som = Math.max(0, pS) + Math.max(0, pT) + Math.max(0, pA) + Math.max(0, pL) + Math.max(0, pI) + Math.max(0, pSc);
  const kern = (pS < 0 ? 1 : 0) + (pT < 0 ? 1 : 0) + (pSc < 0 ? 1 : 0);
  const score = ko ? 0 : som;

  let label: AiLabel;
  if (ko) label = 'KOUD';
  else if (som >= 75) label = kern > 0 || pSc === 3 ? 'TWIJFEL' : 'WARM';
  else if (som >= 50) label = 'TWIJFEL';
  else label = 'KOUD';

  const status: RuleStatus = ko ? 'OK' : kern > 0 ? 'AANVULLEN' : 'OK';

  let aanbeveling: string;
  if (ko) aanbeveling = AANBEVELING.knockOut;
  else if (label === 'WARM') aanbeveling = AANBEVELING.warm;
  else if (label === 'TWIJFEL') aanbeveling = kern > 0 ? AANBEVELING.twijfelAanvullen : AANBEVELING.twijfel;
  else aanbeveling = AANBEVELING.koud;

  const o = (v: number) => (v < 0 ? null : v);
  let toelichting = `Som deelscores ${som}.`;
  if (!ko && som >= 75 && label === 'TWIJFEL') {
    toelichting += kern > 0
      ? ' Score is 75 of hoger, maar er ontbreken kerngegevens; daarom TWIJFEL.'
      : ' Score is 75 of hoger, maar de schaal is minimaal (1 locatie of klant); daarom TWIJFEL.';
  }
  if (ko) toelichting = 'Knock-out: score 0 en label KOUD.';

  return {
    rulesVersion: RULES_VERSION,
    score,
    label,
    status,
    knockOut: ko,
    knockOutReden: ko ? (String(cl.knock_out_reden || '').trim() || (bt.startsWith('nonfood') ? 'Geen voeding als kernactiviteit.' : '')) : '',
    aanbeveling,
    subscores: { sectorfit: o(pS), typeAfnemer: o(pT), schaal: o(pSc), assortiment: o(pA), land: o(pL), inkoop: pI },
    kernOntbrekend: kern,
    toelichting,
  };
}

/** Resultaat bij een onleesbare classificatie (Make: status CONTROLEREN). */
export function controlerenResult(reden: string): RuleResult {
  return {
    rulesVersion: RULES_VERSION, score: 0, label: 'KOUD', status: 'CONTROLEREN', knockOut: false, knockOutReden: '',
    aanbeveling: 'Handmatig controleren: de AI-classificatie was niet volledig of niet leesbaar.',
    subscores: { sectorfit: null, typeAfnemer: null, schaal: null, assortiment: null, land: null, inkoop: null },
    kernOntbrekend: 3, toelichting: reden,
  };
}

export const VERPLICHTE_VELDEN: (keyof Classification)[] = [
  'bedrijfstype', 'knock_out', 'aantal_locaties', 'aantal_klanten', 'vlees_of_kip_genoemd', 'inkoopaanwijzing',
];

/** Controleert en normaliseert een classificatie zoals Claude/Make die teruggeeft. */
export function normalizeClassification(raw: unknown): Classification {
  if (!raw || typeof raw !== 'object') throw new ClassificationError('geen JSON-object');
  const r = raw as Record<string, unknown>;
  const missing = VERPLICHTE_VELDEN.filter((k) => r[k] === undefined || r[k] === null || r[k] === '');
  if (missing.length) throw new ClassificationError('ontbrekende velden: ' + missing.join(', '));
  const s = (k: string) => (r[k] === undefined || r[k] === null ? '' : String(r[k]).slice(0, 2000));
  return {
    bedrijfstype: s('bedrijfstype'), knock_out: s('knock_out'), knock_out_reden: s('knock_out_reden'),
    aantal_locaties: s('aantal_locaties'), aantal_klanten: s('aantal_klanten'),
    vlees_of_kip_genoemd: s('vlees_of_kip_genoemd'), inkoopaanwijzing: s('inkoopaanwijzing'),
    inkoopaanwijzing_tekst: s('inkoopaanwijzing_tekst'), onderbouwing: s('onderbouwing'), bronnen: s('bronnen'),
    zekerheid: s('zekerheid'), ontbrekende_informatie: s('ontbrekende_informatie'),
  };
}
