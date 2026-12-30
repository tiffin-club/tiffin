import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';

/*
 * The app's code and typefaces go out from the edge without the Worker (wrangler.toml [assets] run_worker_first), with the headers web/public/_headers
 * names. They are the ones the Worker gives the same file, and what is no file of the build is still the Worker's to answer.
 */
const at = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const glob = (g: string, p: string): boolean => new RegExp('^' + g.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(p);
const rules = at('../web/public/_headers').split(/\n(?=\/)/).filter((b) => b.startsWith('/')).map((b) => { const [path, ...lines] = b.split('\n').filter((l) => l.trim() && !l.startsWith('#')); return { path: path!, lines: lines.map((l) => l.trim()) }; });
/** What Cloudflare sends for a file: its own, then each rule that fits in its order; "! Name" takes one away, and the same name twice is both. */
function edge(path: string): Headers {
  const h = new Headers();
  for (const r of rules) if (glob(r.path, path)) for (const l of r.lines) if (l.startsWith('! ')) h.delete(l.slice(2)); else h.append(l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim());
  return h;
}
const first = JSON.parse(/^run_worker_first = (\[.*\])$/m.exec(at('../wrangler.toml'))![1]!) as string[];
const byWorker = (path: string): boolean => first.some((g) => glob(g, path));
const ASSETS = (ok: boolean) => ({ fetch: async (r: Request) => { const h = edge(new URL(r.url).pathname); return new Response('x', { status: ok ? 200 : 404, headers: h }); } }) as unknown as Fetcher;
const ask = (path: string, ok = true): Promise<Response> => handle(new Request('https://staging.tiffin.club' + path), { ASSETS: ASSETS(ok), APP_ORIGIN: 'https://staging.tiffin.club' } as never);

describe('a static file that goes out without the Worker', () => {
  it('carries the headers the Worker gives it, and a twin\'s noindex', async () => {
    for (const p of ['/assets/main-BqD3CjhR.js', '/assets/main-C5BP8SxD.css', '/assets/tiffin-kit.js', '/assets/tiffin-kit.css', '/assets/three/0.170.0/three.module.min.js', '/assets/fonts/pretendard-1.3.9-91.woff2', '/wordmark.png', '/icon-192.png']) {
      expect(byWorker(p), p).toBe(false);
      const plain = { fetch: async () => new Response('x') } as unknown as Fetcher, said = await handle(new Request('https://staging.tiffin.club' + p), { ASSETS: plain, APP_ORIGIN: 'https://staging.tiffin.club' } as never), here = edge(p);
      expect(here.get('x-robots-tag'), p).toBe('noindex'); here.delete('x-robots-tag'); said.headers.delete('content-type'); said.headers.delete('x-robots-tag');
      expect(Object.fromEntries(here), p).toEqual(Object.fromEntries(said.headers));
    }
  });
  it('is never the app\'s page, nor a file the Worker has a word in', () => {
    for (const p of ['/', '/index.html', '/tv', '/tv/pair', '/tv.html', '/look.js', '/sounds/a.mp3', '/assets/fonts/pretendard-1.3.9.css']) expect(byWorker(p), p).toBe(true);
    // Each file the app brings along is in one list or the other: a new one is thought of here.
    for (const f of readdirSync(new URL('../web/public', import.meta.url), { withFileTypes: true })) if (f.name !== '_headers') {
      const p = '/' + f.name + (f.isDirectory() ? '/a' : ''); expect(byWorker(p) || rules.some((r) => glob(r.path, p)), p).toBe(true);
    }
  });
  it('that is not there is said so by the Worker, and never kept', async () => {
    const r = await ask('/assets/main-gone.js', false);
    expect([r.status, r.headers.get('cache-control')]).toEqual([404, 'no-store']);
  });
});
