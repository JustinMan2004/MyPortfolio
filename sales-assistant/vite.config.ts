import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist/public', emptyOutDir: true },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 15000 },
} as any);
