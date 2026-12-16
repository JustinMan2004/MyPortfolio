import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { startApp, client, until, wait, COMPANY, CRM } from './helpers';

/** Uniek testbedrijf (eigen website), want de app staat maar één profiel per bedrijf toe. */
const co = (naam: string) => ({ ...COMPANY, bedrijfsnaam: naam, website: naam.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.example' });
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../server/config';
import { EMPTY_COMPANY as EMPTY } from '../shared/types';

describe('authenticatie en toegang', () => {
  let s: Awaited<ReturnType<typeof startApp>>;
  beforeAll(async () => { s = await startApp(); });
  afterAll(() => s.close());

  it('A1 zonder login geen toegang tot gegevens', async () => {
    const c = client(s.base);
    expect((await c.get('/api/leads')).status).toBe(401);
    expect((await c.get('/api/dashboard')).status).toBe(401);
  });
  it('A2 wijzigend verzoek zonder app-header wordt geweigerd (CSRF)', async () => {
    const c = client(s.base);
    await c.login();
    const r = await c.post('/api/leads', { company: COMPANY }, { 'x-requested-with': 'iets-anders' });
    expect(r.status).toBe(403);
  });
  it('A3 gebruikers zien elkaars gegevens niet', async () => {
    const a = client(s.base), b = client(s.base);
    await a.login('a'); await b.login('b');
    const lead = (await a.post('/api/leads', { company: COMPANY })).body;
    expect((await b.get('/api/leads/' + lead.id)).status).toBe(404);
    expect((await b.patch('/api/leads/' + lead.id, { commercialStatus: 'afgesloten' })).status).toBe(404);
    expect((await b.get('/api/leads')).body.find((l: any) => l.id === lead.id)).toBeUndefined();
    expect((await b.post('/api/assessments', { leadIds: [lead.id] })).body.queued).toBe(0);
  });
  it('A4 vervalste sessiecookie wordt geweigerd', async () => {
    const r = await fetch(s.base + '/api/leads', { headers: { cookie: 'jzsa_session=eyJ1Ijp7ImlkIjoieCJ9fQ.vals' } });
    expect(r.status).toBe(401);
  });
  it('A5 ontwikkel-login is in productie niet toegestaan', () => {
    expect(() => loadConfig({ production: true, authMode: 'development' })).toThrow(/niet toegestaan in productie/);
  });
  it('A6 uitloggen beëindigt de sessie', async () => {
    const c = client(s.base);
    await c.login();
    await c.post('/api/auth/logout');
    expect((await c.get('/api/leads')).status).toBe(401);
  });
});

describe('import, beoordeling via (nagebootst) Make-scenario, controle en CRM', () => {
  let s: Awaited<ReturnType<typeof startApp>>;
  const c = () => client(s.base);
  let u: ReturnType<typeof client>;
  beforeAll(async () => { s = await startApp(); u = c(); await u.login(); });
  afterAll(() => s.close());

  it('F1 import: geldige regels blijven behouden, fouten en dubbelen worden overgeslagen', async () => {
    const headers = ['bedrijfsnaam', 'land', 'branche', 'omvang', 'opmerking', 'e-mail'];
    const rows = [
      ['Import Alfa', 'Nederland', 'Groothandel', '5 vestigingen', 'vlees', 'a@alfa.example'],
      ['', 'België', '', '', '', ''],
      ['Import Alfa', 'Nederland', '', '', '', ''],
      ['Import Beta', 'Spanje', 'Restaurant', '1 restaurant', '', ''],
    ];
    const v = await u.post('/api/import/validate', { headers, rows, mapping: { bedrijfsnaam: 'bedrijfsnaam', land: 'land', branche: 'branche', omvang: 'omvang', opmerking: 'opmerking', 'e-mail': 'email' } });
    expect(v.body.summary.fout).toBe(1);
    expect(v.body.summary.dubbel).toBe(1);
    const r = await u.post('/api/import/commit', { headers, rows, mapping: { bedrijfsnaam: 'bedrijfsnaam', land: 'land', branche: 'branche', omvang: 'omvang', opmerking: 'opmerking', 'e-mail': 'email' } });
    expect(r.body.created).toBe(2);
    expect(r.body.skipped.length).toBe(2);
    const leads = (await u.get('/api/leads')).body;
    const alfa = leads.find((l: any) => l.company.bedrijfsnaam === 'Import Alfa');
    expect(alfa.crm.email).toBe('a@alfa.example');
    expect(alfa.assessmentStatus).toBe('klaar_voor_beoordeling');
  });

  it('F2 beoordeling: classificatie + vaste regels, status Beoordeeld, CRM niet verstuurd', async () => {
    const lead = (await u.post('/api/leads', { company: COMPANY, crm: CRM })).body;
    const start = await u.post('/api/assessments', { leadIds: [lead.id] });
    expect(start.body.queued).toBe(1);
    const d = await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    expect(d.body.lead.assessmentStatus).toBe('beoordeeld');
    const a = d.body.assessments[0];
    expect(a.mode).toBe('make');
    expect(a.result.label).toBe('WARM');
    expect(a.result.score).toBe(100);
    expect(a.makeResult).toMatchObject({ score: 100, label: 'WARM' });
    expect(s.make!.state.received.at(-1)!.headers['x-make-apikey']).toBe('test-webhook-geheim');
    const sent = JSON.stringify(a.sentPayload);
    for (const v of Object.values(CRM)) expect(sent).not.toContain(v);
    expect(d.body.lead.commercialStatus).toBe('te_beoordelen');
  });

  it('F3 idempotent: ongewijzigde lead wordt niet opnieuw verstuurd; geforceerd wel', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Idem B.V.') } })).body;
    await u.post('/api/assessments', { leadIds: [lead.id] });
    await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    const again = await u.post('/api/assessments', { leadIds: [lead.id, lead.id] });
    expect(again.body.queued).toBe(0);
    expect(again.body.skipped[0].reden).toMatch(/Ongewijzigd/);
    const forced = await u.post('/api/assessments', { leadIds: [lead.id], force: true });
    expect(forced.body.queued).toBe(1);
  });

  it('F4 gewijzigde gegevens maken opnieuw beoordelen mogelijk', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Wijzig B.V.') } })).body;
    await u.post('/api/assessments', { leadIds: [lead.id] });
    await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    await u.patch('/api/leads/' + lead.id, { company: { omvang: '1 vestiging' } });
    expect((await u.post('/api/assessments', { leadIds: [lead.id] })).body.queued).toBe(1);
  });

  it('P10 persoonsgegevens in opmerking: geblokkeerd tot controle, daarna verwijderd verstuurd', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Privacy B.V.'), opmerking: 'Contactpersoon: Pieter Voorbeeld, 06-12345678' } })).body;
    expect(lead.assessmentStatus).toBe('controle_nodig');
    const blocked = await u.post('/api/assessments', { leadIds: [lead.id] });
    expect(blocked.body.queued).toBe(0);
    const prev = await u.get(`/api/leads/${lead.id}/ai-preview?purpose=leadbeoordeling`);
    expect(prev.body.allowed).toBe(false);
    expect(prev.body.payload.opmerking).not.toContain('12345678');
    expect((await u.post(`/api/leads/${lead.id}/preparations`)).status).toBe(409);
    await u.post(`/api/leads/${lead.id}/privacy-confirm`);
    expect((await u.post('/api/assessments', { leadIds: [lead.id] })).body.queued).toBe(1);
    const d = await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.assessments[0]?.status === 'beoordeeld');
    expect(d.body.assessments[0].sentPayload.opmerking).not.toMatch(/Pieter|12345678/);
  });

  it('F5 menselijke controle: reden verplicht, originele AI-uitkomst blijft bewaard, overeenstemming geteld', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Controle B.V.') } })).body;
    await u.post('/api/assessments', { leadIds: [lead.id] });
    const d = await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.assessments[0]?.status === 'beoordeeld');
    const a = d.body.assessments[0];
    expect((await u.post(`/api/assessments/${a.id}/review`, { decision: 'aangepast', finalLabel: 'TWIJFEL', reason: '' })).status).toBe(400);
    const before = (await u.get('/api/dashboard')).body.overeenstemming;
    const r = await u.post(`/api/assessments/${a.id}/review`, { decision: 'aangepast', finalLabel: 'TWIJFEL', reason: 'Kent de klant al' });
    expect(r.body.result.label).toBe('WARM');
    expect(r.body.review.finalLabel).toBe('TWIJFEL');
    const after = (await u.get('/api/dashboard')).body.overeenstemming;
    expect(after.gecontroleerd).toBe(before.gecontroleerd + 1);
    expect(after.overeen).toBe(before.overeen);
    const l = (await u.get('/api/leads/' + lead.id)).body.lead;
    expect(l.finalLabel).toBe('TWIJFEL');
  });

  it('F6 gespreksvoorbereiding (Claude, nagebootst): beoordeling gaat mee, CRM niet; opslaan, bewerken, terugvinden', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Gesprek B.V.') }, crm: CRM })).body;
    await u.post('/api/assessments', { leadIds: [lead.id] });
    await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus === 'beoordeeld');
    const p = await u.post(`/api/leads/${lead.id}/preparations`);
    expect(p.status).toBe(201);
    expect(p.body.mode).toBe('claude');
    expect(p.body.content.openingsvragen.length).toBe(3);
    expect(p.body.content.productgroepen).toEqual(['Gevogelte / kip']);
    expect(p.body.content.samenvatting).toBe('Testsamenvatting.');
    expect(p.body.content.producten).toEqual([]);
    const req = JSON.stringify(s.claude!.state.requests.at(-1)!.body);
    expect(req).toContain('Gesprek B.V.');
    expect(req).toContain('WARM');
    for (const v of Object.values(CRM)) { expect(JSON.stringify(p.body.sentPayload)).not.toContain(v); expect(req).not.toContain(v); }
    const e = await u.patch('/api/preparations/' + p.body.id, { content: { ...p.body.content, doel: 'Aangepast doel' } });
    expect(e.body.editedContent.doel).toBe('Aangepast doel');
    expect(e.body.content.doel).not.toBe('Aangepast doel');
    expect((await u.get('/api/preparations')).body.some((x: any) => x.id === p.body.id)).toBe(true);
  });

  it('F7 CRM: status, notitie, contactmoment, vervolgactie en tijdlijn', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('CRM B.V.') } })).body;
    expect((await u.patch('/api/leads/' + lead.id, { commercialStatus: 'bestaat_niet' })).status).toBe(400);
    await u.patch('/api/leads/' + lead.id, { commercialStatus: 'gesprek_gepland' });
    await u.post(`/api/leads/${lead.id}/activities`, { type: 'notitie', text: 'Interesse in kipproducten' });
    await u.post(`/api/leads/${lead.id}/activities`, { type: 'contactmoment', text: 'Gebeld met inkoper' });
    const today = new Date().toISOString().slice(0, 10);
    const f = await u.post('/api/followups', { leadId: lead.id, title: 'Offerte sturen', dueDate: today });
    expect(f.status).toBe(201);
    expect((await u.post('/api/followups', { leadId: lead.id, title: 'x', dueDate: '31-12-2026' })).status).toBe(400);
    const dash = (await u.get('/api/dashboard')).body;
    expect(dash.vandaag.some((x: any) => x.id === f.body.id)).toBe(true);
    await u.patch('/api/followups/' + f.body.id, { done: true });
    const d = (await u.get('/api/leads/' + lead.id)).body;
    expect(d.lead.commercialStatus).toBe('gesprek_gepland');
    expect(d.followUps[0].done).toBe(true);
    const types = d.activities.map((a: any) => a.type);
    expect(types).toEqual(expect.arrayContaining(['status', 'notitie', 'contactmoment', 'vervolgactie']));
    expect(d.activities[0].at >= d.activities[d.activities.length - 1].at).toBe(true);
  });

  it('F8 verwijderen van een lead verwijdert ook gekoppelde gegevens', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Weg B.V.') } })).body;
    await u.post(`/api/leads/${lead.id}/activities`, { type: 'notitie', text: 'x' });
    await u.del('/api/leads/' + lead.id);
    expect((await u.get('/api/leads/' + lead.id)).status).toBe(404);
    expect(s.store.list('activities', 'dev-accountmanager', (a: any) => a.leadId === lead.id).length).toBe(0);
  });

  it('F9 geen demo- of simulatiefuncties meer: geen vooraf ingevulde bedrijven of scores', async () => {
    const v = client(s.base); await v.login('b');
    expect((await v.post('/api/demo/load')).status).toBe(404);
    expect((await v.post('/api/demo/prepare-scenarios')).status).toBe(404);
    expect((await v.get('/api/leads')).body).toEqual([]);
    const cfg = (await v.get('/api/config')).body;
    expect(cfg).not.toHaveProperty('assessmentMode');
    expect(cfg).toMatchObject({ makeConfigured: true, claudeConfigured: true });
  });

  it('F10 export en verwijderen van alle eigen gegevens', async () => {
    const v = client(s.base); await v.login('b');
    await v.post('/api/leads', { company: COMPANY });
    const ex = await v.get('/api/export');
    expect(ex.body.leads.length).toBe(1);
    expect(ex.body.leads.every((l: any) => l.ownerId === 'dev-tweede-gebruiker')).toBe(true);
    expect((await v.del('/api/my-data', {})).status).toBe(400);
    await v.del('/api/my-data', { confirm: 'VERWIJDEREN' });
    expect((await v.get('/api/leads')).body.length).toBe(0);
    expect((await u.get('/api/leads')).body.length).toBeGreaterThan(0);
  });
});

