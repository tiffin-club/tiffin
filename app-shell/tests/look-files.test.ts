import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LOOK_BASE, forLook, frontOf, lookAt, sightOf, smokeAt } from '../src/make/critic.js';
import { createHash } from 'node:crypto';
import { GEOMETRY } from '../src/make/geometry.js';
import { LOOK_VERSION } from '../src/make/looks.js';
import { lookFilesOf } from '../src/page/bundle.js';

/*
 * The gate's look finds a page's own files exactly where the page finds them when it plays (/play/<id>/<path>, #783):
 * folder paths, bare names and assets/<path>, whatever asks for them (an attribute, a script's fetch or import, a worker,
 * a style's url()). The page is sent under <base href="LOOK_BASE"> with its files beside it, and C-Side answers every
 * request there from those files (cside/box/page.mjs OWN). Before, a file was put in only where the html wrote
 * assets/<name>, and a page that played on tiffin looked broken in the gate (12-21).
 */
const fixture = (f: string): Buffer => readFileSync(new URL('./fixtures/look/' + f, import.meta.url));
const files = [
  { name: 'img/pic.jpg', type: 'image/jpeg', base64: fixture('pic.jpg').toString('base64') },
  { name: 'loop.mp4', type: 'video/mp4', base64: fixture('loop.mp4').toString('base64') },
  { name: 'sub/data.json', type: 'application/json', base64: fixture('data.json').toString('base64') },
  { name: 'js/mod.js', type: 'text/javascript', base64: fixture('mod.js').toString('base64') },
  { name: 'js/w.js', type: 'text/javascript', base64: fixture('w.js').toString('base64') },
  { name: 'css/look.css', type: 'text/css', base64: fixture('look.css').toString('base64') },
];
type Sent = { page?: string; files?: { name: string; type: string; base64: string }[]; loads: { html?: string }[] };
const box = (seen: Sent[]): Fetcher => ({ fetch: async (_u: string, init: RequestInit) => { seen.push(JSON.parse(String(init.body))); return Response.json({ outs: [] }); } }) as unknown as Fetcher;

