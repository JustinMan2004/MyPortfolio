import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';

export interface AppConfig {
  production: boolean;
  port: number;
  publicBaseUrl: string;
  sessionSecret: string;
  sessionMaxHours: number;
  dataDir: string;
  dataEncryptionKey: string;
  authMode: 'development' | 'supabase';
  supabaseUrl: string;
  supabaseAnonKey: string;
  allowedEmails: string[];
  makeWebhookUrl: string;
  makeWebhookSecret: string;
  makeCallbackSecret: string;
  makeTimeoutSeconds: number;
  makeConcurrency: number;
  anthropicApiKey: string;
  anthropicModel: string;
  /** Alleen voor tests (lokale nep-API); leeg = officiële Anthropic API. */
  anthropicBaseUrl: string;
  /** Zonder Anthropic-sleutel: Claude-taken via de AI-route van het Make-scenario (Claude ingebouwd in Make). */
  makeAiEnabled: boolean;
  /** Alleen voor tests: websites op localhost mogen worden opgehaald. */
  allowLocalFetch: boolean;
  retentionDays: number;
  practiceCaseNotice: boolean;
}

/** Leadbeoordeling via het Make-scenario is ingesteld. */
export const makeConfigured = (c: AppConfig) => !!(c.makeWebhookUrl && c.makeWebhookSecret);
/** Waarlangs Claude-taken (opzoeken, gespreksvoorbereiding) lopen. */
export const claudeVia = (c: AppConfig): 'anthropic' | 'make' | 'none' => (c.anthropicApiKey ? 'anthropic' : c.makeAiEnabled && makeConfigured(c) ? 'make' : 'none');
export const claudeConfigured = (c: AppConfig) => claudeVia(c) !== 'none';
/** Naam van het model zoals de gebruiker die ziet. */
export const aiModelLabel = (c: AppConfig) => (claudeVia(c) === 'make' ? 'Claude via Make' : c.anthropicModel);

const env = (k: string, d = '') => (process.env[k] ?? d).trim();

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const production = env('NODE_ENV') === 'production';
  const cfg: AppConfig = {
    production,
    port: Number(env('PORT', '3100')) || 3100,
    publicBaseUrl: env('PUBLIC_BASE_URL'),
    sessionSecret: env('SESSION_SECRET') || crypto.randomBytes(32).toString('hex'),
    sessionMaxHours: Number(env('SESSION_MAX_HOURS', '8')) || 8,
    dataDir: path.resolve(env('DATA_DIR', './data')),
    dataEncryptionKey: env('DATA_ENCRYPTION_KEY'),
    authMode: env('AUTH_MODE', 'development') === 'supabase' ? 'supabase' : 'development',
    supabaseUrl: env('SUPABASE_URL').replace(/\/+$/, ''),
    supabaseAnonKey: env('SUPABASE_ANON_KEY'),
    allowedEmails: env('ALLOWED_EMAILS').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    makeWebhookUrl: env('MAKE_WEBHOOK_URL'),
    makeWebhookSecret: env('MAKE_WEBHOOK_SECRET'),
    makeCallbackSecret: env('MAKE_CALLBACK_SECRET'),
    makeTimeoutSeconds: Number(env('MAKE_TIMEOUT_SECONDS', '150')) || 150,
    makeConcurrency: Math.min(5, Math.max(1, Number(env('MAKE_CONCURRENCY', '2')) || 2)),
    anthropicApiKey: env('ANTHROPIC_API_KEY'),
    anthropicModel: env('ANTHROPIC_MODEL', 'claude-opus-5-5'),
    anthropicBaseUrl: '',
    makeAiEnabled: env('MAKE_AI', 'true') !== 'false',
    allowLocalFetch: false,
    retentionDays: Number(env('RETENTION_DAYS', '180')) || 180,
    practiceCaseNotice: env('PRACTICE_CASE_NOTICE', 'true') !== 'false',
    ...overrides,
  };
  validateConfig(cfg);
  return cfg;
}

export function validateConfig(c: AppConfig) {
  const errors: string[] = [];
  if (c.production) {
    if (c.authMode === 'development') errors.push('AUTH_MODE=development is niet toegestaan in productie.');
    if (!process.env.SESSION_SECRET) errors.push('SESSION_SECRET ontbreekt.');
    if (c.dataEncryptionKey.length < 16) errors.push('DATA_ENCRYPTION_KEY (minimaal 16 tekens) is verplicht in productie: gegevens worden versleuteld opgeslagen.');
  }
  if (c.authMode === 'supabase' && (!c.supabaseUrl || !c.supabaseAnonKey)) errors.push('SUPABASE_URL en SUPABASE_ANON_KEY zijn verplicht bij AUTH_MODE=supabase.');
  if (c.makeWebhookUrl) {
    const localTest = !c.production && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(c.makeWebhookUrl);
    if (!/^https:\/\//.test(c.makeWebhookUrl) && !localTest) errors.push('MAKE_WEBHOOK_URL moet met https:// beginnen.');
    if (!c.makeWebhookSecret) errors.push('MAKE_WEBHOOK_SECRET is verplicht als MAKE_WEBHOOK_URL is ingevuld.');
  }
  if (errors.length) throw new Error('Configuratiefout:\n- ' + errors.join('\n- '));
}