describe('Make-koppeling (met nagebootste Make-webhook, lokaal)', () => {
  let fake: http.Server;
  let received: any[] = [];
  let mode: 'accept' | 'sync' | 'error' = 'accept';
  let s: Awaited<ReturnType<typeof startApp>>;
  let u: ReturnType<typeof client>;
  const classification = { bedrijfstype: 'groothandel', knock_out: 'nee', knock_out_reden: '', aantal_locaties: '6', aantal_klanten: '2400', vlees_of_kip_genoemd: 'ja', inkoopaanwijzing: 'ja', inkoopaanwijzing_tekst: 'levert aan horeca', onderbouwing: 'Groothandel.', bronnen: 'Test', zekerheid: 'hoog', ontbrekende_informatie: 'Geen' };

  beforeAll(async () => {
    fake = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const j = JSON.parse(body);
        received.push({ headers: req.headers, body: j });
        if (mode === 'error') { res.statusCode = 500; return res.end('fout'); }
        if (mode === 'sync') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ results: j.leads.map((l: any) => ({ id: l.id, classification: JSON.stringify(classification), make_result: { score: 100, label: 'WARM', status: 'OK' } })) })); }
        res.end('Accepted');
      });
    });
    await new Promise<void>((r) => fake.listen(0, r));
    const url = `http://127.0.0.1:${(fake.address() as AddressInfo).port}/hook`;
    // https-eis geldt voor echte configuratie; in de test wordt een lokale nep-webhook gebruikt
    s = await startApp({ makeWebhookUrl: url, makeWebhookSecret: 'test-webhook-geheim', makeCallbackSecret: 'test-callback-geheim', publicBaseUrl: 'http://localhost:9999' });
    u = client(s.base); await u.login();
  });
  afterAll(async () => { await s.close(); fake.close(); });

  const newLead = async (naam: string, crm = CRM) => (await u.post('/api/leads', { company: co(naam), crm })).body;

  it('M1 verzoek naar Make: geheim in header, alleen gefilterde velden, opaque ID', async () => {
    mode = 'accept'; received = [];
    const lead = await newLead('Make Een');
    const r = await u.post('/api/assessments', { leadIds: [lead.id] });
    expect(r.body.queued).toBe(1);
    await until(async () => received.length, (n) => n > 0);
    const req = received[0];
    expect(req.headers['x-make-apikey']).toBe('test-webhook-geheim');
    expect(req.body.callbackUrl).toBe('http://localhost:9999/api/integrations/make/callback');
    const item = req.body.leads[0];
    expect(Object.keys(item).sort()).toEqual(['bedrijfsnaam', 'branche', 'bron', 'id', 'land', 'omvang', 'opmerking', 'type_klant', 'website']);
    expect(item.id).not.toBe(lead.id);
    for (const v of Object.values(CRM)) expect(JSON.stringify(req.body)).not.toContain(v);
    expect((await u.get('/api/leads/' + lead.id)).body.lead.assessmentStatus).toBe('in_behandeling');
  });

  it('M2 callback met verkeerd geheim wordt geweigerd; met juist geheim verwerkt; dubbele callback genegeerd', async () => {
    const req = received[0].body;
    const cb = (secret: string) => fetch(s.base + '/api/integrations/make/callback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-callback-secret': secret }, body: JSON.stringify({ requestId: req.requestId, results: [{ id: req.leads[0].id, classification }] }) });
    expect((await cb('fout')).status).toBe(401);
    const ok = await (await cb('test-callback-geheim')).json();
    expect(ok).toEqual({ processed: 1, ignored: 0 });
    const dup = await (await cb('test-callback-geheim')).json();
    expect(dup).toEqual({ processed: 0, ignored: 1 });
    const leads = (await u.get('/api/leads')).body;
    const l = leads.find((x: any) => x.company.bedrijfsnaam === 'Make Een');
    expect(l.assessmentStatus).toBe('beoordeeld');
    expect(l.assessment.mode).toBe('make');
    expect(l.assessment.result).toMatchObject({ score: 100, label: 'WARM' });
  });

  it('M3 synchroon antwoord van Make (webhook response) wordt direct verwerkt en vergeleken', async () => {
    mode = 'sync';
    const lead = await newLead('Make Sync');
    await u.post('/api/assessments', { leadIds: [lead.id] });
    const d = await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    expect(d.body.lead.assessmentStatus).toBe('beoordeeld');
    expect(d.body.assessments[0].makeResult).toEqual({ score: 100, label: 'WARM', status: 'OK' });
  });

  it('M4 afwijking tussen Make en app geeft Controle nodig', async () => {
    mode = 'accept'; received = [];
    const lead = await newLead('Make Afwijking');
    await u.post('/api/assessments', { leadIds: [lead.id] });
    await until(async () => received.length, (n) => n > 0);
    const req = received[0].body;
    await fetch(s.base + '/api/integrations/make/callback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-callback-secret': 'test-callback-geheim' }, body: JSON.stringify({ requestId: req.requestId, results: [{ id: req.leads[0].id, classification, make_result: { score: 80, label: 'TWIJFEL', status: 'OK' } }] }) });
    const d = (await u.get('/api/leads/' + lead.id)).body.lead;
    expect(d.assessmentStatus).toBe('controle_nodig');
    expect(d.assessmentStatusReason).toMatch(/Afwijking/);
  });

  it('M5 ongeldige JSON van Claude geeft CONTROLEREN / Controle nodig', async () => {
    received = [];
    const lead = await newLead('Make Ongeldig');
    await u.post('/api/assessments', { leadIds: [lead.id] });
    await until(async () => received.length, (n) => n > 0);
    const req = received[0].body;
    await fetch(s.base + '/api/integrations/make/callback', { method: 'POST', headers: { 'content-type': 'application/json', 'x-callback-secret': 'test-callback-geheim' }, body: JSON.stringify({ requestId: req.requestId, results: [{ id: req.leads[0].id, classification: 'geen json' }] }) });
    const d = (await u.get('/api/leads/' + lead.id)).body;
    expect(d.lead.assessmentStatus).toBe('controle_nodig');
    expect(d.assessments[0].result.status).toBe('CONTROLEREN');
  });

  it('M6 Make-fout: Verwerking mislukt; alleen mislukte leads opnieuw', async () => {
    mode = 'error';
    const fout = await newLead('Make Fout');
    await u.post('/api/assessments', { leadIds: [fout.id] });
    await until(() => u.get('/api/leads/' + fout.id), (r) => r.body.lead.assessmentStatus === 'verwerking_mislukt');
    mode = 'accept'; received = [];
    const retry = await u.post('/api/assessments/retry-failed');
    expect(retry.body.queued).toBe(1);
    await until(async () => received.length, (n) => n > 0);
    expect(received[0].body.leads.length).toBe(1);
    expect(received[0].body.leads[0].bedrijfsnaam).toBe('Make Fout');
  });

  it('M7 geen antwoord binnen de time-out: Verwerking mislukt', async () => {
    received = [];
    const lead = await newLead('Make Traag');
    await u.post('/api/assessments', { leadIds: [lead.id] });
    await wait(50);
    s.cfg.makeTimeoutSeconds = 0;
    s.assessments.expireStale();
    s.cfg.makeTimeoutSeconds = 120;
    expect((await u.get('/api/leads/' + lead.id)).body.lead.assessmentStatus).toBe('verwerking_mislukt');
  });
});

