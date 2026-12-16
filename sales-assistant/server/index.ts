import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import crypto from 'node:crypto';
import { aiModelLabel, claudeConfigured, loadConfig, makeConfigured, type AppConfig } from './config';
import { Store } from './store';
import { createApp } from './app';

/**
 * Lokaal (niet-productie): ontbreekt DATA_ENCRYPTION_KEY, dan wordt er één aangemaakt en in .env gezet,
 * zodat ook de ontwikkelopslag nooit onversleuteld is. In productie moet de sleutel zelf worden ingesteld.
 */
function ensureLocalKey(cfg: AppConfig) {
  if (cfg.production || cfg.dataEncryptionKey) return;
  const key = crypto.randomBytes(32).toString('base64url');
  const envFile = path.resolve('.env');
  let text = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
  if (/^DATA_ENCRYPTION_KEY=.*$/m.test(text)) text = text.replace(/^DATA_ENCRYPTION_KEY=.*$/m, `DATA_ENCRYPTION_KEY=${key}`);
  else text += `${text.endsWith('\n') || !text ? '' : '\n'}DATA_ENCRYPTION_KEY=${key}\n`;
  fs.writeFileSync(envFile, text, { mode: 0o600 });
  cfg.dataEncryptionKey = key;
  console.log('Er is een versleutelingssleutel voor de lokale opslag aangemaakt en in .env gezet (DATA_ENCRYPTION_KEY). Bewaar dit bestand goed: zonder sleutel zijn de gegevens niet te lezen.');
}

async function main() {
  const cfg = loadConfig();
  ensureLocalKey(cfg);
  const store = new Store(cfg.dataDir, cfg.dataEncryptionKey);
  const { app } = createApp(cfg, store);

  if (!cfg.production) {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dir = path.resolve('dist/public');
    if (!fs.existsSync(dir)) throw new Error('Build ontbreekt: voer eerst "npm run build" uit.');
    app.use(express.static(dir, { index: false }));
    app.get('*', (_req, res) => res.sendFile(path.join(dir, 'index.html')));
  }

  const flush = () => { store.flush(); process.exit(0); };
  process.on('SIGINT', flush);
  process.on('SIGTERM', flush);

  app.listen(cfg.port, () => {
    console.log(`Jan Zandbergen | Sales Assistant draait op http://localhost:${cfg.port}`);
    console.log(`Inloggen: ${cfg.authMode} · Leadbeoordeling (Make): ${makeConfigured(cfg) ? 'gekoppeld' : 'NIET ingesteld'} · Claude (opzoeken en gespreksvoorbereiding): ${claudeConfigured(cfg) ? 'gekoppeld, model ' + aiModelLabel(cfg) : 'NIET ingesteld'}`);
  });
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
