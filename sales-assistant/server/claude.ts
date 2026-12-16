/**
 * Gedeelde Claude-koppeling (officiële Anthropic SDK). De API-sleutel staat alleen op de server.
 * Gebruikt voor: (1) openbare bedrijfsinformatie opzoeken, (2) gespreksvoorbereiding.
 * De leadclassificatie zelf gebeurt NIET hier, maar in het Make-scenario (oorspronkelijke leadbeoordelaar).
 */
import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { claudeVia, type AppConfig } from './config';

export class ClaudeNotConfigured extends Error {}

export interface ClaudeAnswer { text: string; searchedUrls: string[]; model: string }

let cached: { key: string; base: string; client: Anthropic } | null = null;
function client(cfg: AppConfig): Anthropic {
  if (!cfg.anthropicApiKey) throw new ClaudeNotConfigured('Claude-koppeling is niet ingesteld (ANTHROPIC_API_KEY ontbreekt op de server).');
  if (!cached || cached.key !== cfg.anthropicApiKey || cached.base !== cfg.anthropicBaseUrl) {
    cached = { key: cfg.anthropicApiKey, base: cfg.anthropicBaseUrl, client: new Anthropic({ apiKey: cfg.anthropicApiKey, baseURL: cfg.anthropicBaseUrl || undefined, maxRetries: 2, timeout: 5 * 60_000 }) };
  }
  return cached.client;
}

/**
 * Stuurt één opdracht naar Claude. Met `web: true` mag Claude openbare webpagina's zoeken en lezen.
 * Handelt `pause_turn` af (maximaal 5 keer hervatten) en weigert bij een `refusal`.
 */
export async function askClaude(cfg: AppConfig, opts: { system: string; prompt: string; web?: boolean; maxSearches?: number; effort?: 'low' | 'medium' | 'high' }): Promise<ClaudeAnswer> {
  if (claudeVia(cfg) === 'make') {
    if (opts.web) throw new Error('Webzoeken is niet beschikbaar via Make.');
    return askViaMake(cfg, opts.system, opts.prompt);
  }
  const c = client(cfg);
  const tools: Anthropic.Beta.Messages.BetaToolUnion[] = opts.web
    ? [
        { type: 'web_search_20260318', name: 'web_search', max_uses: opts.maxSearches ?? 5 },
        { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 5 },
      ]
    : [];
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: opts.prompt }];
  const searchedUrls = new Set<string>();
  let container: string | undefined;
  let msg: Anthropic.Beta.Messages.BetaMessage | null = null;
  for (let i = 0; i < 6; i++) {
    msg = await c.beta.messages
      .stream({
        model: cfg.anthropicModel,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: opts.effort ?? 'medium' },
        system: opts.system,
        ...(tools.length ? { tools } : {}),
        ...(container ? { container } : {}),
        messages,
      })
      .finalMessage();
    if (msg.container?.id) container = msg.container.id;
    for (const b of msg.content) {
      if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) searchedUrls.add(r.url);
      if (b.type === 'web_fetch_tool_result' && b.content && 'url' in b.content && typeof b.content.url === 'string') searchedUrls.add(b.content.url);
    }
    if (msg.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: msg.content });
  }
  if (!msg) throw new Error('Geen antwoord van Claude.');
  if (msg.stop_reason === 'pause_turn') throw new Error('Claude is na meerdere pogingen niet klaar gekomen.');
  if (msg.stop_reason === 'refusal') throw new Error('Claude heeft deze opdracht geweigerd.');
  if (msg.stop_reason === 'max_tokens') throw new Error('Het antwoord van Claude was te lang en is afgebroken.');
  const text = msg.content.filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === 'text').map((b) => b.text).join('');
  return { text, searchedUrls: [...searchedUrls], model: msg.model };
}

/**
 * Zonder eigen Anthropic-sleutel: dezelfde opdracht via de AI-route van het Make-scenario.
 * Make gebruikt daar zijn ingebouwde Claude-module (kosten via het Make-account). Geen webzoekfunctie.
 */
export async function askViaMake(cfg: AppConfig, system: string, prompt: string): Promise<ClaudeAnswer> {
  if (!cfg.makeWebhookUrl || !cfg.makeWebhookSecret) throw new ClaudeNotConfigured('Make-koppeling is niet ingesteld.');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), cfg.makeTimeoutSeconds * 1000);
  try {
    const r = await fetch(cfg.makeWebhookUrl, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-make-apikey': cfg.makeWebhookSecret },
      body: JSON.stringify({ task: 'ai', requestId: crypto.randomUUID(), system, prompt }),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(r.status === 401 ? 'Make weigerde het verzoek (API-sleutel klopt niet)' : `Make antwoordde met status ${r.status}`);
    if (!text.trim() || text.trim() === 'Accepted') throw new Error('Make gaf geen antwoord terug. Staat het scenario aan en heeft het de AI-route?');
    if ((r.headers.get('x-stop-reason') || '').toLowerCase() === 'max_tokens') throw new Error('Het antwoord van Claude was te lang en is afgebroken.');
    return { text, searchedUrls: [], model: 'Claude via Make' };
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error(`Make reageerde niet binnen ${cfg.makeTimeoutSeconds} seconden.`);
    throw e;
  } finally { clearTimeout(t); }
}

/** Haalt het (laatste) JSON-object uit een tekstantwoord. */
export function parseJsonFromText(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('Geen JSON in het antwoord');
  return JSON.parse(t.slice(s, e + 1));
}
