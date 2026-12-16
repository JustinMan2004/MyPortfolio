/**
 * Leest openbare pagina's van een bedrijfswebsite (homepage + enkele relevante subpagina's) en zet ze om naar platte tekst.
 * Wordt gebruikt als Claude via Make loopt: dan is er geen webzoekfunctie, dus haalt de app de pagina's zelf op.
 * Alleen http(s), alleen openbare adressen, met tijdslimiet en maximale grootte.
 */
import dns from 'node:dns/promises';
import net from 'node:net';

export interface WebPage { url: string; text: string }

const MAX_BYTES = 1_500_000;
const MAX_PAGE_CHARS = 9000;
const MAX_PAGES = 4;
const LINK_HINT = /(over|about|wie-zijn|wie-wij|organisatie|bedrijf|company|unternehmen|qui-sommes|contact|vestiging|locati|filial|standort|winkels|stores|assortiment|product|sortiment|horeca|foodservice|groothandel|klanten)/i;

export function normalizeUrl(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
  try {
    const u = new URL(s);
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.') && u.hostname !== 'localhost') return null;
    u.hash = '';
    return u.toString();
  } catch { return null; }
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l.startsWith('::ffff:')) return isPrivateIp(l.slice(7));
    return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

async function assertPublic(u: URL, allowLocal: boolean) {
  if (allowLocal) return;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Geen openbaar adres');
  const ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(isPrivateIp)) throw new Error('Geen openbaar adres');
}

async function fetchHtml(url: string, allowLocal: boolean): Promise<{ url: string; html: string } | null> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    try { await assertPublic(new URL(current), allowLocal); } catch { return null; }
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12_000);
    try {
      const r = await fetch(current, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; SalesAssistant/1.0)', accept: 'text/html,application/xhtml+xml' } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { current = new URL(r.headers.get('location')!, current).toString(); continue; }
      if (!r.ok) return null;
      if (!/html|xml|text\/plain/i.test(r.headers.get('content-type') || 'text/html')) return null;
      const reader = r.body?.getReader();
      if (!reader) return null;
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_BYTES) { await reader.cancel(); break; }
        chunks.push(value);
      }
      return { url: current, html: Buffer.concat(chunks).toString('utf8') };
    } catch { return null; } finally { clearTimeout(t); }
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', eacute: 'é', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', auml: 'ä', egrave: 'è', agrave: 'à', ccedil: 'ç' };

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|br)\s*>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function pageTitle(html: string) { return htmlToText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').slice(0, 200); }
function metaDescription(html: string) { return htmlToText(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i.exec(html)?.[1] ?? ''); }

function relevantLinks(html: string, base: string): string[] {
  const host = new URL(base).hostname.replace(/^www\./, '');
  const out: string[] = [];
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const u = new URL(m[1], base);
      if (!['http:', 'https:'].includes(u.protocol) || u.hostname.replace(/^www\./, '') !== host) continue;
      if (/\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?)$/i.test(u.pathname)) continue;
      if (!LINK_HINT.test(u.pathname + ' ' + htmlToText(m[2]))) continue;
      u.hash = ''; u.search = '';
      const s = u.toString();
      if (s !== base && !out.includes(s)) out.push(s);
    } catch { /* ongeldige link */ }
  }
  return out;
}

/** Herkent een beveiligings- of verificatiepagina (bot-controle) in plaats van echte inhoud. */
export function looksLikeBotCheck(text: string): boolean {
  return text.length < 2000 && /(verification required|checking if you'?re a (real user|human)|verify you are human|enable javascript|captcha|just a moment|attention required|access denied)/i.test(text);
}

export type WebsiteResult = { pages: WebPage[]; problem: '' | 'onbereikbaar' | 'beveiligd' | 'ongeldig' };

/** Haalt de homepage en maximaal 3 relevante subpagina's op. */
export async function readWebsiteDetailed(website: string, opts: { allowLocal?: boolean } = {}): Promise<WebsiteResult> {
  const start = normalizeUrl(website);
  if (!start) return { pages: [], problem: 'ongeldig' };
  const home = await fetchHtml(start, !!opts.allowLocal);
  if (!home) return { pages: [], problem: 'onbereikbaar' };
  if (looksLikeBotCheck(htmlToText(home.html))) return { pages: [], problem: 'beveiligd' };
  const pages: WebPage[] = [{ url: home.url, text: [pageTitle(home.html), metaDescription(home.html), htmlToText(home.html)].filter(Boolean).join('\n').slice(0, MAX_PAGE_CHARS) }];
  const links = relevantLinks(home.html, home.url).slice(0, 8);
  for (const link of links) {
    if (pages.length >= MAX_PAGES) break;
    const p = await fetchHtml(link, !!opts.allowLocal);
    if (!p || pages.some((x) => x.url === p.url)) continue;
    const text = htmlToText(p.html).slice(0, MAX_PAGE_CHARS);
    if (text.length > 200 && !looksLikeBotCheck(text)) pages.push({ url: p.url, text });
  }
  return { pages, problem: '' };
}

/** Lege lijst als de site niet (zinvol) te lezen is. */
export async function readWebsite(website: string, opts: { allowLocal?: boolean } = {}): Promise<WebPage[]> {
  return (await readWebsiteDetailed(website, opts)).pages;
}
