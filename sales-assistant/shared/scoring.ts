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

/** Eén regel in "Opbouw van de leadscore" (alleen weergave; de rekenregels staan hierboven in applyRules). */
export interface ScoreRow {
  criterium: string;
  classificatie: string;
  rekenregel: string;
  punten: number | null;
  max: number;
  onderbouwing: string;
}

export const MAX_SCORE = 100;

/** Rekenregels in gewone taal, 1-op-1 met applyRules en het Make-scenario (modules 8–11). */
export const REKENREGELS = {
  sectorfit: 'groothandel, vleeshandel, horeca_keten, horeca_los = 25; retail_keten, retail_los, voedingsindustrie = 15; nonfood_klein_voedingsschap = 5; nonfood = 0; onbekend = onbekend (kernveld ontbreekt)',
  typeAfnemer: 'groothandel = 20; vleeshandel, horeca_keten = 15; retail_keten, voedingsindustrie = 10; horeca_los, retail_los = 5; nonfood(_klein_voedingsschap) = 0; onbekend = onbekend (kernveld ontbreekt)',
  schaal: 'hoogste van: locaties ≥20 = 20, ≥5 = 14, ≥2 = 8, ≥1 = 3 en klanten >1000 = 20, ≥200 = 14, ≥50 = 8, ≥1 = 3; beide onbekend = onbekend (kernveld ontbreekt)',
  assortiment: 'vlees/kip/diepvries genoemd = 15; anders: vleeshandel = 15; groothandel, retail, voedingsindustrie = 10; horeca = 6; nonfood = 0; onbekend = onbekend',
  land: 'EU-land = 10; Europees land buiten de EU = 5; ander land = 2; leeg = onbekend',
  inkoop: 'concrete inkoopaanwijzing = 10; anders groothandel, vleeshandel, horeca_keten, retail_keten = 5; overig = 0',
};

export const LABELREGELS = [
  'Knock-out (Claude: knock_out = ja, of bedrijfstype nonfood / nonfood_klein_voedingsschap): score 0, label KOUD, status OK.',
  'Som ≥ 75: WARM, behalve als een kernveld (sectorfit, type afnemer, schaal) onbekend is of de schaal 3 punten is: dan TWIJFEL.',
  'Som 50–74: TWIJFEL.',
  'Som < 50: KOUD.',
  'Status: AANVULLEN als een kernveld onbekend is; CONTROLEREN als de AI-classificatie onvolledig of onleesbaar is; anders OK.',
];

export function landCategorie(land: string): string {
  const p = landPunten(land);
  return p === 10 ? 'EU-land' : p === 5 ? 'Europees land buiten de EU' : p === 2 ? 'land buiten Europa (of niet herkend)' : 'onbekend';
}

export function scoreBreakdown(cl: Classification | null, land: string, r: RuleResult): ScoreRow[] {
  const bt = cl?.bedrijfstype || 'onbekend';
  const s = r.subscores;
  return [
    { criterium: 'Sectorfit', classificatie: `bedrijfstype: ${bt}`, rekenregel: REKENREGELS.sectorfit, punten: s.sectorfit, max: 25, onderbouwing: cl?.onderbouwing || '' },
    { criterium: 'Type afnemer', classificatie: `bedrijfstype: ${bt}`, rekenregel: REKENREGELS.typeAfnemer, punten: s.typeAfnemer, max: 20, onderbouwing: '' },
    { criterium: 'Schaal', classificatie: `locaties: ${cl?.aantal_locaties ?? 'Onbekend'}; klanten: ${cl?.aantal_klanten ?? 'Onbekend'}`, rekenregel: REKENREGELS.schaal, punten: s.schaal, max: 20, onderbouwing: '' },
    { criterium: 'Assortiment', classificatie: `vlees/kip genoemd: ${cl?.vlees_of_kip_genoemd ?? 'Onbekend'}`, rekenregel: REKENREGELS.assortiment, punten: s.assortiment, max: 15, onderbouwing: '' },
    { criterium: 'Land', classificatie: `${land || 'Onbekend'} (${landCategorie(land)})`, rekenregel: REKENREGELS.land, punten: s.land, max: 10, onderbouwing: '' },
    { criterium: 'Inkoopaanwijzing', classificatie: `inkoopaanwijzing: ${cl?.inkoopaanwijzing ?? 'Onbekend'}`, rekenregel: REKENREGELS.inkoop, punten: s.inkoop, max: 10, onderbouwing: cl?.inkoopaanwijzing_tekst || '' },
  ];
}
