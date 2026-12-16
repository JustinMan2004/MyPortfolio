import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import type { AppConfig } from './config';
import { Store, newId, now } from './store';
import { authRouter, requireAuth, requireAppHeader } from './auth';
import { AssessmentService } from './assessment';
import { buildPrepPrompt, callClaude, checkPrep, loadCatalog, simulatePrep, type CatalogItem } from './preparation';
import type { Activity, ActivityType, Assessment, CommercialStatus, CompanyFields, CrmFields, FollowUp, Lead, Preparation, PrepContent, PublicConfig, AiLabel } from '../shared/types';
import { COMMERCIAL_STATUS_LABEL } from '../shared/types';
import { buildAiPayload, assessmentContext, scanCompany, type AiPurpose } from '../shared/privacy';
import { validateRows, type ImportField } from '../shared/importing';
import { DEMO_LEADS } from '../shared/demoData';

const COMPANY_KEYS: (keyof CompanyFields)[] = ['bedrijfsnaam', 'branche', 'land', 'typeKlant', 'omvang', 'website', 'opmerking', 'bron'];
const CRM_KEYS: (keyof CrmFields)[] = ['contactpersoon', 'functie', 'email', 'telefoon', 'interneNotities'];
const COMMERCIAL = Object.keys(COMMERCIAL_STATUS_LABEL) as CommercialStatus[];
const LABELS: AiLabel[] = ['WARM', 'TWIJFEL', 'KOUD'];

const str = (v: unknown, max = 300) => String(v ?? '').replace(/[\u0000-\u001F]/g, (c) => (c === '\n' ? c : ' ')).trim().slice(0, max);