describe('zonder koppelingen: nooit een (gesimuleerde) score', () => {
  let s: Awaited<ReturnType<typeof startApp>>;
  let u: ReturnType<typeof client>;
  beforeAll(async () => { s = await startApp({}, [], { integrations: false }); u = client(s.base); await u.login(); });
  afterAll(() => s.close());

  it('N1 beoordelen zonder Make-koppeling: 409 "Beoordeling nog niet uitgevoerd", geen score of label', async () => {
    const lead = (await u.post('/api/leads', { company: COMPANY })).body;
    const r = await u.post('/api/assessments', { leadIds: [lead.id] });
    expect(r.status).toBe(409);
    expect(r.body.error).toMatch(/^Beoordeling nog niet uitgevoerd/);
    const d = (await u.get('/api/leads/' + lead.id)).body;
    expect(d.assessments).toEqual([]);
    expect(d.lead.finalLabel).toBeNull();
    expect(d.lead.assessmentStatus).not.toBe('beoordeeld');
    expect((await u.get(`/api/leads/${lead.id}/ai-preview?purpose=leadbeoordeling`)).body.configured).toBe(false);
  });
  it('N2 zonder Claude-koppeling: geen voorbereiding en geen opzoeken (409), niets nagebootst', async () => {
    const lead = (await u.post('/api/leads', { company: { ...co('Zonder Claude') } })).body;
    expect((await u.post(`/api/leads/${lead.id}/preparations`)).status).toBe(409);
    expect((await u.post('/api/research', { naam: 'Iets' })).status).toBe(409);
    expect((await u.post(`/api/leads/${lead.id}/research`)).status).toBe(409);
    const cfg = (await u.get('/api/config')).body;
    expect(cfg).toMatchObject({ makeConfigured: false, claudeConfigured: false });
  });
  it('N3 geen Math.random of simulatiecode in server en gedeelde logica', () => {
    const files = ['server', 'shared'].flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.ts')).map((f) => path.join(d, f)));
    for (const f of files) {
      const t = fs.readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(/Math\.random/);
      expect(t, f).not.toMatch(/simulateClassification|simulatePrep/);
    }
  });
});

