import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startApp, client, until, CRM } from './helpers';
import { startFakeWebsite } from './fakeServices';
import { EMPTY_COMPANY as EMPTY } from '../shared/types';
import { htmlToText, normalizeUrl, readWebsite } from '../server/website';
import { loadConfig, claudeVia } from '../server/config';

describe('Claude via Make (zonder eigen Anthropic-sleutel)', () => {
  let s: Awaited<ReturnType<typeof startApp>>;
  let site: Awaited<ReturnType<typeof startFakeWebsite>>;
  const u = () => c;
  let c: ReturnType<typeof client>;
  beforeAll(async () => {
    site = await startFakeWebsite();
    s = await startApp({ anthropicApiKey: '', allowLocalFetch: true });
    c = client(s.base);
    await c.login();
  });
  afterAll(async () => { await s.close(); await site.close(); });

  it('MA1 configuratie: zonder sleutel via Make, met MAKE_AI=false niet ingesteld', async () => {
    expect(claudeVia(s.cfg)).toBe('make');
    const st = { config: (await u().get('/api/config')).body };
    expect(st.config.claudeConfigured).toBe(true);
    expect(st.config.claudeModel).toBe('Claude via Make');
    expect(claudeVia(loadConfig({ anthropicApiKey: '', makeWebhookUrl: 'https://hook.example/x', makeWebhookSecret: 'x', makeAiEnabled: false }))).toBe('none');
    expect(claudeVia(loadConfig({ anthropicApiKey: 'k', makeWebhookUrl: '', makeWebhookSecret: '' }))).toBe('anthropic');
  });

  it('MA2 opzoeken met website: app leest de site, Claude via Make, bronnen alleen gelezen pagina\'s', async () => {
    const r = await u().post('/api/research', { naam: 'Testbedrijf', website: site.url, land: 'Nederland' });
    expect(r.status).toBe(200);
    expect(r.body.info.status).toBe('gevonden');
    expect(r.body.info.model).toBe('Claude via Make');
    const sent = s.make!.state.received.at(-1)!;
    expect(sent.body.task).toBe('ai');
    expect(sent.headers['x-make-apikey']).toBe('test-webhook-geheim');
    expect(sent.body.prompt).toContain('<<<PAGINA ' + site.url);
    expect(sent.body.prompt).toContain('2.400 horecaklanten');
    expect(sent.body.prompt).not.toContain('var x=1');
    expect(site.state.hits).toContain('/over-ons');
    expect(site.state.hits).not.toContain('/vacatures/kok');
    expect(r.body.info.bronnen.every((b: string) => b.startsWith(site.url))).toBe(true);
    expect(r.body.info.error).toBe('');
    expect(r.body.profile.company.omschrijving).not.toContain('jan.tester@');
    expect(s.claude!.state.requests.length).toBe(0);
  });

  it('MA3 alleen naam: website via Claude, daarna gelezen; onbekende of onbereikbare site geeft niet_gevonden', async () => {
    s.make!.state.guessWebsite = site.url;
    const r = (await u().post('/api/research', { naam: 'Naamonly B.V.', land: 'Nederland' })).body;
    expect(r.info.status).toBe('gevonden');
    expect(r.info.toelichting).toMatch(/controleer of het het juiste bedrijf is/);
    s.make!.state.guessWebsite = '';
    const n = (await u().post('/api/research', { naam: 'Geen Site B.V.' })).body;
    expect(n.info.status).toBe('niet_gevonden');
    expect(n.info.ontbrekend).toEqual(['website']);
    const d = (await u().post('/api/research', { naam: 'Dood', website: site.url + '/bestaat-niet' })).body;
    expect(d.info.status).toBe('niet_gevonden');
    const before = s.make!.state.received.length;
    const b = (await u().post('/api/research', { naam: 'Beveiligd', website: site.url + '/beveiligd' })).body;
    expect(b.info.status).toBe('niet_gevonden');
    expect(b.info.toelichting).toMatch(/beveiligingscontrole/);
    expect(s.make!.state.received.length).toBe(before);
  });

  it('MA4 gespreksvoorbereiding via Make; CRM gaat niet mee', async () => {
    const lead = (await u().post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'Make Gesprek B.V.', land: 'Nederland', branche: 'Foodservice', website: 'makegesprek.example' }, crm: CRM })).body;
    const p = await u().post(`/api/leads/${lead.id}/preparations`);
    expect(p.status).toBe(201);
    expect(p.body.model).toBe('Claude via Make');
    expect(p.body.content.samenvatting).toBe('Testsamenvatting.');
    const sent = JSON.stringify(s.make!.state.received.at(-1)!.body);
    expect(sent).toContain('Make Gesprek B.V.');
    for (const v of Object.values(CRM)) expect(sent).not.toContain(v);
  });

  it('MA5 leadbeoordeling blijft via de leadroute (zonder task)', async () => {
    const lead = (await u().post('/api/leads', { company: { ...EMPTY, bedrijfsnaam: 'Route B.V.', land: 'Nederland', branche: 'Groothandel', website: 'route.example' } })).body;
    await u().post('/api/assessments', { leadIds: [lead.id] });
    await until(() => u().get('/api/leads/' + lead.id), (r) => r.body.lead.assessmentStatus !== 'in_behandeling');
    const sent = s.make!.state.received.at(-1)!.body;
    expect(sent.task).toBeUndefined();
    expect(sent.lead.bedrijfsnaam).toBe('Route B.V.');
  });

  it('MA6 Make-fout of geen antwoord geeft nette foutmelding', async () => {
    s.make!.state.mode = 'error';
    const r = await u().post('/api/research', { naam: 'X', website: site.url });
    expect(r.status).toBe(502);
    expect(r.body.error).toMatch(/Make antwoordde met status 500/);
    s.make!.state.mode = 'sync';
  });
});

describe('website lezen', () => {
  it('W1 normaliseert adressen en zet HTML om naar tekst', () => {
    expect(normalizeUrl('voorbeeld.nl')).toBe('https://voorbeeld.nl/');
    expect(normalizeUrl('ftp://x.nl')).toBeNull();
    expect(normalizeUrl('')).toBeNull();
    expect(htmlToText('<p>A&amp;B</p><script>x()</script><style>.a{}</style><p>Caf&eacute; &#8364;5</p>')).toBe('A&B\nCafé €5');
  });
  it('W2 weigert lokale/privé-adressen buiten tests', async () => {
    expect(await readWebsite('http://127.0.0.1:1/')).toEqual([]);
    expect(await readWebsite('http://localhost/')).toEqual([]);
  });
});
