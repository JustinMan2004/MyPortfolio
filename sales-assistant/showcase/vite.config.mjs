// Bouwt een bekijkversie van de app (alleen lezen) die zonder server werkt.
// De gegevens komen uit snapshot.json (gemaakt met showcase/capture.mjs).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const showApi = path.join(here, 'api.ts');
export default defineConfig({
  root, base: './',
  plugins: [react(), tailwindcss(), { name: 'show-api', enforce: 'pre', resolveId(src, imp) { if (imp && imp.includes(path.join(root, 'src')) && /(^|\/)api$/.test(src)) return showApi; } }],
  build: { outDir: path.join(here, 'dist'), emptyOutDir: true },
});
