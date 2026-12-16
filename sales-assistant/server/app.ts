import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { aiModelLabel, claudeConfigured, claudeVia, makeConfigured, type AppConfig } from './config';
import { Store, newId, now } from './store';
import { authRouter, requireAuth, requireAppHeader } from './auth';
import { AssessmentService, MakeNotConfigured } from './assessment';
import { buildPrepPrompt, checkPrep, generatePrep, loadCatalog, type CatalogItem } from './preparation';
import { ClaudeNotConfigured } from './claude';
import { researchCompany, type ResearchOutcome } from './research';
import type { Activity, ActivityType, Assessment, CommercialStatus, CompanyFields, CrmFields, FieldOrigin, FollowUp, Lead, Preparation, PrepContent, PublicConfig, AiLabel, ResearchInfo } from '../shared/types';
import { COMMERCIAL_STATUS_LABEL, EMPTY_COMPANY, EMPTY_CRM } from '../shared/types';
import { buildAiPayload, assessmentContext, scanCompany, type AiPurpose } from '../shared/privacy';
import { validateRows, normalizeName, normalizeWebsite, type ImportField } from '../shared/importing';

const COMPANY_KEYS = Object.keys(EMPTY_COMPANY) as (keyof CompanyFields)[];
const CRM_KEYS = Object.keys(EMPTY_CRM) as (keyof CrmFields)[];
const ORIGINS: FieldOrigin[] = ['openbaar', 'handmatig', 'import', 'voorbeeld'];
const PREP_NOT_CONFIGURED = 'Gespreksvoorbereiding nog niet beschikbaar: de Claude-koppeling is nog niet ingesteld (zie Instellingen → Koppelingen).';
const RESEARCH_NOT_CONFIGURED = 'Bedrijfsinformatie opzoeken is nog niet beschikbaar: de Claude-koppeling is nog niet ingesteld (zie Instellingen → Koppelingen).';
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
    authMode: cfg.authMode, makeConfigured: makeConfigured(cfg), claudeConfigured: claudeConfigured(cfg), claudeModel: aiModelLabel(cfg), claudeVia: claudeVia(cfg),
    catalogItems: catalog.length, retentionDays: uid ? settingsOf(uid).retentionDays : cfg.retentionDays, practiceCaseNotice: cfg.practiceCaseNotice,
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

  /** Vult ontbrekende velden aan voor leads uit eerdere versies. */
  const normalizeLead = (l: Lead): Lead => ({ ...l, company: { ...EMPTY_COMPANY, ...l.company }, crm: { ...EMPTY_CRM, ...l.crm }, herkomst: l.herkomst ?? {}, research: l.research ?? null });

  const leadView = (raw: Lead) => {
    const l = normalizeLead(raw);
    const a = l.latestAssessmentId ? store.get<Assessment>('assessments', l.ownerId, l.latestAssessmentId) : undefined;
    const lastDone = a?.status === 'beoordeeld' ? a : store.list<Assessment>('assessments', l.ownerId, (x) => x.leadId === l.id && x.status === 'beoordeeld').sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0];
    const finalLabel = lastDone?.review?.decision && lastDone.review.decision !== 'goedgekeurd' ? lastDone.review.finalLabel : lastDone?.result?.label ?? null;
    return { ...l, assessment: lastDone ?? null, pending: a?.status === 'in_behandeling', finalLabel };
  };

  api.get('/me/config', (req, res) => res.json({ ...publicConfig(uid(req)), user: req.user }));

  api.get('/leads', (req, res) => {
    const o = uid(req);
    const today = new Date().toISOString().slice(0, 10);
    const next = new Map<string, FollowUp>();
    for (const f of store.list<FollowUp>('followUps', o, (x) => !x.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate))) if (!next.has(f.leadId)) next.set(f.leadId, f);
    const lastContact = new Map<string, string>();
    for (const a of store.list<Activity>('activities', o, (x) => x.type === 'contactmoment')) if ((lastContact.get(a.leadId) ?? '') < a.at) lastContact.set(a.leadId, a.at);
    res.json(store.list<Lead>('leads', o).map((l) => {
      const f = next.get(l.id);
      return { ...leadView(l), volgendeActie: f ? { title: f.title, dueDate: f.dueDate, teLaat: f.dueDate < today } : null, laatsteContact: lastContact.get(l.id) ?? null };
    }));
  });

  const sanitizeCompany = (b: any, base?: CompanyFields): CompanyFields => {
    const c = { ...EMPTY_COMPANY, ...(base ?? {}) };
    for (const k of COMPANY_KEYS) if (b && b[k] !== undefined) c[k] = str(b[k], ['opmerking', 'omschrijving'].includes(k) ? 2000 : k === 'bron' ? 1000 : 500);
    return c;
  };
  const sanitizeCrm = (b: any, base?: CrmFields): CrmFields => {
    const c = { ...EMPTY_CRM, ...(base ?? {}) };
    for (const k of CRM_KEYS) if (b && b[k] !== undefined) c[k] = str(b[k], k === 'interneNotities' ? 4000 : 300);
    return c;
  };
  const sanitizeHerkomst = (b: any): Record<string, FieldOrigin> => {
    const out: Record<string, FieldOrigin> = {};
    if (b && typeof b === 'object') for (const [k, v] of Object.entries(b)) if (ORIGINS.includes(v as FieldOrigin) && /^(company|crm)\.\w+$/.test(k)) out[k] = v as FieldOrigin;
    return out;
  };
  /** Herkomst voor alle ingevulde velden die nog geen herkomst hebben. */
  const fillHerkomst = (company: CompanyFields, crm: CrmFields, origin: FieldOrigin, base: Record<string, FieldOrigin> = {}) => {
    const h = { ...base };
    for (const k of COMPANY_KEYS) if (company[k] && !h['company.' + k]) h['company.' + k] = origin;
    for (const k of CRM_KEYS) if (crm[k] && !h['crm.' + k]) h['crm.' + k] = origin;
    return h;
  };

  /** Eén klantprofiel per bedrijf: zelfde genormaliseerde naam + land, of zelfde websitedomein. */
  const findDuplicate = (ownerId: string, c: CompanyFields, exceptId = ''): Lead | undefined => {
    const n = normalizeName(c.bedrijfsnaam), land = c.land.trim().toLowerCase(), w = normalizeWebsite(c.website);
    return store.list<Lead>('leads', ownerId, (l) => l.id !== exceptId).find((l) =>
      (n && normalizeName(l.company.bedrijfsnaam) === n && (l.company.land || '').trim().toLowerCase() === land) || (!!w && normalizeWebsite(l.company.website) === w));
  };

  const createLead = (ownerId: string, company: CompanyFields, crm: CrmFields, extra: Partial<Lead> = {}): Lead => {
    const findings = scanCompany(company);
    const lead: Lead = {
      id: newId(), ownerId, createdAt: now(), updatedAt: now(), externalId: '', company, crm, commercialStatus: 'nieuw',
      assessmentStatus: findings.length ? 'controle_nodig' : 'klaar_voor_beoordeling',
      assessmentStatusReason: findings.length ? 'Mogelijke persoonsgegevens in bedrijfsgegevens; eerst controleren.' : '',
      privacyFindings: findings, privacyConfirmedAt: null, isDemo: false, importBatchId: null, latestAssessmentId: null,
      herkomst: {}, research: null, ...extra,
    };
    return store.insert('leads', lead);
  };

  // Opgezochte profielen worden kort op de server bewaard, zodat de herkomst "openbaar" betrouwbaar is.
  const researchCache = new Map<string, { ownerId: string; outcome: ResearchOutcome; at: number }>();
  const cacheResearch = (ownerId: string, outcome: ResearchOutcome) => {
    for (const [k, v] of researchCache) if (Date.now() - v.at > 3600_000) researchCache.delete(k);
    const token = crypto.randomBytes(12).toString('hex');
    researchCache.set(token, { ownerId, outcome, at: Date.now() });
    return token;
  };

  api.post('/leads', (req, res) => {
    const o = uid(req);
    const company = sanitizeCompany(req.body?.company);
    if (!company.bedrijfsnaam) return res.status(400).json({ error: 'Bedrijfsnaam is verplicht.' });
    const dup = findDuplicate(o, company);
    if (dup) return res.status(409).json({ error: `Dit bedrijf staat al in je leads: "${dup.company.bedrijfsnaam}".`, existingId: dup.id });
    const crm = sanitizeCrm(req.body?.crm);
    let herkomst = sanitizeHerkomst(req.body?.herkomst);
    let research: ResearchInfo | null = null;
    const cached = typeof req.body?.researchToken === 'string' ? researchCache.get(req.body.researchToken) : undefined;
    if (cached && cached.ownerId === o && cached.outcome.profile) {
      const pc = cached.outcome.profile.company;
      for (const k of COMPANY_KEYS) if (company[k] && pc[k] === company[k]) herkomst['company.' + k] = 'openbaar';
      if (crm.algemeenTelefoon && crm.algemeenTelefoon === cached.outcome.profile.algemeenTelefoon) herkomst['crm.algemeenTelefoon'] = 'openbaar';
      if (crm.algemeenEmail && crm.algemeenEmail === cached.outcome.profile.algemeenEmail) herkomst['crm.algemeenEmail'] = 'openbaar';
      research = cached.outcome.info;
    }
    herkomst = fillHerkomst(company, crm, 'handmatig', herkomst);
    const lead = createLead(o, company, crm, { herkomst, research });
    log(o, lead.id, 'import', research ? 'Lead toegevoegd met opgezochte openbare bedrijfsinformatie.' : 'Lead handmatig toegevoegd.');
    res.status(201).json(leadView(lead));
  });

  // ---------- bedrijfsinformatie opzoeken (Claude + webzoeken) ----------
  api.post('/research', async (req, res) => {
    if (!claudeConfigured(cfg)) return res.status(409).json({ error: RESEARCH_NOT_CONFIGURED });
    const q = { naam: str(req.body?.naam, 200), website: str(req.body?.website, 200), land: str(req.body?.land, 80), plaats: str(req.body?.plaats, 120) };
    if (!q.naam && !q.website) return res.status(400).json({ error: 'Vul een bedrijfsnaam of website in.' });
    try {
      const outcome = await researchCompany(cfg, q);
      const token = outcome.profile ? cacheResearch(uid(req), outcome) : null;
      const dup = outcome.profile ? findDuplicate(uid(req), sanitizeCompany(outcome.profile.company)) : undefined;
      res.json({ ...outcome, token, duplicate: dup ? { id: dup.id, bedrijfsnaam: dup.company.bedrijfsnaam } : null, sent: q });
    } catch (e: any) {
      if (e instanceof ClaudeNotConfigured) return res.status(409).json({ error: RESEARCH_NOT_CONFIGURED });
      res.status(502).json({ error: `Opzoeken mislukt: ${e?.message ?? 'onbekende fout'}. Probeer het opnieuw of vul de gegevens handmatig in.` });
    }
  });

  /** Zoekt informatie op voor een bestaande lead en vult alleen LEGE velden aan (niets van de gebruiker wordt overschreven). */
  const researchExisting = async (ownerId: string, leadId: string, override?: { naam?: string; website?: string; land?: string }) => {
    const l0 = store.get<Lead>('leads', ownerId, leadId);
    if (!l0) return null;
    const l = normalizeLead(l0);
    const bezig: ResearchInfo = { status: 'bezig', at: now(), model: aiModelLabel(cfg), zekerheid: '', bronnen: [], ontbrekend: [], kandidaten: [], toelichting: '', error: '' };
    store.update<Lead>('leads', ownerId, leadId, { research: bezig });
    try {
      const outcome = await researchCompany(cfg, { naam: override?.naam || l.company.bedrijfsnaam, website: override?.website ?? l.company.website, land: override?.land ?? l.company.land, plaats: l.company.plaats });
      const cur = store.get<Lead>('leads', ownerId, leadId);
      if (!cur) return null;
      const c = normalizeLead(cur);
      const patch: Partial<Lead> = { research: outcome.info, updatedAt: now() };
      if (outcome.profile) {
        const company = { ...c.company }, crm = { ...c.crm }, herkomst = { ...c.herkomst };
        let filled = 0;
        for (const k of COMPANY_KEYS) {
          const v = str(outcome.profile.company[k], 2000);
          if (v && !company[k] && k !== 'bedrijfsnaam') { company[k] = v; herkomst['company.' + k] = 'openbaar'; filled++; }
        }
        if (outcome.profile.algemeenTelefoon && !crm.algemeenTelefoon) { crm.algemeenTelefoon = outcome.profile.algemeenTelefoon; herkomst['crm.algemeenTelefoon'] = 'openbaar'; }
        if (outcome.profile.algemeenEmail && !crm.algemeenEmail) { crm.algemeenEmail = outcome.profile.algemeenEmail; herkomst['crm.algemeenEmail'] = 'openbaar'; }
        Object.assign(patch, { company, crm, herkomst });
        const findings = scanCompany(company);
        patch.privacyFindings = findings;
        if (c.assessmentStatus !== 'in_behandeling') {
          patch.assessmentStatus = findings.length ? 'controle_nodig' : 'klaar_voor_beoordeling';
          patch.assessmentStatusReason = findings.length ? 'Mogelijke persoonsgegevens in bedrijfsgegevens; eerst controleren.' : c.latestAssessmentId ? 'Gegevens aangevuld: opnieuw beoordelen mogelijk.' : '';
        }
        log(ownerId, leadId, 'onderzoek', `Openbare bedrijfsinformatie opgezocht (${filled} veld(en) aangevuld, ${outcome.info.bronnen.length} bron(nen)).`);
      } else {
        log(ownerId, leadId, 'onderzoek', outcome.info.status === 'meerdere' ? 'Meerdere bedrijven gevonden met deze naam: kies het juiste bedrijf.' : 'Onvoldoende openbare informatie gevonden.');
      }
      return store.update<Lead>('leads', ownerId, leadId, patch);
    } catch (e: any) {
      store.update<Lead>('leads', ownerId, leadId, { research: { ...bezig, status: 'mislukt', error: String(e?.message ?? 'onbekende fout').slice(0, 300) } });
      log(ownerId, leadId, 'onderzoek', 'Opzoeken van bedrijfsinformatie mislukt.');
      throw e;
    }
  };

  api.post('/leads/:id/research', async (req, res) => {
    if (!claudeConfigured(cfg)) return res.status(409).json({ error: RESEARCH_NOT_CONFIGURED });
    const l = getLeadOr404(req, res); if (!l) return;
    try {
      const u = await researchExisting(uid(req), l.id, req.body?.kandidaat ? { naam: str(req.body.kandidaat.naam, 200), website: str(req.body.kandidaat.website, 200), land: str(req.body.kandidaat.land, 80) } : undefined);
      res.json(u ? leadView(u) : null);
    } catch (e: any) {
      res.status(502).json({ error: `Opzoeken mislukt: ${e?.message ?? 'onbekende fout'}.` });
    }
  });

  api.post('/research/bulk', (req, res) => {
    if (!claudeConfigured(cfg)) return res.status(409).json({ error: RESEARCH_NOT_CONFIGURED });
    const o = uid(req);
    const ids: string[] = (Array.isArray(req.body?.leadIds) ? req.body.leadIds : []).map(String).slice(0, 100);
    const todo = ids.filter((id) => { const l = store.get<Lead>('leads', o, id); return l && l.research?.status !== 'bezig'; });
    for (const id of todo) store.update<Lead>('leads', o, id, { research: { status: 'bezig', at: now(), model: aiModelLabel(cfg), zekerheid: '', bronnen: [], ontbrekend: [], kandidaten: [], toelichting: 'In de wachtrij…', error: '' } });
    const queue = [...todo];
    const worker = async () => { for (let id = queue.shift(); id; id = queue.shift()) { try { await researchExisting(o, id); } catch { /* status staat op mislukt */ } } };
    void Promise.all([worker(), worker()]);
    res.json({ queued: todo.length });
  });

  const getLeadOr404 = (req: Request, res: Response): Lead | null => {
    const l = store.get<Lead>('leads', uid(req), req.params.id);
    if (!l) { res.status(404).json({ error: 'Lead niet gevonden' }); return null; }
    return normalizeLead(l);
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
      const changedKeys = COMPANY_KEYS.filter((k) => patch.company![k] !== l.company[k]);
      const changed = changedKeys.length > 0;
      if (changed && findDuplicate(l.ownerId, patch.company, l.id)) return res.status(409).json({ error: 'Er bestaat al een klantprofiel met deze naam en dit land, of met deze website.' });
      if (changed) {
        patch.herkomst = { ...l.herkomst };
        for (const k of changedKeys) { if (patch.company[k]) patch.herkomst['company.' + k] = 'handmatig'; else delete patch.herkomst['company.' + k]; }
        patch.privacyFindings = scanCompany(patch.company);
        patch.privacyConfirmedAt = null;
        if (l.assessmentStatus !== 'in_behandeling') {
          patch.assessmentStatus = patch.privacyFindings.length ? 'controle_nodig' : l.latestAssessmentId ? l.assessmentStatus === 'verwerking_mislukt' ? 'verwerking_mislukt' : 'klaar_voor_beoordeling' : 'klaar_voor_beoordeling';
          patch.assessmentStatusReason = patch.privacyFindings.length ? 'Mogelijke persoonsgegevens in bedrijfsgegevens; eerst controleren.' : l.latestAssessmentId ? 'Gegevens gewijzigd: opnieuw beoordelen mogelijk.' : '';
        }
        log(l.ownerId, l.id, 'notitie', 'Bedrijfsgegevens bijgewerkt.');
      }
    }
    if (req.body?.crm) {
      patch.crm = sanitizeCrm(req.body.crm, l.crm);
      const h = { ...(patch.herkomst ?? l.herkomst) };
      const asExample = req.body?.crmHerkomst === 'voorbeeld';
      for (const k of CRM_KEYS) if (patch.crm[k] !== l.crm[k]) { if (patch.crm[k]) h['crm.' + k] = asExample && k !== 'interneNotities' ? 'voorbeeld' : 'handmatig'; else delete h['crm.' + k]; }
      patch.herkomst = h;
    }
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
      destination: purpose === 'leadbeoordeling' ? 'Make.com (oorspronkelijke leadbeoordelaar) → Claude (Anthropic)' : claudeVia(cfg) === 'make' ? 'Make.com (AI-route) → Claude (ingebouwd in Make)' : `Claude (Anthropic, model ${cfg.anthropicModel})`,
      configured: purpose === 'leadbeoordeling' ? makeConfigured(cfg) : claudeConfigured(cfg),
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
      const company = sanitizeCompany(val), crm = sanitizeCrm(val);
      const lead = createLead(o, company, crm, { importBatchId: batch, externalId: str(val.externalId, 60), herkomst: fillHerkomst(company, crm, 'import') });
      log(o, lead.id, 'import', 'Geïmporteerd uit bestand' + (r.warnings.length ? ` (${r.warnings.length} waarschuwing(en))` : '') + '.');
      created.push(lead.id);
    }
    res.json({ batchId: batch, created: created.length, createdIds: created, skipped, summary: v.summary });
  });

  /** De 20 leads uit de Make-run van 2 december 2026, met de beoordeling die Make toen gaf. */
  api.post('/import/make-run', (req, res) => {
    const o = uid(req);
    let data: { leads: { externalId: string; company: Partial<CompanyFields>; classification: unknown; make_result: any; beoordeeldOp: string; profiel?: Record<string, string> }[] };
    try { data = JSON.parse(fs.readFileSync(path.resolve(process.env.MAKE_RUN_FILE || 'server/config/make-run-2026-12-02.json'), 'utf8')); }
    catch { return res.status(500).json({ error: 'Het bestand met de Make-resultaten is niet gevonden.' }); }
    const batch = newId();
    const created: string[] = [];
    const skipped: { bedrijfsnaam: string; reden: string }[] = [];
    for (const row of data.leads) {
      const company = sanitizeCompany(row.company);
      const dup = findDuplicate(o, company);
      if (dup) { skipped.push({ bedrijfsnaam: company.bedrijfsnaam, reden: 'Staat al in je leads.' }); continue; }
      const lead = createLead(o, company, { ...EMPTY_CRM }, { importBatchId: batch, externalId: str(row.externalId, 60), herkomst: fillHerkomst(company, EMPTY_CRM, 'import') });
      log(o, lead.id, 'import', 'Geïmporteerd uit de leadbeoordelaar in Make (run van 2 december 2026).');
      const fresh = store.get<Lead>('leads', o, lead.id)!;
      assessments.recordMakeRun(fresh, { classification: row.classification, make_result: row.make_result }, row.beoordeeldOp);
      // Openbare bedrijfsinformatie (officiële websites/handelsregister) pas ná de Make-run toevoegen,
      // zodat de beoordeling van 2 december blijft zoals Make hem kreeg.
      const pr = row.profiel;
      if (pr) {
        const cur = store.get<Lead>('leads', o, lead.id)!;
        const keys = ['website', 'plaats', 'adres', 'omschrijving', 'assortiment', 'verkoopkanalen'] as const;
        const comp = { ...cur.company };
        const her = { ...cur.herkomst };
        for (const k of keys) if (pr[k] && !comp[k]) { comp[k] = str(pr[k], 500); her[k] = 'openbaar'; }
        const crm = { ...cur.crm, algemeenTelefoon: str(pr.algemeenTelefoon, 60), algemeenEmail: str(pr.algemeenEmail, 120) };
        if (crm.algemeenTelefoon) her.algemeenTelefoon = 'openbaar';
        if (crm.algemeenEmail) her.algemeenEmail = 'openbaar';
        store.update<Lead>('leads', o, lead.id, { company: comp, crm, herkomst: her });
        if (pr.bronProfiel) log(o, lead.id, 'onderzoek', `Bedrijfsinformatie aangevuld uit openbare bron: ${str(pr.bronProfiel, 200)}.`);
      }
      created.push(lead.id);
    }
    res.json({ batchId: batch, created: created.length, createdIds: created, skipped });
  });

  // ---------- beoordeling ----------
  api.post('/assessments', async (req, res) => {
    const ids: string[] = Array.isArray(req.body?.leadIds) ? req.body.leadIds.map(String).slice(0, 200) : [];
    if (!ids.length) return res.status(400).json({ error: 'Selecteer minimaal één lead.' });
    try { res.json(await assessments.start(uid(req), ids, req.body?.force === true)); }
    catch (e) { if (e instanceof MakeNotConfigured) return res.status(409).json({ error: e.message }); throw e; }
  });
  api.post('/assessments/retry-failed', async (req, res) => {
    const ids = store.list<Lead>('leads', uid(req), (l) => l.assessmentStatus === 'verwerking_mislukt').map((l) => l.id);
    if (!ids.length) return res.json({ requestId: null, queued: 0, skipped: [] });
    try { res.json(await assessments.start(uid(req), ids, true)); }
    catch (e) { if (e instanceof MakeNotConfigured) return res.status(409).json({ error: e.message }); throw e; }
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
    if (!claudeConfigured(cfg)) return res.status(409).json({ error: PREP_NOT_CONFIGURED });
    const a = leadView(l).assessment;
    const ctx = assessmentContext(a?.result ?? null, a?.classification ?? null);
    let raw: unknown, model = aiModelLabel(cfg);
    try {
      ({ raw, model } = await generatePrep(cfg, buildPrepPrompt(p.payload, ctx, catalog)));
    } catch (e: any) {
      if (e instanceof ClaudeNotConfigured) return res.status(409).json({ error: PREP_NOT_CONFIGURED });
      return res.status(502).json({ error: `Gespreksvoorbereiding mislukt: ${e?.message ?? 'onbekende fout'}. Probeer het opnieuw.` });
    }
    const content = checkPrep(raw, ctx, catalog);
    const prep: Preparation = { id: newId(), ownerId: l.ownerId, leadId: l.id, mode: 'claude', model, sentPayload: { ...p.payload, ...ctx }, content, editedContent: null, createdAt: now(), updatedAt: now() };
    store.insert('preparations', prep);
    log(l.ownerId, l.id, 'voorbereiding', `Gespreksvoorbereiding gemaakt met Claude (${model}).`);
    res.status(201).json(prep);
  });
  const strList = (x: unknown, n: number, max = 500) => (Array.isArray(x) ? x : []).slice(0, n).map((s: unknown) => str(s, max)).filter(Boolean);
  const cleanPrep = (c: any): PrepContent => ({
    samenvatting: str(c?.samenvatting, 2000),
    waaromInteressant: str(c?.waaromInteressant, 2000),
    analyseBeoordeling: str(c?.analyseBeoordeling, 2000),
    klantbehoeften: strList(c?.klantbehoeften, 8),
    productgroepen: strList(c?.productgroepen, 5),
    kansen: strList(c?.kansen, 6),
    verdiepend: strList(c?.verdiepend, 10),
    vervolgstappen: strList(c?.vervolgstappen, 6),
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
    const assessed = leads.filter((l) => l.assessment?.result);
    res.json({
      totaal: leads.length,
      beoordeeld: assessed.length,
      onbeoordeeld: leads.length - assessed.length,
      interessantst: assessed.filter((l) => l.finalLabel === 'WARM' || l.finalLabel === 'TWIJFEL')
        .sort((a, b) => (a.finalLabel === b.finalLabel ? 0 : a.finalLabel === 'WARM' ? -1 : 1) || b.assessment!.result!.score - a.assessment!.result!.score).slice(0, 5),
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

  // ---------- opruimen van oude fictieve demogegevens uit eerdere versies ----------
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
