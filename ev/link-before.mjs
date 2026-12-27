// The built app of ROOT over a stand-in tiffin whose answer for the page is cut or 503: what stands on the screen, and the address.
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const ROOT = process.env.ROOT, OUT = process.env.OUT, { chromium } = createRequire(ROOT + '/tests/x.mjs')('playwright');
const BASE = 'https://link.test', PAGE = 'pg_0123456789ab', OTHER = 'pg_feed00000000', T = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const work = (t, h) => `<!doctype html><title>${t}</title><body style="margin:0;height:100vh;background:hsl(${h} 50% 40%);color:#fff;font:600 32px system-ui;display:grid;place-items:center">${t}</body>`;
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [1440, 900]]) for (const is of ['cut', '503']) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, serviceWorkers: 'block', colorScheme: 'dark' });
  await ctx.route(BASE + '/**', async (r) => { const u = new URL(r.request().url()), p = u.pathname;
    if (p === '/api/pages/' + PAGE) return is === 'cut' ? r.abort('connectionreset') : r.fulfill({ status: 503, body: 'no' });
    if (p === '/api/feed') return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? [] : [{ id: OTHER, title: 'Another work', tiffin: 'Other', color: '#842', likes: 0 }] } });
    if (p === '/api/me') return r.fulfill({ json: { person: null, google: true, test: false } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: {} });
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: work('Another work', 28) });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: T[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(ROOT + '/dist' + f) }); } catch { return r.fulfill({ status: 404, body: '' }); } });
  const p = await ctx.newPage(); await p.goto(`${BASE}/?p=${PAGE}`); await p.waitForTimeout(6000);
  console.log('link', w, is, await p.evaluate(() => JSON.stringify({ at: location.pathname + location.search, shut: document.querySelector('.shut')?.dataset.why ?? null, frames: [...document.querySelectorAll('iframe')].map((f) => f.title) })));
  await p.screenshot({ path: `${OUT}/link-${is}-${w}.png` }); await ctx.close();
}
await b.close();
