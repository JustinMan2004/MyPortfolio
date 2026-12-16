import type { Assessment, Lead, AiLabel } from '../shared/types';
export type LeadView = Lead & {
  assessment: Assessment | null; pending: boolean; finalLabel: AiLabel | null;
  /** Alleen in het leadoverzicht. */
  volgendeActie?: { title: string; dueDate: string; teLaat: boolean } | null;
  laatsteContact?: string | null;
};