describe('klantprofiel: dubbelen en openbare bedrijfsinformatie (nagebootste Claude)', () => {
  let s: Awaited<ReturnType<typeof startApp>>;
  let u: ReturnType<typeof client>;
  beforeAll(async () => { s = await startApp(); u = client(s.base); await u.login(); });
  afterAll(() => s.close());

  it('D1 één profiel per bedrijf: zelfde naam+land of zelfde website geeft 409 met bestaand ID', async () => {
    const a = (await u.post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'Uniek B.V.', land: 'Nederland', website: 'https://www.uniek.example/' } })).body;
    const b = await u.post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'uniek', land: 'Nederland' } });
    expect(b.status).toBe(409);
    expect(b.body.existingId).toBe(a.id);
    const c = await u.post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'Andere naam', website: 'uniek.example' } });
    expect(c.status).toBe(409);
    expect((await u.post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'Uniek B.V.', land: 'België' } })).status).toBe(201);
  });

  it('R1 opzoeken: alleen naam/website/land naar Claude, persoonsgegevens gefilterd, bronnen getoond, herkomst openbaar', async () => {
    const r = await u.post('/api/research', { naam: 'Testbedrijf', website: '', land: 'Nederland' });
    expect(r.status).toBe(200);
    expect(r.body.info.status).toBe('gevonden');
    expect(r.body.profile.company.omschrijving).not.toContain('jan.tester@');
    expect(r.body.profile.algemeenEmail).toBe('info@testbedrijf.example');
    expect(r.body.info.bronnen).toContain('https://testbedrijf.example/over-ons');
    expect(r.body.info.error).toMatch(/niet alle genoemde bronnen/i);
    const sent = s.claude!.state.requests.at(-1)!.body;
    expect(sent.tools.map((t: any) => t.type)).toEqual(['web_search_20260318', 'web_fetch_20260318']);
    const l = (await u.post('/api/leads', { company: r.body.profile.company, crm: { algemeenEmail: r.body.profile.algemeenEmail }, researchToken: r.body.token })).body;
    expect(l.herkomst['company.branche']).toBe('openbaar');
    expect(l.herkomst['crm.algemeenEmail']).toBe('openbaar');
    expect(l.research.status).toBe('gevonden');
    expect((await u.post('/api/research', { naam: 'Testbedrijf' })).body.duplicate.id).toBe(l.id);
  });

  it('R2 meerdere bedrijven: kandidaten, geen profiel; niet gevonden: wat ontbreekt', async () => {
    const m = (await u.post('/api/research', { naam: 'Dubbelnaam' })).body;
    expect(m.info.status).toBe('meerdere');
    expect(m.info.kandidaten.length).toBe(2);
    expect(m.profile).toBeNull();
    const n = (await u.post('/api/research', { naam: 'Onvindbaar' })).body;
    expect(n.info.status).toBe('niet_gevonden');
    expect(n.info.ontbrekend).toEqual(['branche', 'omvang']);
  });

  it('R3 bestaande lead aanvullen: alleen lege velden, eigen invoer blijft staan; CRM gaat niet mee', async () => {
    const lead = (await u.post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'Aanvul B.V.', branche: 'Eigen branche' }, crm: CRM })).body;
    const r = await u.post(`/api/leads/${lead.id}/research`);
    expect(r.status).toBe(200);
    expect(r.body.company.branche).toBe('Eigen branche');
    expect(r.body.company.omvang).toMatch(/6 vestigingen/);
    expect(r.body.herkomst['company.branche']).toBe('handmatig');
    expect(r.body.herkomst['company.omvang']).toBe('openbaar');
    for (const v of Object.values(CRM)) expect(JSON.stringify(s.claude!.state.requests.at(-1)!.body)).not.toContain(v);
  });

  it('R4 bulk opzoeken na import met voortgang via onderzoeksstatus', async () => {
    const ids = [] as string[];
    for (const n of ['Bulk Een', 'Bulk Twee']) ids.push((await u.post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: n } })).body.id);
    expect((await u.post('/api/research/bulk', { leadIds: ids })).body.queued).toBe(2);
    const leads = await until(() => u.get('/api/leads'), (r) => r.body.filter((l: any) => ids.includes(l.id)).every((l: any) => l.research?.status === 'gevonden'));
    expect(leads.body.filter((l: any) => ids.includes(l.id)).every((l: any) => l.company.branche)).toBe(true);
  });

  it('S1 afwijkende deelscore van Make (zelfde totaal) geeft Controle nodig', async () => {
    s.make!.state.mode = 'sync';
    const lead = (await u.post('/api/leads', { company: { ...co('Deelscore B.V.') } })).body;
    // eerst normaal: deelscores komen overeen
    await u.post('/api/assessments', { leadIds: [lead.id] });
    const ok = await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    expect(ok.body.lead.assessmentStatus).toBe('beoordeeld');
    s.make!.state.mode = 'mismatch';
    await u.post('/api/assessments', { leadIds: [lead.id], force: true });
    const bad = await until(() => u.get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    expect(bad.body.lead.assessmentStatus).toBe('controle_nodig');
    s.make!.state.mode = 'sync';
  });
});
