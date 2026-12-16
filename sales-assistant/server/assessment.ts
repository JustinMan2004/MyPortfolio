/**
 * Integratielaag leadbeoordeling.
 * Selectie -> controle -> privacyfilter -> Make (of simulatie) -> Claude-classificatie -> vaste regels -> resultaat.
 * Idempotent: een ongewijzigde, al beoordeelde lead wordt niet opnieuw verstuurd (geen dubbele AI-kosten).
 */
import crypto from 'node:crypto';
import type { AppConfig } from './config';
import { Store, newId, now } from './store';
import type { Assessment, Lead, AssessmentStatus } from '../shared/types';
import { buildAiPayload } from '../shared/privacy';
import { applyRules, controlerenResult, normalizeClassification, RULES_VERSION, ClassificationError } from '../shared/scoring';
import { simulateClassification } from './simulation';

export interface SkipInfo { leadId: string; bedrijfsnaam: string; reden: string }

export function inputHash(payload: Record<string, string>): string {
  return crypto.createHash('sha256').update(RULES_VERSION + JSON.stringify(payload)).digest('hex');
}

export class AssessmentService {
  constructor(private cfg: AppConfig, private store: Store, private log: (ownerId: string, leadId: string, type: any, text: string) => void) {}

  private setLeadStatus(lead: Lead, status: AssessmentStatus, reason = '') {
    this.store.update<Lead>('leads', lead.ownerId, lead.id, { assessmentStatus: status, assessmentStatusReason: reason, updatedAt: now() });
  }

  /** Bepaalt per lead of hij verstuurd mag worden, zonder iets te versturen. */
  check(lead: Lead, force: boolean): { ok: true; payload: Record<string, string>; hash: string } | { ok: false; reden: string; status?: AssessmentStatus } {
    if (!lead.company.bedrijfsnaam.trim()) return { ok: false, reden: 'Bedrijfsnaam ontbreekt.', status: 'controle_nodig' };
    if (lead.assessmentStatus === 'in_behandeling') return { ok: false, reden: 'Wordt al beoordeeld.' };
    const p = buildAiPayload('leadbeoordeling', lead.company, !!lead.privacyConfirmedAt);
    if (!p.allowed) return { ok: false, reden: 'Mogelijke persoonsgegevens gevonden; eerst controleren.', status: 'controle_nodig' };
    const hash = inputHash(p.payload);
    if (!force && lead.latestAssessmentId) {
      const prev = this.store.get<Assessment>('assessments', lead.ownerId, lead.latestAssessmentId);
      if (prev && prev.status === 'beoordeeld' && prev.inputHash === hash) return { ok: false, reden: 'Ongewijzigd en al beoordeeld (geen nieuwe AI-kosten).' };
    }
    return { ok: true, payload: p.payload, hash };
  }

  async start(ownerId: string, leadIds: string[], force = false): Promise<{ requestId: string | null; queued: number; skipped: SkipInfo[] }> {
    const skipped: SkipInfo[] = [];
    const items: { lead: Lead; a: Assessment }[] = [];
    const requestId = newId();
    for (const id of [...new Set(leadIds)]) {
      const lead = this.store.get<Lead>('leads', ownerId, id);
      if (!lead) continue;
      const c = this.check(lead, force);
      if (!c.ok) {
        skipped.push({ leadId: id, bedrijfsnaam: lead.company.bedrijfsnaam, reden: c.reden });
        if (c.status) this.setLeadStatus(lead, c.status, c.reden);
        continue;
      }
      const a: Assessment = {
        id: newId(), ownerId, leadId: id, requestId, itemRef: crypto.randomBytes(8).toString('hex'), inputHash: c.hash,
        mode: this.cfg.assessmentMode, sentPayload: c.payload, status: 'in_behandeling', error: '', classification: null,
        result: null, makeResult: null, createdAt: now(), completedAt: null, review: null,
      };
      this.store.insert('assessments', a);
      this.store.update<Lead>('leads', ownerId, id, { latestAssessmentId: a.id });
      this.setLeadStatus(lead, 'in_behandeling');
      items.push({ lead, a });
    }
    if (!items.length) return { requestId: null, queued: 0, skipped };

    if (this.cfg.assessmentMode === 'simulatie') {
      setTimeout(() => {
        for (const { a } of items) this.complete(a.requestId, a.itemRef, { classification: simulateClassification(a.sentPayload) });
      }, this.cfg.simulationDelayMs);
    } else {
      void this.sendToMake(requestId, items.map((i) => i.a));
    }
    return { requestId, queued: items.length, skipped };
  }