export function createApp(cfg: AppConfig, store: Store, opts: { catalog?: CatalogItem[] } = {}) {
  const app = express();
  const catalog = opts.catalog ?? loadCatalog();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' });
    if (cfg.production) res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    next();
  });
  app.use('/api', express.json({ limit: '6mb' }));

  const log = (ownerId: string, leadId: string, type: ActivityType, text: string) =>
    store.insert<Activity>('activities', { id: newId(), ownerId, leadId, type, text: str(text, 2000), at: now() });
  const assessments = new AssessmentService(cfg, store, log);
  const timer = setInterval(() => assessments.expireStale(), 10_000);
  timer.unref();

  const settingsOf = (uid: string) => store.settings(uid, { retentionDays: cfg.retentionDays });

  const publicConfig = (uid?: string): PublicConfig => ({
    authMode: cfg.authMode, demoMode: cfg.demoMode, assessmentMode: cfg.assessmentMode, preparationMode: cfg.preparationMode,
    makeConfigured: !!cfg.makeWebhookUrl, claudeConfigured: !!cfg.anthropicApiKey, catalogItems: catalog.length,
    retentionDays: uid ? settingsOf(uid).retentionDays : cfg.retentionDays,
  });

  // ---------- publiek ----------
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) => res.json(publicConfig()));
  app.use('/api/auth', requireAppHeader, authRouter(cfg));

  // Make-callback: beveiligd met gedeeld geheim, niet met een gebruikerssessie.
  app.post('/api/integrations/make/callback', (req, res) => {
    const got = String(req.get('x-callback-secret') || '');
    const exp = cfg.makeCallbackSecret;
    if (!exp || got.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(exp))) return res.status(401).json({ error: 'Niet toegestaan' });
    const { requestId, results } = req.body ?? {};
    if (typeof requestId !== 'string' || !Array.isArray(results)) return res.status(400).json({ error: 'requestId en results zijn verplicht' });
    res.json(assessments.handleResults(requestId, results.slice(0, 500)));
  });

  // ---------- vanaf hier ingelogd ----------
  const api = express.Router();
  api.use(requireAppHeader, requireAuth(cfg));
  const uid = (req: Request) => req.user!.id;

  const leadView = (l: Lead) => {
    const a = l.latestAssessmentId ? store.get<Assessment>('assessments', l.ownerId, l.latestAssessmentId) : undefined;
    const lastDone = a?.status === 'beoordeeld' ? a : store.list<Assessment>('assessments', l.ownerId, (x) => x.leadId === l.id && x.status === 'beoordeeld').sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0];
    const finalLabel = lastDone?.review?.decision && lastDone.review.decision !== 'goedgekeurd' ? lastDone.review.finalLabel : lastDone?.result?.label ?? null;
    return { ...l, assessment: lastDone ?? null, pending: a?.status === 'in_behandeling', finalLabel };
  };

  api.get('/me/config', (req, res) => res.json({ ...publicConfig(uid(req)), user: req.user }));

  api.get('/leads', (req, res) => {
    res.json(store.list<Lead>('leads', uid(req)).map(leadView));
  });

  const sanitizeCompany = (b: any, base?: CompanyFields): CompanyFields => {
    const c = { ...(base ?? { bedrijfsnaam: '', branche: '', land: '', typeKlant: '', omvang: '', website: '', opmerking: '', bron: '' }) };
    for (const k of COMPANY_KEYS) if (b && b[k] !== undefined) c[k] = str(b[k], k === 'opmerking' ? 2000 : 500);
    return c;
  };
  const sanitizeCrm = (b: any, base?: CrmFields): CrmFields => {
    const c = { ...(base ?? { contactpersoon: '', functie: '', email: '', telefoon: '', interneNotities: '' }) };
    for (const k of CRM_KEYS) if (b && b[k] !== undefined) c[k] = str(b[k], k === 'interneNotities' ? 4000 : 300);
    return c;
  };

  const createLead = (ownerId: string, company: CompanyFields, crm: CrmFields, extra: Partial<Lead> = {}): Lead => {
    const findings = scanCompany(company);
    const lead: Lead = {
      id: newId(), ownerId, createdAt: now(), updatedAt: now(), externalId: '', company, crm, commercialStatus: 'nieuw',
      assessmentStatus: findings.length ? 'controle_nodig' : 'klaar_voor_beoordeling',
      assessmentStatusReason: findings.length ? 'Mogelijke persoonsgegevens in bedrijfsgegevens; eerst controleren.' : '',
      privacyFindings: findings, privacyConfirmedAt: null, isDemo: false, importBatchId: null, latestAssessmentId: null, ...extra,
    };
    return store.insert('leads', lead);
  };

  api.post('/leads', (req, res) => {
    const company = sanitizeCompany(req.body?.company);
    if (!company.bedrijfsnaam) return res.status(400).json({ error: 'Bedrijfsnaam is verplicht.' });
    const lead = createLead(uid(req), company, sanitizeCrm(req.body?.crm));
    log(uid(req), lead.id, 'import', 'Lead handmatig toegevoegd.');
    res.status(201).json(leadView(lead));
  });

  const getLeadOr404 = (req: Request, res: Response): Lead | null => {
    const l = store.get<Lead>('leads', uid(req), req.params.id);
    if (!l) { res.status(404).json({ error: 'Lead niet gevonden' }); return null; }
    return l;
  };

  api.get('/leads/:id', (req, res) => {
    const l = getLeadOr404(req, res); if (!l) return;
    const o = uid(req);
    res.json({
      lead: leadView(l),
      assessments: store.list<Assessment>('assessments', o, (a) => a.leadId === l.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      preparations: store.list<Preparation>('preparations', o, (p) => p.leadId === l.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      activities: store.list<Activity>('activities', o, (a) => a.leadId === l.id).sort((a, b) => b.at.localeCompare(a.at)),
      followUps: store.list<FollowUp>('followUps', o, (f) => f.leadId === l.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    });
  });

  api.patch('/leads/:id', (req, res) => {
    const l = getLeadOr404(req, res); if (!l) return;
    const patch: Partial<Lead> = { updatedAt: now() };
    if (req.body?.company) {
      patch.company = sanitizeCompany(req.body.company, l.company);
      if (!patch.company.bedrijfsnaam) return res.status(400).json({ error: 'Bedrijfsnaam is verplicht.' });
      const changed = COMPANY_KEYS.some((k) => patch.company![k] !== l.company[k]);
      if (changed) {
        patch.privacyFindings = scanCompany(patch.company);
        patch.privacyConfirmedAt = null;
        if (l.assessmentStatus !== 'in_behandeling') {
          patch.assessmentStatus = patch.privacyFindings.length ? 'controle_nodig' : l.latestAssessmentId ? l.assessmentStatus === 'verwerking_mislukt' ? 'verwerking_mislukt' : 'klaar_voor_beoordeling' : 'klaar_voor_beoordeling';
          patch.assessmentStatusReason = patch.privacyFindings.length ? 'Mogelijke persoonsgegevens in bedrijfsgegevens; eerst controleren.' : l.latestAssessmentId ? 'Gegevens gewijzigd: opnieuw beoordelen mogelijk.' : '';
        }
        log(l.ownerId, l.id, 'notitie', 'Bedrijfsgegevens bijgewerkt.');
      }
    }
    if (req.body?.crm) patch.crm = sanitizeCrm(req.body.crm, l.crm);
    if (req.body?.commercialStatus !== undefined) {
      if (!COMMERCIAL.includes(req.body.commercialStatus)) return res.status(400).json({ error: 'Onbekende status' });
      if (req.body.commercialStatus !== l.commercialStatus) {
        patch.commercialStatus = req.body.commercialStatus;
        log(l.ownerId, l.id, 'status', `Commerciële status: ${COMMERCIAL_STATUS_LABEL[l.commercialStatus]} → ${COMMERCIAL_STATUS_LABEL[req.body.commercialStatus as CommercialStatus]}.`);
      }
    }
    res.json(leadView(store.update<Lead>('leads', l.ownerId, l.id, patch)!));
  });

  const deleteLeads = (ownerId: string, ids: string[]) => {
    const set = new Set(ids);
    const n = store.remove('leads', ownerId, (l) => set.has(l.id));
    for (const c of ['assessments', 'preparations', 'activities', 'followUps'] as const) store.remove(c, ownerId, (r) => set.has(r.leadId));
    return n;
  };
  api.delete('/leads/:id', (req, res) => res.json({ deleted: deleteLeads(uid(req), [req.params.id]) }));
  api.post('/leads/bulk-delete', (req, res) => res.json({ deleted: deleteLeads(uid(req), (req.body?.ids ?? []).map(String)) }));

  // ---------- privacy ----------
  api.get('/leads/:id/ai-preview', (req, res) => {
    const l = getLeadOr404(req, res); if (!l) return;
    const purpose = (req.query.purpose === 'gespreksvoorbereiding' ? 'gespreksvoorbereiding' : 'leadbeoordeling') as AiPurpose;
    const p = buildAiPayload(purpose, l.company, !!l.privacyConfirmedAt);
    const a = leadView(l).assessment;
    res.json({
      purpose, payload: p.payload, findings: p.findings, redactions: p.redactions, allowed: p.allowed,
      context: purpose === 'gespreksvoorbereiding' ? assessmentContext(a?.result ?? null, a?.classification ?? null) : null,
      neverSent: ['Contactpersoon', 'Functie', 'E-mail', 'Telefoon', 'Interne notities', 'Contactmomenten', 'Vervolgacties'],
      destination: purpose === 'leadbeoordeling' ? (cfg.assessmentMode === 'make' ? 'Make.com → Claude (Anthropic)' : 'Simulatie (niets verlaat de server)') : (cfg.preparationMode === 'claude' ? 'Claude (Anthropic)' : 'Simulatie (niets verlaat de server)'),
    });
  });

  api.post('/leads/:id/privacy-confirm', (req, res) => {
    const l = getLeadOr404(req, res); if (!l) return;
    const patch: Partial<Lead> = { privacyConfirmedAt: now(), updatedAt: now() };
    if (l.assessmentStatus === 'controle_nodig' && l.privacyFindings.length) { patch.assessmentStatus = 'klaar_voor_beoordeling'; patch.assessmentStatusReason = 'Gecontroleerd: gevonden gegevens worden vervangen vóór verzending.'; }
    log(l.ownerId, l.id, 'privacy', 'Privacycontrole bevestigd: mogelijke persoonsgegevens worden vóór verzending verwijderd.');
    res.json(leadView(store.update<Lead>('leads', l.ownerId, l.id, patch)!));
  });

  // ---------- import ----------
  const existingRefs = (o: string) => store.list<Lead>('leads', o).map((l) => ({ id: l.id, bedrijfsnaam: l.company.bedrijfsnaam, land: l.company.land, website: l.company.website }));
  const readImport = (b: any) => {
    const headers: string[] = Array.isArray(b?.headers) ? b.headers.map((h: unknown) => str(h, 100)).slice(0, 60) : [];
    const rows: unknown[][] = Array.isArray(b?.rows) ? b.rows.slice(0, 1000) : [];
    const mapping: Record<string, ImportField> = b?.mapping && typeof b.mapping === 'object' ? b.mapping : {};
    return { headers, rows, mapping };
  };
  api.post('/import/validate', (req, res) => {
    const { headers, rows, mapping } = readImport(req.body);
    res.json(validateRows(rows, headers, mapping, existingRefs(uid(req))));
  });
  api.post('/import/commit', (req, res) => {
    const o = uid(req);
    const { headers, rows, mapping } = readImport(req.body);
    const includeDuplicates = req.body?.includeDuplicates === true;
    const v = validateRows(rows, headers, mapping, existingRefs(o));
    const batch = newId();
    const created: string[] = [];
    const skipped: { rowNumber: number; reden: string }[] = [];
    for (const r of v.rows) {
      if (r.status === 'leeg') continue;
      if (r.status === 'fout') { skipped.push({ rowNumber: r.rowNumber, reden: r.errors.join(' ') }); continue; }
      if (r.status === 'dubbel' && !includeDuplicates) { skipped.push({ rowNumber: r.rowNumber, reden: `Dubbel met "${r.duplicateOf}".` }); continue; }
      const val = r.values as Record<string, string>;
      const lead = createLead(o, sanitizeCompany(val), sanitizeCrm(val), { importBatchId: batch, externalId: str(val.externalId, 60) });
      log(o, lead.id, 'import', 'Geïmporteerd uit bestand' + (r.warnings.length ? ` (${r.warnings.length} waarschuwing(en))` : '') + '.');
      created.push(lead.id);
    }
    res.json({ batchId: batch, created: created.length, createdIds: created, skipped, summary: v.summary });
  });

  // ---------- beoordeling ----------
  api.post('/assessments', async (req, res) => {
    const ids: string[] = Array.isArray(req.body?.leadIds) ? req.body.leadIds.map(String).slice(0, 200) : [];
    if (!ids.length) return res.status(400).json({ error: 'Selecteer minimaal één lead.' });
    res.json(await assessments.start(uid(req), ids, req.body?.force === true));
  });
  api.post('/assessments/retry-failed', async (req, res) => {
    const ids = store.list<Lead>('leads', uid(req), (l) => l.assessmentStatus === 'verwerking_mislukt').map((l) => l.id);
    if (!ids.length) return res.json({ requestId: null, queued: 0, skipped: [] });
    res.json(await assessments.start(uid(req), ids, true));
  });
  api.post('/assessments/:id/review', (req, res) => {
    const o = uid(req);
    const a = store.get<Assessment>('assessments', o, req.params.id);
    if (!a || a.status !== 'beoordeeld' || !a.result) return res.status(404).json({ error: 'Beoordeling niet gevonden' });
    const decision = req.body?.decision;
    if (!['goedgekeurd', 'aangepast', 'afgewezen'].includes(decision)) return res.status(400).json({ error: 'Ongeldige beslissing' });
    const reason = str(req.body?.reason, 1000);
    if (decision !== 'goedgekeurd' && reason.length < 3) return res.status(400).json({ error: 'Geef een reden bij aanpassen of afwijzen.' });
    let finalLabel: AiLabel | null = decision === 'goedgekeurd' ? a.result.label : req.body?.finalLabel ?? null;
    if (decision === 'aangepast' && (!finalLabel || !LABELS.includes(finalLabel))) return res.status(400).json({ error: 'Kies het juiste label.' });
    if (finalLabel && !LABELS.includes(finalLabel)) finalLabel = null;
    const review = { decision, finalLabel, reason, reviewedAt: now(), reviewedBy: req.user!.name };
    store.update<Assessment>('assessments', o, a.id, { review });
    const lead = store.get<Lead>('leads', o, a.leadId);
    if (lead && lead.assessmentStatus === 'controle_nodig' && !lead.privacyFindings.length) store.update<Lead>('leads', o, lead.id, { assessmentStatus: 'beoordeeld', assessmentStatusReason: '' });
    log(o, a.leadId, 'controle', `Menselijke controle: ${decision}${finalLabel ? ' (label ' + finalLabel + ')' : ''}. AI-uitkomst was ${a.result.label}.${reason ? ' Reden: ' + reason : ''}`);
    res.json(store.get('assessments', o, a.id));
  });

  // ---------- gespreksvoorbereiding ----------
  api.post('/leads/:id/preparations', async (req, res) => {
    const l = getLeadOr404(req, res); if (!l) return;
    const p = buildAiPayload('gespreksvoorbereiding', l.company, !!l.privacyConfirmedAt);
    if (!p.allowed) return res.status(409).json({ error: 'Mogelijke persoonsgegevens gevonden. Controleer eerst de gegevens die naar AI gaan.' });
    const a = leadView(l).assessment;
    const ctx = assessmentContext(a?.result ?? null, a?.classification ?? null);
    let raw: unknown;
    try {
      raw = cfg.preparationMode === 'claude' ? await callClaude(cfg, buildPrepPrompt(p.payload, ctx, catalog)) : simulatePrep(p.payload, ctx);
    } catch (e: any) {
      return res.status(502).json({ error: `Gespreksvoorbereiding mislukt: ${e?.message ?? 'onbekende fout'}. Probeer het opnieuw.` });
    }
    const content = checkPrep(raw, ctx, catalog);
    const prep: Preparation = { id: newId(), ownerId: l.ownerId, leadId: l.id, mode: cfg.preparationMode, sentPayload: { ...p.payload, ...ctx }, content, editedContent: null, createdAt: now(), updatedAt: now() };
    store.insert('preparations', prep);
    log(l.ownerId, l.id, 'voorbereiding', cfg.preparationMode === 'claude' ? 'Gespreksvoorbereiding gemaakt met Claude.' : 'Gespreksvoorbereiding gemaakt (simulatie, geen AI).');
    res.status(201).json(prep);
  });
  const cleanPrep = (c: any): PrepContent => ({
    doel: str(c?.doel, 1000),
    openingsvragen: (Array.isArray(c?.openingsvragen) ? c.openingsvragen : []).slice(0, 6).map((q: any) => ({ vraag: str(q?.vraag, 500), waarom: str(q?.waarom, 500) })),
    navragen: (Array.isArray(c?.navragen) ? c.navragen : []).slice(0, 10).map((s: unknown) => str(s, 500)),
    bezwaren: (Array.isArray(c?.bezwaren) ? c.bezwaren : []).slice(0, 6).map((b: any) => ({ bezwaar: str(b?.bezwaar, 500), antwoord: str(b?.antwoord, 1000) })),
    producten: (Array.isArray(c?.producten) ? c.producten : []).slice(0, 3).map((p: any) => ({ artikelnummer: str(p?.artikelnummer, 20), naam: str(p?.naam, 200), reden: str(p?.reden, 500), vraag: str(p?.vraag, 500) })),
    genegeerd: Number(c?.genegeerd) || 0,
  });
  api.patch('/preparations/:id', (req, res) => {
    const p = store.get<Preparation>('preparations', uid(req), req.params.id);
    if (!p) return res.status(404).json({ error: 'Niet gevonden' });
    const updated = store.update<Preparation>('preparations', p.ownerId, p.id, { editedContent: cleanPrep(req.body?.content), updatedAt: now() });
    log(p.ownerId, p.leadId, 'voorbereiding', 'Gespreksvoorbereiding bewerkt.');
    res.json(updated);
  });
  api.delete('/preparations/:id', (req, res) => res.json({ deleted: store.remove('preparations', uid(req), (p) => p.id === req.params.id) }));
  api.get('/preparations', (req, res) => {
    const o = uid(req);
    const names = new Map(store.list<Lead>('leads', o).map((l) => [l.id, l.company.bedrijfsnaam]));
    res.json(store.list<Preparation>('preparations', o).map((p) => ({ ...p, bedrijfsnaam: names.get(p.leadId) ?? '' })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  });

  // ---------- CRM: activiteiten en vervolgacties ----------
  api.post('/leads/:id/activities', (req, res) => {
    const l = getLeadOr404(req, res); if (!l) return;
    const type = req.body?.type === 'contactmoment' ? 'contactmoment' : 'notitie';
    const text = str(req.body?.text, 4000);
    if (!text) return res.status(400).json({ error: 'Tekst is verplicht.' });
    res.status(201).json(log(l.ownerId, l.id, type, text));
  });
  api.delete('/activities/:id', (req, res) => res.json({ deleted: store.remove('activities', uid(req), (a) => a.id === req.params.id && (a.type === 'notitie' || a.type === 'contactmoment')) }));

  const validDate = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  api.get('/followups', (req, res) => {
    const o = uid(req);
    const names = new Map(store.list<Lead>('leads', o).map((l) => [l.id, l.company.bedrijfsnaam]));
    res.json(store.list<FollowUp>('followUps', o).map((f) => ({ ...f, bedrijfsnaam: names.get(f.leadId) ?? '' })).sort((a, b) => Number(a.done) - Number(b.done) || a.dueDate.localeCompare(b.dueDate)));
  });
  api.post('/followups', (req, res) => {
    const o = uid(req);
    const l = store.get<Lead>('leads', o, String(req.body?.leadId));
    if (!l) return res.status(404).json({ error: 'Lead niet gevonden' });
    const title = str(req.body?.title, 300);
    if (!title || !validDate(req.body?.dueDate)) return res.status(400).json({ error: 'Omschrijving en geldige datum zijn verplicht.' });
    const f = store.insert<FollowUp>('followUps', { id: newId(), ownerId: o, leadId: l.id, title, dueDate: req.body.dueDate, done: false, doneAt: null, createdAt: now() });
    log(o, l.id, 'vervolgactie', `Vervolgactie gepland voor ${req.body.dueDate}: ${title}`);
    res.status(201).json(f);
  });
  api.patch('/followups/:id', (req, res) => {
    const o = uid(req);
    const f = store.get<FollowUp>('followUps', o, req.params.id);
    if (!f) return res.status(404).json({ error: 'Niet gevonden' });
    const patch: Partial<FollowUp> = {};
    if (typeof req.body?.done === 'boolean') { patch.done = req.body.done; patch.doneAt = req.body.done ? now() : null; if (req.body.done) log(o, f.leadId, 'vervolgactie', `Vervolgactie afgerond: ${f.title}`); }
    if (req.body?.title !== undefined) patch.title = str(req.body.title, 300) || f.title;
    if (req.body?.dueDate !== undefined && validDate(req.body.dueDate)) patch.dueDate = req.body.dueDate;
    res.json(store.update<FollowUp>('followUps', o, f.id, patch));
  });
  api.delete('/followups/:id', (req, res) => res.json({ deleted: store.remove('followUps', uid(req), (f) => f.id === req.params.id) }));

  // ---------- dashboard ----------
  api.get('/dashboard', (req, res) => {
    const o = uid(req);
    const leads = store.list<Lead>('leads', o).map(leadView);
    const today = new Date().toISOString().slice(0, 10);
    const fu = store.list<FollowUp>('followUps', o, (f) => !f.done);
    const reviewed = store.list<Assessment>('assessments', o, (a) => !!a.review && !!a.result);
    const agree = reviewed.filter((a) => a.review!.decision === 'goedgekeurd' || (a.review!.decision === 'aangepast' && a.review!.finalLabel === a.result!.label)).length;
    const names = new Map(leads.map((l) => [l.id, l.company.bedrijfsnaam]));
    res.json({
      totaal: leads.length,
      warm: leads.filter((l) => l.finalLabel === 'WARM').length,
      twijfel: leads.filter((l) => l.finalLabel === 'TWIJFEL').length,
      koud: leads.filter((l) => l.finalLabel === 'KOUD').length,
      teBeoordelen: leads.filter((l) => ['nog_niet_beoordeeld', 'klaar_voor_beoordeling', 'controle_nodig', 'verwerking_mislukt'].includes(l.assessmentStatus)).length,
      controleNodig: leads.filter((l) => l.assessmentStatus === 'controle_nodig').length,
      mislukt: leads.filter((l) => l.assessmentStatus === 'verwerking_mislukt').length,
      inBehandeling: leads.filter((l) => l.assessmentStatus === 'in_behandeling').length,
      openVervolgacties: fu.length,
      vandaag: fu.filter((f) => f.dueDate <= today).map((f) => ({ ...f, bedrijfsnaam: names.get(f.leadId) ?? '' })).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      recentToegevoegd: [...leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
      recentBeoordeeld: leads.filter((l) => l.assessment?.completedAt).sort((a, b) => b.assessment!.completedAt!.localeCompare(a.assessment!.completedAt!)).slice(0, 5),
      overeenstemming: { gecontroleerd: reviewed.length, overeen: agree },
      demo: leads.some((l) => l.isDemo),
    });
  });

  // ---------- instellingen, export, verwijderen ----------
  api.get('/settings', (req, res) => res.json(settingsOf(uid(req))));
  api.patch('/settings', (req, res) => {
    const d = Math.round(Number(req.body?.retentionDays));
    if (!(d >= 7 && d <= 730)) return res.status(400).json({ error: 'Kies een bewaartermijn tussen 7 en 730 dagen.' });
    store.setSettings(uid(req), { retentionDays: d });
    res.json(settingsOf(uid(req)));
  });
  api.get('/export', (req, res) => {
    const o = uid(req);
    res.set('Content-Disposition', 'attachment; filename="mijn-gegevens-sales-assistant.json"');
    res.json({
      geexporteerdOp: now(), gebruiker: req.user,
      leads: store.list('leads', o), beoordelingen: store.list('assessments', o), gespreksvoorbereidingen: store.list('preparations', o),
      tijdlijn: store.list('activities', o), vervolgacties: store.list('followUps', o), instellingen: settingsOf(o),
    });
  });
  api.delete('/my-data', (req, res) => {
    if (req.body?.confirm !== 'VERWIJDEREN') return res.status(400).json({ error: 'Bevestig met VERWIJDEREN.' });
    store.deleteOwner(uid(req));
    res.json({ ok: true });
  });

  // ---------- demo ----------
  api.post('/demo/load', (req, res) => {
    if (!cfg.demoMode) return res.status(404).json({ error: 'Demonstratiemodus staat uit.' });
    const o = uid(req);
    deleteLeads(o, store.list<Lead>('leads', o, (l) => l.isDemo).map((l) => l.id));
    const created: Record<string, Lead> = {};
    for (const d of DEMO_LEADS) {
      const crm: CrmFields = { contactpersoon: d.contactpersoon ?? '', functie: d.functie ?? '', email: d.email ?? '', telefoon: d.telefoon ?? '', interneNotities: d.notities ?? '' };
      if (d.externalId === 'D-01') Object.assign(crm, { contactpersoon: 'J. Voorbeeld (fictief)', email: 'inkoop@noordkade-foodservice.example', telefoon: '+31 20 000 0000', interneNotities: 'Fictieve CRM-notitie: gaat nooit naar AI.' });
      const l = createLead(o, sanitizeCompany(d), crm, { isDemo: true, externalId: d.externalId });
      log(o, l.id, 'import', `Demodata geladen${d.scenario ? ' – scenario: ' + d.scenario : ''}.`);
      created[d.externalId] = l;
    }
    res.json({ created: Object.keys(created).length });
  });
  api.post('/demo/prepare-scenarios', async (req, res) => {
    // Vult de demo aan met beoordelingen (simulatie), een menselijke correctie, een gespreksvoorbereiding en vervolgacties.
    if (!cfg.demoMode) return res.status(404).json({ error: 'Demonstratiemodus staat uit.' });
    const o = uid(req);
    const demo = store.list<Lead>('leads', o, (l) => l.isDemo);
    const byExt = new Map(demo.map((l) => [l.externalId, l]));
    const skipFor = new Set(['D-05', 'D-17', 'D-22']);
    const ids = demo.filter((l) => !skipFor.has(l.externalId)).map((l) => l.id);
    if (cfg.assessmentMode !== 'simulatie') return res.status(409).json({ error: 'Demo-scenario\'s zijn alleen beschikbaar in simulatiemodus (geen echte AI-kosten).' });
    const r = await assessments.start(o, ids);
    await new Promise((ok) => setTimeout(ok, cfg.simulationDelayMs + 50));
    const corr = byExt.get('D-19');
    const ca = corr?.latestAssessmentId ? store.get<Assessment>('assessments', o, corr.latestAssessmentId) : undefined;
    if (ca?.result) {
      const finalLabel: AiLabel = ca.result.label === 'WARM' ? 'TWIJFEL' : 'WARM';
      store.update<Assessment>('assessments', o, ca.id, { review: { decision: 'aangepast', finalLabel, reason: 'Demo: accountmanager kent de markt en schat de kans anders in.', reviewedAt: now(), reviewedBy: req.user!.name } });
      log(o, corr!.id, 'controle', `Menselijke controle (demo): aangepast naar ${finalLabel}. AI-uitkomst was ${ca.result.label}.`);
    }
    const prepLead = byExt.get('D-21');
    if (prepLead) {
      const p = buildAiPayload('gespreksvoorbereiding', prepLead.company, false);
      const a = leadView(store.get<Lead>('leads', o, prepLead.id)!).assessment;
      const ctx = assessmentContext(a?.result ?? null, a?.classification ?? null);
      store.insert<Preparation>('preparations', { id: newId(), ownerId: o, leadId: prepLead.id, mode: 'simulatie', sentPayload: { ...p.payload, ...ctx }, content: checkPrep(simulatePrep(p.payload, ctx), ctx, catalog), editedContent: null, createdAt: now(), updatedAt: now() });
      store.update<Lead>('leads', o, prepLead.id, { commercialStatus: 'gesprek_gepland' });
      log(o, prepLead.id, 'voorbereiding', 'Gespreksvoorbereiding gemaakt (simulatie, demo).');
    }
    const today = new Date();
    const iso = (d: number) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10);
    const fuFor = (ext: string, title: string, d: number) => { const l = byExt.get(ext); if (l) store.insert<FollowUp>('followUps', { id: newId(), ownerId: o, leadId: l.id, title, dueDate: iso(d), done: false, doneAt: null, createdAt: now() }); };
    fuFor('D-01', 'Kennismakingsgesprek inplannen', 0);
    fuFor('D-21', 'Gesprek voeren met voorbereiding', 2);
    fuFor('D-06', 'Omvang navragen via website', 5);
    res.json({ ...r, scenarios: true });
  });
  api.delete('/demo', (req, res) => {
    const o = uid(req);
    res.json({ deleted: deleteLeads(o, store.list<Lead>('leads', o, (l) => l.isDemo).map((l) => l.id)) });
  });

  app.use('/api', api);

  // ---------- bewaartermijn ----------
  const purge = () => {
    for (const o of store.owners()) {
      const limit = new Date(Date.now() - settingsOf(o).retentionDays * 86400000).toISOString();
      store.remove('preparations', o, (p: Preparation) => p.updatedAt < limit);
      for (const a of store.list<Assessment>('assessments', o, (x) => x.createdAt < limit && Object.keys(x.sentPayload).length > 0)) {
        store.update<Assessment>('assessments', o, a.id, { sentPayload: {} });
      }
    }
  };
  purge();
  const purgeTimer = setInterval(purge, 6 * 3600_000);
  purgeTimer.unref();

  return { app, assessments, purge };
}
