/**
 * Integratielaag leadbeoordeling: de ORIGINELE leadbeoordelaar (Make-scenario + Claude) doet het werk.
 * Selectie -> controle -> privacyfilter -> Make-webhook (per lead) -> Claude-classificatie in Make ->
 * vaste rekenregels in Make -> antwoord terug -> de app rekent dezelfde regels na en vergelijkt.
 * Er bestaat geen gesimuleerde beoordeling: zonder ingestelde koppeling wordt niets beoordeeld.
 * Idempotent: een ongewijzigde, al beoordeelde lead wordt niet opnieuw verstuurd (geen dubbele AI-kosten).
 */
import crypto from 'node:crypto';
import { makeConfigured, type AppConfig } from './config';
import { Store, newId, now } from './store';
import type { Assessment, Lead, AssessmentStatus } from '../shared/types';
import { buildAiPayload } from '../shared/privacy';
import { applyRules, controlerenResult, normalizeClassification, RULES_VERSION, ClassificationError } from '../shared/scoring';

export interface SkipInfo { leadId: string; bedrijfsnaam: string; reden: string }

export function inputHash(payload: Record<string, string>): string {
  return crypto.createHash('sha256').update(RULES_VERSION + JSON.stringify(payload)).digest('hex');
}

export class MakeNotConfigured extends Error {}
export const NOT_CONFIGURED_MSG = 'Beoordeling nog niet uitgevoerd: de koppeling met de leadbeoordelaar in Make.com is nog niet ingesteld (zie Instellingen → Koppelingen).';