  private async sendToMake(requestId: string, items: Assessment[]) {
    const callbackUrl = `${this.cfg.publicBaseUrl.replace(/\/+$/, '')}/api/integrations/make/callback`;
    const body = {
      requestId, callbackUrl, rulesVersion: RULES_VERSION,
      leads: items.map((a) => ({ id: a.itemRef, ...a.sentPayload })),
    };
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 30_000);
      const r = await fetch(this.cfg.makeWebhookUrl, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', 'x-make-apikey': this.cfg.makeWebhookSecret },
        body: JSON.stringify(body),
      });
      clearTimeout(t);
      if (!r.ok) throw new Error(`Make antwoordde met status ${r.status}`);
      const text = await r.text();
      let json: any = null;
      try { json = JSON.parse(text); } catch { /* "Accepted": resultaat komt via callback */ }
      if (json && Array.isArray(json.results)) this.handleResults(requestId, json.results);
    } catch (e: any) {
      for (const a of items) this.fail(a, e?.name === 'AbortError' ? 'Make reageerde niet binnen 30 seconden.' : `Versturen naar Make mislukt: ${e?.message ?? 'onbekende fout'}`);
    }
  }

  /** Verwerkt resultaten (uit het webhook-antwoord of de callback). Dubbele callbacks worden genegeerd. */
  handleResults(requestId: string, results: any[]): { processed: number; ignored: number } {
    let processed = 0, ignored = 0;
    for (const r of results) {
      const ok = this.complete(requestId, String(r?.id ?? ''), r);
      ok ? processed++ : ignored++;
    }
    return { processed, ignored };
  }

  complete(requestId: string, itemRef: string, r: { classification?: unknown; error?: string; make_result?: any }): boolean {
    const a = this.store.findAssessmentByRef(requestId, itemRef);
    if (!a || a.status !== 'in_behandeling') return false;
    const lead = this.store.get<Lead>('leads', a.ownerId, a.leadId);
    if (r.error || r.classification === undefined) {
      this.fail(a, r.error ? String(r.error).slice(0, 300) : 'Geen classificatie ontvangen.');
      return true;
    }
    let raw: unknown = r.classification;
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = null; } }
    let leadStatus: AssessmentStatus = 'beoordeeld';
    let reason = '';
    try {
      const cl = normalizeClassification(raw);
      let result;
      try { result = applyRules(cl, lead?.company.land ?? ''); }
      catch (e) { if (e instanceof ClassificationError) result = controlerenResult(e.message); else throw e; }
      const makeResult = r.make_result && typeof r.make_result === 'object'
        ? { score: Number(r.make_result.score), label: String(r.make_result.label), status: String(r.make_result.status) } : null;
      if (result.status !== 'OK') { leadStatus = 'controle_nodig'; reason = result.status === 'AANVULLEN' ? 'Kerngegevens ontbreken (AANVULLEN).' : 'Classificatie niet volledig leesbaar (CONTROLEREN).'; }
      if (makeResult && (makeResult.label !== result.label || makeResult.score !== result.score)) {
        leadStatus = 'controle_nodig'; reason = `Afwijking tussen Make (${makeResult.label} ${makeResult.score}) en de app (${result.label} ${result.score}).`;
      }
      this.store.update<Assessment>('assessments', a.ownerId, a.id, { status: 'beoordeeld', classification: cl, result, makeResult, completedAt: now() });
      if (lead) {
        this.setLeadStatus(lead, leadStatus, reason);
        if (lead.commercialStatus === 'nieuw') this.store.update<Lead>('leads', lead.ownerId, lead.id, { commercialStatus: 'te_beoordelen' });
      }
      this.log(a.ownerId, a.leadId, 'beoordeling', `${a.mode === 'simulatie' ? 'Gesimuleerde beoordeling' : 'AI-beoordeling via Make'}: ${result.label}, score ${result.score} (${result.status}).`);
    } catch (e: any) {
      const res = controlerenResult(`Ongeldige classificatie: ${e?.message ?? 'onbekend'}`);
      this.store.update<Assessment>('assessments', a.ownerId, a.id, { status: 'beoordeeld', result: res, completedAt: now() });
      if (lead) this.setLeadStatus(lead, 'controle_nodig', 'Ongeldige of onvolledige AI-classificatie (CONTROLEREN).');
      this.log(a.ownerId, a.leadId, 'beoordeling', 'Beoordeling ontvangen maar onvolledig: handmatig controleren.');
    }
    return true;
  }

  fail(a: Assessment, error: string) {
    if (a.status !== 'in_behandeling') return;
    this.store.update<Assessment>('assessments', a.ownerId, a.id, { status: 'mislukt', error, completedAt: now() });
    const lead = this.store.get<Lead>('leads', a.ownerId, a.leadId);
    if (lead && lead.latestAssessmentId === a.id) this.setLeadStatus(lead, 'verwerking_mislukt', error);
    this.log(a.ownerId, a.leadId, 'beoordeling', 'Beoordeling mislukt: ' + error);
  }

  /** Verzoeken zonder antwoord binnen de time-out worden als mislukt gemarkeerd. */
  expireStale() {
    const limit = Date.now() - this.cfg.makeTimeoutSeconds * 1000;
    for (const a of this.store.allPendingAssessments()) {
      const simLimit = Date.now() - Math.max(60_000, this.cfg.simulationDelayMs * 10);
      if (Date.parse(a.createdAt) < (a.mode === 'make' ? limit : simLimit)) this.fail(a, a.mode === 'make' ? `Geen antwoord van Make binnen ${this.cfg.makeTimeoutSeconds} seconden.` : 'Simulatie onderbroken (bijv. door een herstart). Probeer opnieuw.');
    }
  }
}
