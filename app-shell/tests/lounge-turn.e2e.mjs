// The Lounge turned on a tablet, on its side and upright, and on a phone: what stands on stage from the first pixel of a turn.
//   node tests/lounge-turn.e2e.mjs [dist] [--size=1400x876] [--turn=push] [--cpu=4] [--shots=dir] [--report]
// It serves the built app (vite build) and light fixture pages from the test itself: a page is wide where the stage is wide,
// takes SLOW_MS to come and draws with requestAnimationFrame, and its cover is a phone's shot, as a real page's is. The timing is
// the app's own then, never a heavy page's in a browser with no GPU. --report prints the numbers and fails nothing (before and after).
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const DIST = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('../dist', import.meta.url));
const [W, H] = arg('size', '1400x876').split('x').map(Number), TURN = arg('turn', 'push'), SHOTS = arg('shots', ''), REPORT = process.argv.includes('--report');
const BASE = 'https://lounge.test', WIDE = W >= 720;
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const HUES = [205, 28, 150, 330, 262, 90, 0], IDS = HUES.map((_, i) => `pg_turn00000000${i}`);
const cover = (i) => `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844"><rect width="390" height="844" fill="hsl(${HUES[i]} 55% 34%)"/><circle cx="195" cy="380" r="130" fill="hsl(${HUES[i]} 80% 72%)"/><rect y="640" width="390" height="204" fill="hsl(${HUES[i]} 60% 18%)"/></svg>`;
const page = (i) => `<!doctype html><html><head><script>${BRIDGE}</script><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;overflow:hidden;background:hsl(${HUES[i]} 55% 34%)}canvas{display:block}</style></head><body><canvas></canvas><script>
var c=document.querySelector('canvas'),x=c.getContext('2d'),n=0;function f(){n++;var w=c.width=innerWidth,h=c.height=innerHeight,u=Math.min(w,h);x.fillStyle='hsl(${HUES[i]} 55% 34%)';x.fillRect(0,0,w,h);x.fillStyle='hsl(${HUES[i]} 60% 18%)';x.fillRect(0,h*.76,w,h);
for(var k=0;k<(w>h?5:2);k++){x.fillStyle='hsl(${HUES[i]} 80% '+(72-k*7)+'%)';x.beginPath();x.arc(w*(k+.5)/(w>h?5:2),h*.45+Math.sin(n/40+k)*u*.03,u*.13,0,7);x.fill()}
parent.postMessage({frames:n,page:${i}},'*');requestAnimationFrame(f)}requestAnimationFrame(f);</script></body></html>`;
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const faults = [], fail = (m) => { faults.push(m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, isMobile: true });
let loads = 0, SLOW_MS = 700; const asked = [];
await ctx.route('**/*', async (r) => {
  const u = new URL(r.request().url());
  if (u.origin !== BASE) return r.abort();
  const m = /^\/play\/(pg_\w+)(\/assets\/.*)?$/.exec(u.pathname), i = m ? IDS.indexOf(m[1]) : -1;
  if (m && m[2]) return r.fulfill({ body: cover(i), contentType: 'image/svg+xml' });
  if (m) { loads++; asked.push(m[1]); await sleep(SLOW_MS); return r.fulfill({ body: page(i), headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'", 'cache-control': 'no-store' } }).catch(() => undefined); }
  if (u.pathname === '/api/feed') return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? [] : IDS.map((id, k) => ({ id, title: `Work ${k + 1}`, tiffin: `Tiffin ${k + 1}`, tr: `tr_${k}`, made: 1e12 - k, changed: 1e12 - k, color: '#1d2a33', likes: 0, cover: `/play/${id}/assets/front.svg` })) } });
  if (u.pathname === '/api/connectors') return r.fulfill({ json: { apps: [] } });
  if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/auth/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
  const f = join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
  return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
});
await ctx.addInitScript((t) => { try { localStorage.setItem('tiffin.turn', t); } catch { /* a sandboxed page has none */ } }, TURN);
const app = await ctx.newPage(), cdp = await ctx.newCDPSession(app);
const errors = []; app.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 300)));
await app.goto(BASE + '/');
const ON = '.leaves[data-way="down"] > .leaf[data-rel="0"] > .leaves > .leaf[data-rel="0"]';
await app.waitForSelector(ON + ' .card-live[data-drawn]', { timeout: 12000 });
// Every frame: each work seen on the stage, how far it stands from its place, and whether it is its page or its phone picture.
await app.evaluate(() => {
  window.__seen = []; window.__frames = {};
  addEventListener('message', (e) => { if (e.data?.frames) for (const f of document.querySelectorAll('.card-live')) if (f.contentWindow === e.source) window.__frames[f.closest('.slot').querySelector('.card').dataset.page] = e.data.frames; });
  (function each() {
    const at = [];
    for (const l of document.querySelectorAll('.leaves[data-way="down"] > .leaf')) {
      const s = l.querySelector(':scope > .leaves > .leaf[data-rel="0"] .slot'); if (!s || getComputedStyle(l).visibility === 'hidden') continue;
      const live = s.querySelector('.card-live'), y = s.getBoundingClientRect().top, id = s.querySelector('.card').dataset.page;
      at.push({ id, y: Math.round(y), scale: Math.round(Math.min(...[...s.querySelectorAll('.card, .card-live')].map((e) => e.getBoundingClientRect().width)) / s.clientWidth * 1000) / 1000, live: live ? +getComputedStyle(live).opacity : 0, frames: window.__frames[id] ?? 0 });
    }
    window.__seen.push({ t: performance.now(), at }); requestAnimationFrame(each);
  })();
});
const onStage = () => app.evaluate((q) => document.querySelector(q + ' .card').dataset.page, ON);
const turned = () => app.evaluate(() => Number(document.querySelector('.leaves[data-way="down"]').dataset.at));
/** One flick of the finger, `d` works on (1) or back (-1): `ms` long, over about a third of the stage. */
const flick = async (d, ms = 90) => {
  const x = W / 2, y0 = H * (d > 0 ? .7 : .3), n = 6;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let k = 1; k <= n; k++) { await sleep(ms / n); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - d * H * .33 * k / n }] }); }
  const t = await app.evaluate(() => performance.now());
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return t;
};
const rows = [];
let shot = 0;
const turn = async (name, d) => {
  const from = await onStage(), t0 = await app.evaluate(() => performance.now()), loaded = loads, t = await flick(d);
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await sleep(60); await app.screenshot({ path: join(SHOTS, `${++shot}-${name}-turning.png`) }); await sleep(420); await app.screenshot({ path: join(SHOTS, `${shot}-${name}-there.png`) }); }
  await sleep(1100);
  const to = await onStage(), seen = await app.evaluate((a) => window.__seen.filter((s) => s.t >= a), t0);
  const came = seen.map((s) => ({ t: s.t - t, w: s.at.find((w) => w.id === to), all: s.at })).filter((s) => s.w && Math.abs(s.w.y) < H - 1);
  const rest = came.find((s) => s.t > 0 && Math.abs(s.w.y) <= 4), whole = came.find((s) => s.w.live === 1 && s.w.frames > 0);
  const off = (await app.evaluate((a) => window.__seen.filter((s) => s.t >= a).flatMap((s) => s.at.map((w) => w.scale)), t0));
  rows.push({ turn: name, moved: from !== to, pictureMs: Math.round(came.filter((s) => s.w.live < 1 || !s.w.frames).reduce((n, s, k, l) => n + (l[k + 1] ? Math.min(50, l[k + 1].t - s.t) : 16), 0)), restMs: rest ? Math.round(rest.t) : null, wholeMs: whole ? Math.round(whole.t) : null, shrank: Math.min(...off), loads: loads - loaded, gapMs: Math.round(Math.max(...seen.slice(1).map((s, k) => s.t - seen[k].t))) });
  await sleep(1600);
};
if (arg('cpu', '')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(arg('cpu', '1')) });
await sleep(3800); // a person looks at a work this long before the next: its neighbours are in by then
await turn('next', 1); await turn('next again', 1); await turn('back', -1); await turn('back again', -1);
const a = await turned();
for (let k = 0; k < 3; k++) { await flick(1, 60); await sleep(90); }
await sleep(1400);
const quick = await turned() - a;
// A page slow to come: on a wide stage its cover lies out of focus until then, never a phone's shape in the middle.
SLOW_MS = 4000;
await flick(1, 60); await sleep(90); await flick(1, 60); await sleep(90); const t1 = await app.evaluate(() => performance.now()); await flick(1, 60); await sleep(700);
const held = await app.evaluate((q) => { const s = document.querySelector(q + ' .slot'), l = s.querySelector('.card-live'), c = s.querySelector('.card'); return { drawn: Boolean(l && getComputedStyle(l).opacity === '1'), soft: getComputedStyle(c, '::before').filter, size: getComputedStyle(c).backgroundSize }; }, ON);
const waitGap = await app.evaluate((t) => { const f = window.__seen.filter((s) => s.t >= t); return Math.round(Math.max(...f.slice(1).map((s, k) => s.t - f[k].t))); }, t1);
if (SHOTS) await app.screenshot({ path: join(SHOTS, '9-slow-page.png') });
SLOW_MS = 700;
await app.waitForSelector(ON + ' .card-live[data-drawn]', { timeout: 9000 }).catch(async () => fail('a slow page never came: ' + await app.evaluate((q) => JSON.stringify({ focus: Boolean(document.querySelector('.player-stage')), leaf: document.querySelector(q)?.outerHTML.slice(0, 900) }), ON)));
// A slow press still takes the page on stage into Focus as it stands: the same frame, no load (inplace.ts take).
await sleep(1200);
const was = asked.length, mine = await onStage(), x = W / 2, y = H * .5;
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(900); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500);
const focus = await app.evaluate(() => Boolean(document.querySelector('.card-live[data-focus]'))), again = asked.slice(was).filter((id) => id === mine).length;
console.table(rows); console.log(JSON.stringify({ size: `${W}x${H}`, turn: TURN, threeQuickFlicks: quick, slowPage: held, waitGap, focusTookTheFrame: focus, focusLoads: again, errors }));
await browser.close();
if (errors.length) fail(errors.join('; '));
if (WIDE && !held.drawn && !held.soft.startsWith('blur')) fail('a slow page: a phone\'s picture stood in the middle of a wide stage');
if (quick !== 3) fail(`three quick flicks turned ${quick} works`);
if (!focus || again) fail('a slow press did not take the page on stage into Focus as it stood');
for (const r of rows) {
  if (!r.moved) fail(`${r.turn}: the flick did not turn`);
  if (WIDE && r.shrank < .99) fail(`${r.turn}: the work drew in to ${r.shrank} of its size as the finger came down`);
  if (r.restMs === null || (!SHOTS && TURN !== 'paper' && r.restMs > 360)) fail(`${r.turn}: at rest ${r.restMs} ms after the finger let go`);
  if (r.pictureMs > 0 && (WIDE || r.turn.startsWith('next'))) fail(`${r.turn}: a picture stood for the page for ${r.pictureMs} ms`);
}
if (faults.length && !REPORT) { console.error(faults.join('\n')); process.exit(1); }
if (faults.length) console.log(faults.join('\n'));
