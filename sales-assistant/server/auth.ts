/**
 * Authenticatie. De app slaat zelf GEEN wachtwoorden op.
 * - supabase: inloggen via Supabase Auth (registratie uitgeschakeld in Supabase), sessie in httpOnly-cookie.
 * - development: alleen lokaal; inloggen als ontwikkelgebruiker zonder wachtwoord. Geweigerd in productie.
 */
import crypto from 'node:crypto';
import type { Request, Response, NextFunction, Router } from 'express';
import express from 'express';
import type { AppConfig } from './config';

export interface SessionUser { id: string; email: string; name: string }
interface Session { u: SessionUser; exp: number; sb?: { at: string; rt: string; atExp: number } }

const COOKIE = 'jzsa_session';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user?: SessionUser } }
}

function sign(secret: string, data: string) {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

export function encodeSession(secret: string, s: Session) {
  const data = Buffer.from(JSON.stringify(s)).toString('base64url');
  return data + '.' + sign(secret, data);
}

export function decodeSession(secret: string, raw: string | undefined): Session | null {
  if (!raw) return null;
  const [data, sig] = raw.split('.');
  if (!data || !sig) return null;
  const expected = sign(secret, data);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const s = JSON.parse(Buffer.from(data, 'base64url').toString()) as Session;
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}

function readCookie(req: Request, name: string): string | undefined {
  const h = req.headers.cookie;
  if (!h) return undefined;
  for (const part of h.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

function setCookie(res: Response, cfg: AppConfig, value: string, maxAgeMs: number) {
  res.cookie(COOKIE, value, { httpOnly: true, sameSite: 'strict', secure: cfg.production, maxAge: maxAgeMs, path: '/' });
}

const attempts = new Map<string, { n: number; t: number }>();
function rateLimited(key: string): boolean {
  const e = attempts.get(key);
  const t = Date.now();
  if (!e || t - e.t > 60_000) { attempts.set(key, { n: 1, t }); return false; }
  e.n++;
  return e.n > 5;
}

async function supabaseToken(cfg: AppConfig, body: Record<string, string>, grant: 'password' | 'refresh_token') {
  const r = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: cfg.supabaseAnonKey, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) return null;
  return (await r.json()) as { access_token: string; refresh_token: string; expires_in: number; user: { id: string; email: string } };
}

export function authRouter(cfg: AppConfig): Router {
  const r = express.Router();
  const maxAge = cfg.sessionMaxHours * 3600_000;

  r.get('/me', (req, res) => {
    const s = decodeSession(cfg.sessionSecret, readCookie(req, COOKIE));
    if (!s) return res.status(401).json({ error: 'Niet ingelogd' });
    res.json({ user: s.u, expiresAt: new Date(s.exp).toISOString() });
  });

  r.post('/dev-login', (req, res) => {
    if (cfg.authMode !== 'development' || cfg.production) return res.status(404).json({ error: 'Niet beschikbaar' });
    const variant = req.body?.user === 'b' ? 'b' : 'a';
    const u: SessionUser = variant === 'a'
      ? { id: 'dev-accountmanager', email: 'accountmanager@example.com', name: 'Ontwikkelgebruiker (accountmanager)' }
      : { id: 'dev-tweede-gebruiker', email: 'tweede@example.com', name: 'Tweede testgebruiker' };
    setCookie(res, cfg, encodeSession(cfg.sessionSecret, { u, exp: Date.now() + maxAge }), maxAge);
    res.json({ user: u });
  });

  r.post('/login', async (req, res) => {
    if (cfg.authMode !== 'supabase') return res.status(404).json({ error: 'Niet beschikbaar' });
    const ip = req.ip || 'onbekend';
    if (rateLimited(ip)) return res.status(429).json({ error: 'Te veel pogingen. Wacht een minuut.' });
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Vul e-mailadres en wachtwoord in.' });
    if (cfg.allowedEmails.length && !cfg.allowedEmails.includes(email)) return res.status(401).json({ error: 'Inloggen mislukt.' });
    try {
      const t = await supabaseToken(cfg, { email, password }, 'password');
      if (!t) return res.status(401).json({ error: 'Inloggen mislukt.' });
      const u: SessionUser = { id: t.user.id, email: t.user.email, name: t.user.email };
      setCookie(res, cfg, encodeSession(cfg.sessionSecret, { u, exp: Date.now() + maxAge, sb: { at: t.access_token, rt: t.refresh_token, atExp: Date.now() + t.expires_in * 1000 } }), maxAge);
      res.json({ user: u });
    } catch {
      res.status(502).json({ error: 'De inlogdienst is niet bereikbaar.' });
    }
  });

  r.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });
  return r;
}

/** Vereist een geldige sessie. Ververst bij Supabase het toegangstoken wanneer dat verlopen is. */
export function requireAuth(cfg: AppConfig) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const s = decodeSession(cfg.sessionSecret, readCookie(req, COOKIE));
    if (!s) return res.status(401).json({ error: 'Je sessie is verlopen. Log opnieuw in.' });
    if (cfg.authMode === 'supabase') {
      if (!s.sb) return res.status(401).json({ error: 'Log opnieuw in.' });
      if (s.sb.atExp < Date.now() + 30_000) {
        const t = await supabaseToken(cfg, { refresh_token: s.sb.rt }, 'refresh_token').catch(() => null);
        if (!t) { res.clearCookie(COOKIE, { path: '/' }); return res.status(401).json({ error: 'Je sessie is verlopen. Log opnieuw in.' }); }
        s.sb = { at: t.access_token, rt: t.refresh_token, atExp: Date.now() + t.expires_in * 1000 };
        setCookie(res, cfg, encodeSession(cfg.sessionSecret, s), s.exp - Date.now());
      }
    } else if (cfg.production) {
      return res.status(401).json({ error: 'Ontwikkelmodus is uitgeschakeld.' });
    }
    req.user = s.u;
    next();
  };
}

/** Eenvoudige CSRF-bescherming: wijzigende verzoeken moeten deze header meesturen (kan niet cross-site zonder CORS). */
export function requireAppHeader(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'jz-sales-assistant') return res.status(403).json({ error: 'Ongeldig verzoek' });
  next();
}
