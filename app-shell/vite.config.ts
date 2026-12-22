import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// look.js runs before the first paint and holds the rest of the shell back: named by what is in it, it is kept on the device
// (worker.ts) instead of asked about at every opening.
const look = createHash('sha256').update(readFileSync(new URL('./web/public/look.js', import.meta.url))).digest('hex').slice(0, 10);

// The app page (web/) is built into dist/, which the worker serves as its static files (wrangler.toml [assets]).
export default defineConfig({
  root: 'web',
  plugins: [react(), { name: 'look-version', transformIndexHtml: (html: string) => html.replace('src="/look.js"', `src="/look.js?v=${look}"`) }],
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0, target: 'es2022' },
});
