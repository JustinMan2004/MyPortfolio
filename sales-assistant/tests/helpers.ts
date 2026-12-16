import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { loadConfig, type AppConfig } from '../server/config';
import { Store } from '../server/store';
import { createApp } from '../server/app';
import type { CatalogItem } from '../server/preparation';
import { startFakeMake, startFakeAnthropic, defaultClaudeReply } from './fakeServices';

/**
 * Start de app met lokale NEP-servers voor Make en Claude (geen externe aanroepen, geen kosten).
 * Met `integrations: false` start de app zonder koppelingen, zoals na een verse installatie.
 */
export async function startApp(overrides: Partial<AppConfig> = {}, catalog: CatalogItem[] = [], opts: { integrations?: boolean; staticDir?: string } = {}) {
  const withInt = opts.integrations !== false;
  const make = withInt ? await startFakeMake() : null;
  const claude = withInt ? await startFakeAnthropic(defaultClaudeReply) : null;
  const cfg = loadConfig({
    authMode: 'development', production: false, dataDir: '',
    ...(withInt ? { makeWebhookUrl: make!.url, makeWebhookSecret: 'test-webhook-geheim', anthropicApiKey: 'test-sleutel-geen-echte', anthropicBaseUrl: claude!.url } : { makeWebhookUrl: '', makeWebhookSecret: '', anthropicApiKey: '' }),
    ...overrides,
  });
  const store = new Store(null);
  const { app, assessments } = createApp(cfg, store, { catalog });
  if (opts.staticDir) {
    const dir = opts.staticDir;
    app.use(express.static(dir, { index: false }));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(dir, 'index.html')));
  }
  const server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    cfg, store, assessments, base, make, claude,
    close: async () => { await new Promise((r) => server.close(r)); await make?.close(); await claude?.close(); },
  };
}
export function client(base: string) {
  let cookie = '';
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const r = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-requested-with': 'jz-sales-assistant', ...(cookie ? { cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const sc = r.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    const text = await r.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, body: json };
  };
  return {
    get: (p: string) => call('GET', p),
    post: (p: string, b?: unknown, h?: Record<string, string>) => call('POST', p, b ?? {}, h),
    patch: (p: string, b: unknown) => call('PATCH', p, b),
    del: (p: string, b?: unknown) => call('DELETE', p, b ?? {}),
    login: (user: 'a' | 'b' = 'a') => call('POST', '/api/auth/dev-login', { user }),
  };
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function until<T>(fn: () => Promise<T>, ok: (v: T) => boolean, ms = 3000): Promise<T> {
  const end = Date.now() + ms;
  let v = await fn();
  while (!ok(v) && Date.now() < end) { await wait(25); v = await fn(); }
  return v;
}

export const COMPANY = { bedrijfsnaam: 'Testgroothandel B.V.', branche: 'Foodservice-groothandel', land: 'Nederland', typeKlant: 'Groothandel', omvang: '6 vestigingen, 2.400 klanten', website: 'testgroothandel.example', opmerking: 'Levert vlees en kip aan horeca.', bron: 'Test' };
export const CRM = { contactpersoon: 'Fictieve Persoon', functie: 'Inkoper', email: 'fictief@testgroothandel.example', telefoon: '+31 20 000 0000', interneNotities: 'Geheime interne notitie' };
