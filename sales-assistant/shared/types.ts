/** Gedeelde typen voor frontend en backend. */

export type AiLabel = 'WARM' | 'TWIJFEL' | 'KOUD';
export type RuleStatus = 'OK' | 'AANVULLEN' | 'CONTROLEREN';

export type AssessmentStatus =
  | 'nog_niet_beoordeeld'
  | 'klaar_voor_beoordeling'
  | 'in_behandeling'
  | 'beoordeeld'
  | 'controle_nodig'
  | 'verwerking_mislukt';

export const ASSESSMENT_STATUS_LABEL: Record<AssessmentStatus, string> = {
  nog_niet_beoordeeld: 'Nog niet beoordeeld',
  klaar_voor_beoordeling: 'Klaar voor beoordeling',
  in_behandeling: 'In behandeling',
  beoordeeld: 'Beoordeeld',
  controle_nodig: 'Controle nodig',
  verwerking_mislukt: 'Verwerking mislukt',
};

export type CommercialStatus =
  | 'nieuw'
  | 'te_beoordelen'
  | 'interessant'
  | 'contact_opgenomen'
  | 'gesprek_gepland'
  | 'opvolgen'
  | 'afgesloten'
  | 'niet_interessant';

export const COMMERCIAL_STATUS_LABEL: Record<CommercialStatus, string> = {
  nieuw: 'Nieuw',
  te_beoordelen: 'Te beoordelen',
  interessant: 'Interessant',
  contact_opgenomen: 'Contact opgenomen',
  gesprek_gepland: 'Gesprek gepland',
  opvolgen: 'Opvolgen',
  afgesloten: 'Afgesloten',
  niet_interessant: 'Niet interessant',
};

/** Bedrijfsgegevens: de enige gegevens die (na filtering) naar AI mogen. */
export interface CompanyFields {
  bedrijfsnaam: string;
  branche: string;
  land: string;
  typeKlant: string;
  omvang: string;
  website: string;
  opmerking: string;
  bron: string;
}

/** CRM-gegevens: gaan NOOIT automatisch naar AI. */
export interface CrmFields {
  contactpersoon: string;
  functie: string;
  email: string;
  telefoon: string;
  interneNotities: string;
}

export interface Lead {
  id: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  externalId: string;
  company: CompanyFields;
  crm: CrmFields;
  commercialStatus: CommercialStatus;
  assessmentStatus: AssessmentStatus;
  assessmentStatusReason: string;
  /** Gevonden mogelijke persoonsgegevens in velden die naar AI zouden gaan. */
  privacyFindings: PrivacyFinding[];
  /** Gebruiker heeft de gefilterde versie gecontroleerd en akkoord gegeven. */
  privacyConfirmedAt: string | null;
  isDemo: boolean;
  importBatchId: string | null;
  latestAssessmentId: string | null;
}

export interface Classification {
  bedrijfstype: string;
  knock_out: string;
  knock_out_reden: string;
  aantal_locaties: string | number;
  aantal_klanten: string | number;
  vlees_of_kip_genoemd: string;
  inkoopaanwijzing: string;
  inkoopaanwijzing_tekst: string;
  onderbouwing: string;
  bronnen: string;
  zekerheid: string;
  ontbrekende_informatie: string;
}

export interface SubScores {
  sectorfit: number | null; // max 25
  typeAfnemer: number | null; // max 20
  schaal: number | null; // max 20
  assortiment: number | null; // max 15
  land: number | null; // max 10
  inkoop: number | null; // max 10
}

export interface RuleResult {
  rulesVersion: string;
  score: number;
  label: AiLabel;
  status: RuleStatus;
  knockOut: boolean;
  knockOutReden: string;
  aanbeveling: string;
  subscores: SubScores;
  kernOntbrekend: number;
  toelichting: string;
}

export type AssessmentMode = 'make' | 'simulatie';

export interface HumanReview {
  decision: 'goedgekeurd' | 'aangepast' | 'afgewezen';
  /** Het label dat volgens de accountmanager juist is. */
  finalLabel: AiLabel | null;
  reason: string;
  reviewedAt: string;
  reviewedBy: string;
}

export interface Assessment {
  id: string;
  ownerId: string;
  leadId: string;
  requestId: string;
  /** Opaque referentie die naar Make gaat (geen interne ID's of persoonsgegevens). */
  itemRef: string;
  inputHash: string;
  mode: AssessmentMode;
  sentPayload: Record<string, string>;
  status: 'in_behandeling' | 'beoordeeld' | 'mislukt';
  error: string;
  classification: Classification | null;
  /** Originele uitkomst van de vaste regels: wordt nooit overschreven. */
  result: RuleResult | null;
  /** Uitkomst die Make zelf berekende (ter controle), indien meegestuurd. */
  makeResult: { score: number; label: string; status: string } | null;
  createdAt: string;
  completedAt: string | null;
  review: HumanReview | null;
}

export interface PrepContent {
  doel: string;
  openingsvragen: { vraag: string; waarom: string }[];
  navragen: string[];
  bezwaren: { bezwaar: string; antwoord: string }[];
  producten: { artikelnummer: string; naam: string; reden: string; vraag: string }[];
  genegeerd: number;
}

export interface Preparation {
  id: string;
  ownerId: string;
  leadId: string;
  mode: 'claude' | 'simulatie';
  sentPayload: Record<string, string>;
  content: PrepContent;
  editedContent: PrepContent | null;
  createdAt: string;
  updatedAt: string;
}

export type ActivityType =
  | 'notitie'
  | 'contactmoment'
  | 'status'
  | 'beoordeling'
  | 'controle'
  | 'voorbereiding'
  | 'vervolgactie'
  | 'import'
  | 'privacy';

export interface Activity {
  id: string;
  ownerId: string;
  leadId: string;
  type: ActivityType;
  text: string;
  at: string;
}

export interface FollowUp {
  id: string;
  ownerId: string;
  leadId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  done: boolean;
  doneAt: string | null;
  createdAt: string;
}

export interface PrivacyFinding {
  field: string;
  type: 'e-mailadres' | 'telefoonnummer' | 'iban' | 'bsn-achtig nummer' | 'persoonsaanduiding' | 'persoonlijk profiel';
  preview: string;
}

export interface PublicConfig {
  authMode: 'development' | 'supabase';
  demoMode: boolean;
  assessmentMode: AssessmentMode;
  preparationMode: 'claude' | 'simulatie';
  makeConfigured: boolean;
  claudeConfigured: boolean;
  catalogItems: number;
  retentionDays: number;
}
