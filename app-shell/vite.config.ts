import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';

// look.js runs before the first paint and holds the rest of the shell back: named by what is in it, it is kept on the device
// (worker.ts) instead of asked about at every opening.
const look = createHash('sha256').update(readFileSync(new URL('./web/public/look.js', import.meta.url))).digest('hex').slice(0, 10);

/** The code the app opens with (web/src/opening/open.ts), named in the page before the app's own: it, then every file it is made of, so that all are asked for at once (public/look.js). */
const opening = (): Plugin => ({
  name: 'opening', enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) => {
      const at = Object.values(bundle ?? {}), open = at.find((f) => f.type === 'chunk' && f.isEntry && f.name === 'open'), files = new Set<string>();
      const add = (name: string): void => { const f = bundle?.[name]; if (!f || f.type !== 'chunk' || files.has(name)) return; files.add(name); f.imports.forEach(add); };
      if (open) add(open.fileName);
      return html.replace('name="tiffin-opening" content=""', `name="tiffin-opening" content="${[...files].map((f) => '/' + f).join(' ')}"`);
    },
  },
});

/** Where the packaged TV bundle (mode tvwgt, scripts/build-tv-wgt.mjs) asks the app: its own files are local, its API is this origin. */
const TV_API_ORIGIN = process.env.TV_API_ORIGIN || 'https://staging.tiffin.club';

/** The packaged bundle runs from file:// inside a Tizen widget: Chromium there refuses `type="module"` and `crossorigin` (an origin of null), so the one IIFE script is `defer` and the stylesheet plain. */
const tvClassic = (): Plugin => ({
  name: 'tv-classic', enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html: string): string => html
      .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>')
      .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=')
      .replace(/<link rel="modulepreload"[^>]*>\s*/g, ''),
  },
});

// The app page (web/) is built into dist/, which the worker serves as its static files (wrangler.toml [assets]).
// Two pages: the app itself (index.html) and the TV's own shell (tv.html → /tv, src/app.ts), which carries none of the app's bundle.
// mode `tvwgt` builds the TV's local bundle alone (dist-tvwgt/: tv.html + assets/, every address relative so it runs from
// file:// inside the Tizen .wgt) with the app's origin baked in (tvData.ts API_ORIGIN).
export default defineConfig(({ mode }): UserConfig => {
  if (mode === 'tvwgt') {
    return {
      root: 'web',
      base: './',
      publicDir: false, // the bundle needs none of web/public/ (fonts, three, kit are the app's): its own files only
      plugins: [react(), tvClassic()],
      define: { __TV_API_ORIGIN__: JSON.stringify(TV_API_ORIGIN) },
      // file:// denies module scripts and crossorigin styles: one classic (IIFE) script and a plain stylesheet instead.
      build: {
        outDir: '../dist-tvwgt', emptyOutDir: true, assetsInlineLimit: 0, target: 'es2022',
        rollupOptions: { input: { tv: 'tv.html' }, output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'assets/tv-[hash].js', assetFileNames: 'assets/tv-[hash][extname]' } },
      },
    };
  }
  return {
    root: 'web',
    plugins: [react(), { name: 'look-version', transformIndexHtml: (html: string) => html.replace('src="/look.js"', `src="/look.js?v=${look}"`) }, opening()],
    define: { __TV_API_ORIGIN__: JSON.stringify('') },
    build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0, target: 'es2022', rollupOptions: { input: { main: 'index.html', tv: 'tv.html', open: 'src/opening/open.ts' } } },
  };
});
