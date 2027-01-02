// The Lounge on a thin line: how soon the work on screen stands, with light works beside it and with one of 30 MB.
//   node tests/lounge-heavy.e2e.mjs [dist] [--report]
// And how soon the third of three heavy ones in a row stands, turned to after a stay on the second; and whether a work that takes long to
// stand has the line to itself all the while.
// The built app and its pages come over real HTTP from this test, all through one line of LINE bytes a second, so what loads
// beside the work on screen takes from it. Each work holds back its loader until its own file is in.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('../dist', import.meta.url)), REPORT = process.argv.includes('--report');
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const LINE = 2_000_000, OWN = 2_000_000, HEAVY = 30_000_000, IDS = [0, 1, 2, 3, 4, 5].map((i) => `pg_heavy0000000${i}`);
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One run: the works' weights, in order. How long the first, and the next one turned to at once, took to stand; or, `each`, one after another with a stay on the second. */
async function run(weights, each = false, /** Each has a loader of its own up until its file is in. */ own = false) {
  const lines = new Set(), asked = [];
  // The line: every 20 ms its bytes are shared by whoever is waiting for some.
  const tick = setInterval(() => { const each = Math.floor(LINE / 50 / Math.max(1, lines.size)); for (const l of lines) { const n = Math.min(each, l.left); if (!l.res.write(Buffer.alloc(n))) { /* the socket holds it */ } l.left -= n; if (!l.left) { lines.delete(l); l.res.end(); } } }, 20);
  const server = createServer((q, res) => {
    const u = new URL(q.url, 'http://x'), m = /^\/play\/(pg_\w+)(\/file\.bin)?$/.exec(u.pathname), i = m ? IDS.indexOf(m[1]) : -1;
    const json = (b, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
    if (m?.[2]) { res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': weights[i], 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); const l = { res, left: weights[i] }; lines.add(l); res.on('close', () => lines.delete(l)); return; }
    if (m) {
      asked.push(i); res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': 'sandbox allow-scripts allow-pointer-lock' });
      return res.end(`<!doctype html><html><head><script>${BRIDGE}</script><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;background:hsl(${i * 60} 50% 30%)}</style></head><body><p style="color:#fff">Work ${i}</p>${own ? '<div id="load" style="position:fixed;inset:0;background:#111"></div>' : ''}<script>fetch('http://'+${JSON.stringify(q.headers.host)}+'/play/${IDS[i]}/file.bin').then(function(r){return r.arrayBuffer()}).then(function(){var l=document.getElementById('load');if(l)l.remove()})</script></body></html>`);
    }
    if (u.pathname === '/api/feed') return json({ pages: u.searchParams.get('tab') === 'mine' ? [] : IDS.map((id, k) => ({ id, title: `Work ${k}`, tiffin: `Tiffin ${k}`, tr: `tr_${k}`, made: 1e12 - k, changed: 1e12 - k, color: '#445566', likes: 0, bytes: weights[k] })) });
    if (u.pathname === '/api/connectors') return json({ apps: [] });
    if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/auth/')) return json({ error: 'NOT_FOUND' }, 404);
    const f = join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] ?? 'application/octet-stream' }); res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
    const ON = '.work[data-plays] .slot', which = () => page.evaluate((q) => document.querySelector(q + ' .card')?.dataset.page, ON);
    await page.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
    await page.goto(base + '/'); await page.waitForSelector(ON + ' .card', { state: 'attached' });
    const order = [];
    const stands = async () => { const t = Date.now(); await page.waitForSelector(ON + ' .card-live[data-drawn]', { state: 'attached', timeout: 45_000 }); order.push(IDS.indexOf(await which())); return Date.now() - t; };
    const first = await stands(), early = [...asked];
    if (each) {
      const to = (n) => page.evaluate((n) => document.querySelectorAll('.slot')[n].scrollIntoView({ block: 'center' }), n), at = (n) => page.waitForFunction(([q, id]) => document.querySelector(q + ' .card')?.dataset.page === id, [ON, IDS[n]]);
      await to(1); await at(1); await stands(); await sleep(12_000);
      const ahead = asked.includes(2), up = await page.evaluate(() => document.querySelectorAll('.slot > .card-live').length); await to(2); await at(2);
      return { ahead, up, third: await stands(), order, asked };
    }
    // On at once to the next row: the work reached must have the line to itself again, though a heavy one is beside it and another next.
    await page.evaluate(() => document.querySelectorAll('.slot')[2].scrollIntoView({ block: 'center' })); await page.waitForFunction((q) => document.querySelector(q) !== document.querySelector('.slot'), ON);
    const second = await stands();
    return { first, second, order, asked, early };
  } finally { await browser.close(); clearInterval(tick); server.closeAllConnections(); server.close(); }
}

const light = IDS.map(() => OWN), beside = [OWN, HEAVY, OWN, HEAVY, OWN, HEAVY];
const [alone, heavy, row, long] = await Promise.all([run(light), run(beside), run(IDS.map(() => 6_000_000), true), run([20_000_000, HEAVY, OWN, OWN, OWN, OWN], false, true)]);
console.log(JSON.stringify({ alone, heavy, row, long }));
const faults = [];
if (!row.ahead || row.third > 400) faults.push(`the third heavy one in a row: ${row.ahead ? 'loaded ahead' : 'not begun before it was turned to'}, ${row.third} ms`);
if (long.early.includes(1)) faults.push(`a heavy one began beside a work still loading, which stood after ${long.first} ms`);
if (row.up > 2) faults.push(`${row.up} heavy works up at once`);
for (const k of ['first', 'second']) if (heavy[k] > alone[k] * 1.1 + 150) faults.push(`${k}: ${heavy[k]} ms beside a work of 30 MB, ${alone[k]} ms beside light ones`);
if (faults.length) { console.log(faults.join('\n')); if (!REPORT) process.exit(1); }
