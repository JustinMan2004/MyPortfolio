/**
 * ALLEEN VOOR TESTS. Lokale nep-servers voor het Make-scenario en de Claude API, zodat de tests
 * nooit echte externe diensten aanroepen of kosten maken. Deze code wordt niet door de app geladen.
 */
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { simulateClassification } from './fakeMakeClassifier';
import { applyRules } from '../shared/scoring';

const listen = async (srv: http.Server) => { await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r)); return `http://127.0.0.1:${(srv.address() as AddressInfo).port}`; };
const readBody = (req: http.IncomingMessage) => new Promise<string>((r) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => r(b)); });

export type FakeMakeMode = 'sync' | 'accept' | 'error' | 'mismatch' | 'badjson';

/** Bootst het webhook-scenario na: classificatie (nep) + dezelfde vaste regels + Webhook response. */
export async function startFakeMake() {
  const state = { mode: 'sync' as FakeMakeMode, received: [] as { headers: http.IncomingHttpHeaders; body: any }[], guessWebsite: '' };
  const srv = http.createServer(async (req, res) => {
    const body = JSON.parse(await readBody(req));
    state.received.push({ headers: req.headers, body });
    if (state.mode === 'error') { res.statusCode = 500; return res.end('fout'); }
    if (body.task === 'ai') {
      // AI-route: Claude (nep) geeft platte tekst terug, net als de module "Webhook response" in Make.
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      const prompt = String(body.prompt);
      if (/webadres van de officiële website/.test(prompt)) return res.end(JSON.stringify({ website: state.guessWebsite, toelichting: '' }));
      const r = defaultClaudeReply({ messages: [{ role: 'user', content: prompt }] });
      const page = /<<<PAGINA (\S+)/.exec(prompt)?.[1];
      if (page && /"status":"gevonden"/.test(r.text)) {
        const j = JSON.parse(r.text.slice(r.text.indexOf('{')));
        j.bronnen = [page];
        return res.end(JSON.stringify(j));
      }
      return res.end(r.text);
    }
    if (state.mode === 'accept') return res.end('Accepted');
    const lead = body.lead;
    if (state.mode === 'badjson') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ id: lead.id, classification: 'geen json' })); }
    const cl = simulateClassification(lead);
    const r = applyRules(cl, lead.land === 'Onbekend' ? '' : lead.land);
    const make_result = state.mode === 'mismatch'
      ? { score: Math.max(0, r.score - 20), label: r.label === 'WARM' ? 'TWIJFEL' : 'WARM', status: r.status }
      : { score: r.score, label: r.label, status: r.status, subscores: Object.fromEntries(Object.entries(r.subscores).map(([k, v]) => [k, v === null ? (k === 'land' ? 'Onbekend' : -1) : v])) };
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: lead.id, classification: JSON.stringify(cl), make_result }));
  });
  const url = (await listen(srv)) + '/hook';
  return { url, state, close: () => new Promise((r) => srv.close(r)) };
}

/** Nep-bedrijfswebsite: homepage met links naar een over-ons-pagina en een irrelevante pagina. */
export async function startFakeWebsite() {
  const state = { hits: [] as string[] };
  const srv = http.createServer((req, res) => {
    state.hits.push(req.url ?? '');
    res.setHeader('content-type', 'text/html; charset=utf-8');
    if (req.url === '/') return res.end('<html><head><title>Testbedrijf Groothandel</title><script>var x=1;</script></head><body><h1>Testbedrijf</h1><p>Foodservice-groothandel met 6 vestigingen.</p><a href="/over-ons">Over ons</a><a href="/vacatures/kok">Vacature</a><a href="https://elders.example/over">Extern</a></body></html>');
    if (req.url === '/beveiligd') return res.end('<html><body><h1>Verification Required</h1><p>Checking if you\'re a real user... Enable JavaScript to continue.</p></body></html>');
    if (req.url === '/over-ons') return res.end('<html><body><p>' + 'Wij leveren vers vlees, gevogelte en diepvries aan 2.400 horecaklanten in Nederland. '.repeat(5) + '</p></body></html>');
    res.statusCode = 404; res.end('niet gevonden');
  });
  const url = await listen(srv);
  return { url, state, close: () => new Promise((r) => srv.close(r)) };
}

