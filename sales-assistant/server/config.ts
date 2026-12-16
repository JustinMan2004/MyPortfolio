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
  assessmentMode: 'make' | 'simulatie';
  makeWebhookUrl: string;
  makeWebhookSecret: string;
  makeCallbackSecret: string;
  makeTimeoutSeconds: number;
  preparationMode: 'claude' | 'simulatie';
  anthropicApiKey: string;
  anthropicModel: string;
  demoMode: boolean;
  retentionDays: number;
  simulationDelayMs: number;
}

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
    assessmentMode: env('ASSESSMENT_MODE', 'simulatie') === 'make' ? 'make' : 'simulatie',
    makeWebhookUrl: env('MAKE_WEBHOOK_URL'),
    makeWebhookSecret: env('MAKE_WEBHOOK_SECRET'),
    makeCallbackSecret: env('MAKE_CALLBACK_SECRET'),
    makeTimeoutSeconds: Number(env('MAKE_TIMEOUT_SECONDS', '120')) || 120,
    preparationMode: env('PREPARATION_MODE', 'simulatie') === 'claude' ? 'claude' : 'simulatie',
    anthropicApiKey: env('ANTHROPIC_API_KEY'),
    anthropicModel: env('ANTHROPIC_MODEL', 'claude-sonnet-5-5'),
    demoMode: env('DEMO_MODE', 'true') !== 'false',
    retentionDays: Number(env('RETENTION_DAYS', '180')) || 180,
    simulationDelayMs: Number(env('SIMULATION_DELAY_MS', '1500')),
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
  if (c.assessmentMode === 'make') {
    if (!/^https:\/\//.test(c.makeWebhookUrl)) errors.push('MAKE_WEBHOOK_URL moet met https:// beginnen.');
    if (!c.makeWebhookSecret || !c.makeCallbackSecret) errors.push('MAKE_WEBHOOK_SECRET en MAKE_CALLBACK_SECRET zijn verplicht bij ASSESSMENT_MODE=make.');
  }
  if (c.preparationMode === 'claude' && !c.anthropicApiKey) errors.push('ANTHROPIC_API_KEY ontbreekt bij PREPARATION_MODE=claude.');
  if (errors.length) throw new Error('Configuratiefout:\n- ' + errors.join('\n- '));
}
