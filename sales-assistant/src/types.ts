import type { Assessment, Lead, AiLabel } from '../shared/types';
export type LeadView = Lead & { assessment: Assessment | null; pending: boolean; finalLabel: AiLabel | null };