export class AssessmentService {
  /** Beoordelingen die nog in de wachtrij staan of waarvan het verzoek nog loopt (eigen time-out). */
  private active = new Set<string>();
  /** Moment waarop Make het verzoek accepteerde en het resultaat via de callback moet komen. */
  private acceptedAt = new Map<string, number>();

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
    if (!makeConfigured(this.cfg)) throw new MakeNotConfigured(NOT_CONFIGURED_MSG);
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
        mode: 'make', sentPayload: c.payload, status: 'in_behandeling', error: '', classification: null,
        result: null, makeResult: null, createdAt: now(), completedAt: null, review: null,
      };
      this.store.insert('assessments', a);
      this.store.update<Lead>('leads', ownerId, id, { latestAssessmentId: a.id });
      this.setLeadStatus(lead, 'in_behandeling');
      items.push({ lead, a });
    }
    if (!items.length) return { requestId: null, queued: 0, skipped };

    void this.sendAll(requestId, items.map((i) => i.a));
    return { requestId, queued: items.length, skipped };
  }

  /** Verstuurt de leads één voor één (met beperkte gelijktijdigheid) naar de Make-webhook. */
  private async sendAll(requestId: string, items: Assessment[]) {
    for (const a of items) this.active.add(a.id);
    const queue = [...items];
    const worker = async () => { for (let a = queue.shift(); a; a = queue.shift()) await this.sendOne(requestId, a); };
    await Promise.all(Array.from({ length: Math.min(this.cfg.makeConcurrency, queue.length) }, worker));
  }

  private async sendOne(requestId: string, a: Assessment) {
    const item = { id: a.itemRef, ...a.sentPayload };
    const callbackUrl = this.cfg.makeCallbackSecret && this.cfg.publicBaseUrl ? `${this.cfg.publicBaseUrl.replace(/\/+$/, '')}/api/integrations/make/callback` : '';
    const body = { requestId, rulesVersion: RULES_VERSION, ...(callbackUrl ? { callbackUrl } : {}), lead: item, leads: [item] };
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), this.cfg.makeTimeoutSeconds * 1000);
    try {
      const r = await fetch(this.cfg.makeWebhookUrl, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', 'x-make-apikey': this.cfg.makeWebhookSecret },
        body: JSON.stringify(body),
      });
      const text = await r.text();
      if (!r.ok) throw new Error(`Make antwoordde met status ${r.status}`);
      let json: any = null;
      try { json = JSON.parse(text); } catch { /* bijv. "Accepted": resultaat komt via de callback */ }
      if (json && Array.isArray(json.results)) this.handleResults(requestId, json.results);
      else if (json && (json.classification !== undefined || json.error)) this.complete(requestId, String(json.id ?? a.itemRef), json);
      else if (!callbackUrl) this.fail(a, 'Make gaf geen beoordeling terug. Controleer de module "Webhook response" in het scenario.');
      else this.acceptedAt.set(a.id, Date.now());
    } catch (e: any) {
      this.fail(a, e?.name === 'AbortError' ? `Make reageerde niet binnen ${this.cfg.makeTimeoutSeconds} seconden.` : `Versturen naar Make mislukt: ${e?.message ?? 'onbekende fout'}`);
    } finally { clearTimeout(t); this.active.delete(a.id); }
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
      const mr = r.make_result && typeof r.make_result === 'object' ? r.make_result : null;
      const makeResult = mr
        ? { score: Number(mr.score), label: String(mr.label).trim().toUpperCase(), status: String(mr.status ?? '').trim().toUpperCase(), ...(mr.subscores && typeof mr.subscores === 'object' ? { subscores: Object.fromEntries(Object.entries(mr.subscores).map(([k, v]) => [k, v === null || v === '' || String(v).toLowerCase() === 'onbekend' || Number(v) < 0 ? null : Number(v)])) } : {}) }
        : null;
      if (result.status !== 'OK') { leadStatus = 'controle_nodig'; reason = result.status === 'AANVULLEN' ? 'Kerngegevens ontbreken (AANVULLEN).' : 'Classificatie niet volledig leesbaar (CONTROLEREN).'; }
      const subDiff = makeResult?.subscores ? Object.entries(makeResult.subscores).some(([k, v]) => k in result.subscores && (result.subscores as any)[k] !== v) : false;
      if (makeResult && (makeResult.label !== result.label || makeResult.score !== result.score || subDiff)) {
        leadStatus = 'controle_nodig'; reason = `Afwijking tussen Make (${makeResult.label} ${makeResult.score}) en de app (${result.label} ${result.score}).`;
      }
      this.store.update<Assessment>('assessments', a.ownerId, a.id, { status: 'beoordeeld', classification: cl, result, makeResult, completedAt: now() });
      if (lead) {
        this.setLeadStatus(lead, leadStatus, reason);
        if (lead.commercialStatus === 'nieuw') this.store.update<Lead>('leads', lead.ownerId, lead.id, { commercialStatus: 'te_beoordelen' });
      }
      this.log(a.ownerId, a.leadId, 'beoordeling', `AI-beoordeling via Make (oorspronkelijke leadbeoordelaar): ${result.label}, score ${result.score} (${result.status}).`);
    } catch (e: any) {
      const res = controlerenResult(`Ongeldige classificatie: ${e?.message ?? 'onbekend'}`);
      this.store.update<Assessment>('assessments', a.ownerId, a.id, { status: 'beoordeeld', result: res, completedAt: now() });
      if (lead) this.setLeadStatus(lead, 'controle_nodig', 'Ongeldige of onvolledige AI-classificatie (CONTROLEREN).');
      this.log(a.ownerId, a.leadId, 'beoordeling', 'Beoordeling ontvangen maar onvolledig: handmatig controleren.');
    }
    return true;
  }

  /**
   * Legt een beoordeling vast die Make eerder al heeft uitgevoerd (bijv. de run van de leadbeoordelaar
   * op 2 december 2026). Er gaat niets naar Make of Claude: het opgeslagen antwoord van Make wordt via
   * dezelfde verwerking gehaald als een live antwoord, inclusief de nacontrole met de vaste regels.
   */
  recordMakeRun(lead: Lead, r: { classification: unknown; make_result: any }, at: string): Assessment | undefined {
    const p = buildAiPayload('leadbeoordeling', lead.company, true);
    const requestId = newId();
    const a: Assessment = {
      id: newId(), ownerId: lead.ownerId, leadId: lead.id, requestId, itemRef: crypto.randomBytes(8).toString('hex'), inputHash: inputHash(p.payload),
      mode: 'make', sentPayload: p.payload, status: 'in_behandeling', error: '', classification: null,
      result: null, makeResult: null, createdAt: at, completedAt: null, review: null,
    };
    this.store.insert('assessments', a);
    this.store.update<Lead>('leads', lead.ownerId, lead.id, { latestAssessmentId: a.id });
    this.complete(requestId, a.itemRef, r);
    return this.store.update<Assessment>('assessments', lead.ownerId, a.id, { completedAt: at });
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
      if (this.active.has(a.id) && this.cfg.makeTimeoutSeconds > 0) continue;
      const since = this.acceptedAt.get(a.id) ?? Date.parse(a.createdAt);
      if (since <= limit) { this.fail(a, `Geen antwoord van Make binnen ${this.cfg.makeTimeoutSeconds} seconden.`); this.acceptedAt.delete(a.id); }
    }
  }
}
