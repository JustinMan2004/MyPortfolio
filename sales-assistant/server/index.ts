import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { loadConfig } from './config';
import { Store } from './store';
import { createApp } from './app';

async function main() {
  const cfg = loadConfig();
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
    console.log(`Inloggen: ${cfg.authMode} · Leadbeoordeling: ${cfg.assessmentMode} · Gespreksvoorbereiding: ${cfg.preparationMode} · Demo: ${cfg.demoMode ? 'aan' : 'uit'}`);
  });
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
