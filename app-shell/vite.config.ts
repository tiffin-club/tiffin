import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app page (web/) is built into dist/, which the worker serves as its static files (wrangler.toml [assets]).
export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0, target: 'es2022' },
});