/** Bootst de Claude Messages API (streaming) na. `reply` bepaalt de tekst van het antwoord. */
export async function startFakeAnthropic(reply: (req: any) => { text: string; urls?: string[]; stop?: string }) {
  const state = { requests: [] as any[] };
  const srv = http.createServer(async (req, res) => {
    const body = JSON.parse(await readBody(req));
    state.requests.push({ headers: req.headers, body });
    const r = reply(body);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const ev = (type: string, data: unknown) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    ev('message_start', { type: 'message_start', message: { id: 'msg_test', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 0 } } });
    let i = 0;
    if (r.urls?.length) {
      ev('content_block_start', { type: 'content_block_start', index: i, content_block: { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_test', content: r.urls.map((url) => ({ type: 'web_search_result', url, title: 'test', encrypted_content: 'x', page_age: null })) } });
      ev('content_block_stop', { type: 'content_block_stop', index: i }); i++;
    }
    ev('content_block_start', { type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } });
    ev('content_block_delta', { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: r.text } });
    ev('content_block_stop', { type: 'content_block_stop', index: i });
    ev('message_delta', { type: 'message_delta', delta: { stop_reason: r.stop ?? 'end_turn', stop_sequence: null }, usage: { output_tokens: 10 } });
    ev('message_stop', { type: 'message_stop' });
    res.end();
  });
  const url = await listen(srv);
  return { url, state, close: () => new Promise((r) => srv.close(r)) };
}

/** Standaardantwoorden van de nep-Claude: onderzoek of gespreksvoorbereiding, herkend aan de opdracht. */
export function defaultClaudeReply(body: any): { text: string; urls?: string[] } {
  const prompt = JSON.stringify(body.messages);
  if (/Zoek openbare bedrijfsinformatie/.test(prompt)) {
    const naam = /naam: <<<([^>]*)>>>/.exec(prompt)?.[1] ?? '';
    if (/Dubbelnaam/.test(naam)) return { text: JSON.stringify({ status: 'meerdere', zekerheid: 'laag', toelichting: 'Twee bedrijven.', kandidaten: [{ naam: 'Dubbelnaam NL', website: 'dubbel-nl.example', land: 'Nederland', plaats: '', omschrijving: 'A' }, { naam: 'Dubbelnaam BE', website: 'dubbel-be.example', land: 'België', plaats: '', omschrijving: 'B' }], profiel: {}, bronnen: [], ontbrekend: [] }) };
    if (/Onvindbaar/.test(naam)) return { text: JSON.stringify({ status: 'niet_gevonden', zekerheid: 'laag', toelichting: 'Niets gevonden.', kandidaten: [], profiel: {}, bronnen: [], ontbrekend: ['branche', 'omvang'] }) };
    return {
      urls: ['https://testbedrijf.example/over-ons'],
      text: 'Hier is het resultaat:\n' + JSON.stringify({
        status: 'gevonden', zekerheid: 'hoog', toelichting: 'Naam en website komen overeen.', kandidaten: [],
        profiel: { bedrijfsnaam: naam, website: 'testbedrijf.example', land: 'Nederland', plaats: 'Teststad', adres: 'Teststraat 1', branche: 'Foodservice-groothandel', type_klant: 'groothandel / cash & carry', omvang: '6 vestigingen in Nederland; 2.400 klanten', omschrijving: 'Groothandel voor horeca. Contact: Jan Tester, jan.tester@testbedrijf.example', assortiment: 'Vers vlees, gevogelte en diepvries.', verkoopkanalen: 'Bezorging en cash & carry', opmerking: '', algemeen_telefoon: '+31 20 000 0000', algemeen_email: 'info@testbedrijf.example' },
        bronnen: ['https://testbedrijf.example/over-ons', 'https://verzonnen-bron.example/x'], ontbrekend: ['inkoopaanwijzing'],
      }),
    };
  }
  return { text: JSON.stringify({ samenvatting: 'Testsamenvatting.', waarom_interessant: 'Omdat.', analyse_beoordeling: 'Analyse.', klantbehoeften: ['a'], productgroepen: ['Gevogelte / kip', 'Fietsen'], kansen: ['k'], doel: 'Kennismaken.', openingsvragen: [{ vraag: 'v1', waarom: 'w' }, { vraag: 'v2' }, { vraag: 'v3' }, { vraag: 'v4' }], verdiepend: ['d1'], bezwaren: [{ bezwaar: 'b', antwoord: 'a' }], vervolgstappen: ['s1'], producten: [] }) };
}