describe('the look plays a page from its own files, at every path it names them', () => {
  it('sends the page under the box\'s own address for a page\'s files, first in its head, and nothing inlined', async () => {
    const { OWN } = await import('../../cside/box/page.mjs');
    expect(LOOK_BASE).toBe(OWN);
    const html = fixture('page.html').toString().replace('<head>', '<head><img src="assets/img/pic.jpg">');
    const page = forLook(html);
    expect(page).toContain(`<head><base href="${OWN}">`);
    expect(page).not.toContain('data:image/jpeg;base64');
    // A worker starts on its own file as it does when served (src/play/workers.ts).
    expect(page).toContain('window.Worker = Worker');
  });

  it('sends every file beside the page, by its path and type, on every kind of look', async () => {
    const env = { CSIDE: box([]) };
    const seen: Sent[] = [];
    env.CSIDE = box(seen);
    await lookAt(env, 'b', fixture('page.html').toString(), files);
    await smokeAt(env, 'b', fixture('page.html').toString(), files);
    await sightOf(env, 'b', fixture('page.html').toString(), files);
    await frontOf(env, 'b', fixture('page.html').toString(), files).catch(() => null);
    expect(seen).toHaveLength(4);
    for (const s of seen) {
      expect(s.files?.map((f) => [f.name, f.type])).toEqual(files.map((f) => [f.name, f.type]));
      expect((s.page ?? s.loads[0]!.html)!).toContain(`<base href="${LOOK_BASE}">`);
    }
  });

  // Staging 12-22: #973 read thin-line canvases at their own pixels but kept LOOK_VERSION, so three pages it lets through got
  // their refusal of an hour before back for a day. What the look measures is pinned to its version: change one, change both.
  it('a change to what GEOMETRY measures comes with a new LOOK_VERSION, so no refusal kept under the old one is reused', () => {
    expect(LOOK_VERSION).not.toBe('look-2026-12-21i-canvas');
    const measured = createHash('sha256').update(GEOMETRY('front') + GEOMETRY('back')).digest('hex').slice(0, 12);
    expect({ LOOK_VERSION, measured }).toEqual({ LOOK_VERSION: 'look-2026-12-23b-release', measured: '2dff406224b9' });
  });

  it('a look kept under the old way of sending files is never reused', () => {
    expect(LOOK_VERSION).not.toBe('look-2026-12-19');
  });

  it('a refusal kept before a kept Google Fonts stylesheet was left out of the look is played again, not reused', () => {
    // Kudos Garden was refused as throwing a 404 by the box before #817; the same upload got that refusal back for a day.
    expect(LOOK_VERSION).not.toBe('look-2026-12-21b');
    // Draw Anything was refused for a ruled canvas read as see-through; that refusal is not reused either.
    expect(LOOK_VERSION).not.toBe('look-2026-12-21c');
  });

  it('a publish sends the look every file the page has, named in its html or not; past what the box takes, the ones its text names', () => {
    const asset = (name: string, bytes: number, text = ''): { name: string; type: string; bytes: Uint8Array } => ({ name, type: /\.js$/.test(name) ? 'text/javascript' : 'image/jpeg', bytes: text ? new TextEncoder().encode(text) : new Uint8Array(bytes) });
    const all = [asset('js/app.js', 0, "fetch('sub/data.json'); img.src = 'img/' + n + '.jpg'"), asset('sub/data.json', 10), asset('img/1.jpg', 10)];
    expect(lookFilesOf('<script src="js/app.js"></script>', all).map((f) => f.name)).toEqual(['js/app.js', 'sub/data.json', 'img/1.jpg']);
    // Too much for one body: the files the html or its text files name go first, then the others, smallest first, while
    // they fit; what does not fit is left out.
    const big = [...all, asset('video/huge.mp4', 18_000_000)];
    expect(lookFilesOf('<script src="js/app.js"></script>', big).map((f) => f.name)).toEqual(['js/app.js', 'sub/data.json', 'img/1.jpg']);
  });

  it('past what the box takes, a file whose path the page builds at run time still reaches the look', () => {
    // Tunnel Tops Sunset (staging 12-21): 270 files, 19.7 MB; its frames are named by 'frames/' + fog + '/sm/' + t + '.jpg'
    // from a manifest that holds only "t":"0100", so only the manifest was sent, every frame was a 404 in the box, and the
    // page was refused as throwing, drawing nothing and standing still.
    const asset = (name: string, bytes: number, text = ''): { name: string; type: string; bytes: Uint8Array } => ({ name, type: /\.json$/.test(name) ? 'application/json' : 'image/jpeg', bytes: text ? new TextEncoder().encode(text) : new Uint8Array(bytes) });
    const html = "<script>fetch('frames/manifest.json').then(function (r) { return r.json(); }).then(function (m) { img.src = 'frames/medium/sm/' + m.t[0] + '.jpg'; })</script>";
    const files = [asset('frames/manifest.json', 0, '{"t":["0100"]}'), asset('frames/medium/0100.jpg', 9_000_000), asset('frames/medium/0400.jpg', 9_000_000), asset('frames/medium/sm/0100.jpg', 60_000)];
    const sent = lookFilesOf(html, files).map((f) => f.name);
    expect(sent).toContain('frames/manifest.json');
    expect(sent).toContain('frames/medium/sm/0100.jpg');
    expect(sent.length).toBeLessThan(files.length);
  });

  it('a refusal kept while large pages sent the look only the files their text names is played again, not reused', () => {
    expect(LOOK_VERSION).not.toBe('look-2026-12-21e');
  });

  // The real box on this machine's Chrome, where there is one (CHROMIUM_PATH, and playwright-core in cside/box).
  const chrome = process.env.CHROMIUM_PATH ?? '/usr/bin/google-chrome';
  const runnable = existsSync(chrome) && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
  it.skipIf(!runnable)('a page naming img/pic.jpg, loop.mp4 and sub/data.json, fetching from a script and starting a worker, finds them all in the look', async () => {
    const port = 20000 + Math.floor(Math.random() * 2000);
    const cside = spawn(process.execPath, [fileURLToPath(new URL('../../cside/box/server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(port), CHROMIUM_PATH: chrome }, stdio: 'ignore' });
    try {
      for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
      const env = { CSIDE: { fetch: (_u: string, init: RequestInit) => {
        // The app's own look, with its steps swapped for what this page says it found.
        const body = JSON.parse(String(init.body)) as Sent & { loads: Record<string, unknown>[] };
        body.loads = [{ ...body.loads[0], settleMs: 1500, steps: [{ eval: 'window.done' }, { eval: "new Promise(function (r) { var w = new Worker('js/w.js'); w.onmessage = function (e) { r(e.data); }; w.onerror = function () { r('failed'); }; setTimeout(function () { r('timeout'); }, 3000); })" }] }];
        return fetch(`http://127.0.0.1:${port}/load`, { method: 'POST', body: JSON.stringify(body) });
      } } as unknown as Fetcher };
      let out: { outputs?: unknown[]; asked?: string[]; error?: string } | undefined;
      await smokeAt({ CSIDE: { fetch: async (u: string, init: RequestInit) => { const r = await env.CSIDE.fetch(u, init); const j = await r.json() as { outs: typeof out[] }; out = j.outs[0]; return Response.json(j); } } as unknown as Fetcher }, 'b', fixture('page.html').toString(), files);
      expect(out?.error).toBeUndefined();
      expect(out?.outputs?.[0]).toEqual({ img: true, video: true, json: 'hello from sub', assetsPath: true, miss: 404, jsImage: true, module: 'module ok', cssUrl: true });
      expect(out?.outputs?.[1]).toBe('worker: hello from sub');
      expect(out?.asked).toEqual([]);
    } finally { cside.kill(); }
  }, 30_000);
});
