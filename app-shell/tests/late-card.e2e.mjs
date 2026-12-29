// A card whose picture is late, in a real browser over the built app: one of the objets stands in it until the picture comes, in the
// Lounge and in Mine, takes no press, and is gone after; where the picture is there soon, nothing ever stands there.
//   node tests/late-card.e2e.mjs [dist] [--shots=dir]
// It serves the built app (vite build) and its pictures from the test itself. The browser draws without a graphics card, which the
// app leaves out (opening/draw.ts), so it is told that there is one.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv.find((a) => a.startsWith('--shots='))?.slice(8) ?? '', DIST = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('../dist', import.meta.url));
const BASE = 'https://late.test', HUES = [205, 28, 150, 330, 262, 90], IDS = HUES.map((_, i) => `pg_late00000000${i}`);
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const cover = (i) => `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844"><rect width="390" height="844" fill="hsl(${HUES[i]} 55% 34%)"/><circle cx="195" cy="380" r="130" fill="hsl(${HUES[i]} 80% 72%)"/></svg>`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), faults = [], browser = await chromium.launch();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function open(look, late) {
  let come; const there = late ? new Promise((r) => { come = r; }) : Promise.resolve();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: look }), asked = [];
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url()), m = /^\/play\/(pg_\w+)(\/assets\/.*)?$/.exec(u.pathname), i = m ? IDS.indexOf(m[1]) : -1;
    if (u.origin !== BASE) return r.abort();
    asked.push(u.pathname);
    if (m?.[2]) { await there; return r.fulfill({ body: cover(i), contentType: 'image/svg+xml' }).catch(() => undefined); }
    // The works themselves do not play here: what stands in for the picture is looked at.
    if (m) return;
    if (u.pathname === '/api/feed') return r.fulfill({ json: { pages: IDS.map((id, k) => ({ id, title: `Work ${k + 1}`, tiffin: `Tiffin ${k + 1}`, tr: `tr_${k}`, made: 1.7e12 - k * 864e5, color: '#335577', cover: `/play/${id}/assets/cover.svg`, ...(u.searchParams.get('tab') === 'mine' ? { mine: true, own: true } : {}) })) } });
    if (u.pathname === '/api/me') return r.fulfill({ json: { person: { name: 'Mina', googleName: 'Mina', email: 'mina@example.com', picture: '', topics: [] }, joining: null, age: 'ok', google: true, test: false } });
    if (u.pathname === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (u.pathname === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (u.pathname === '/api/mine/tiffins') return r.fulfill({ json: { tiffins: IDS.map((id, k) => { const face = { id, title: `Work ${k + 1}`, color: '#335577', cover: `/play/${id}/assets/cover.svg` }; return { ...face, tr: `tr_${k}`, at: 1, subject: `Tiffin ${k + 1}`, own: true, count: 1, latest: 1.7e12 - k * 864e5, faces: [face], line: [face], seen: 1, fresh: false, began: 1.7e12 - k * 864e5 }; }) } });
    if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/auth/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    const f = join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
  });
  await ctx.addInitScript((l) => {
    try { localStorage.setItem('tiffin.look', l); localStorage.setItem('tiffin.greeted', '1'); } catch { return; }
    const say = WebGL2RenderingContext.prototype.getParameter, ask = HTMLCanvasElement.prototype.getContext;
    WebGL2RenderingContext.prototype.getParameter = function (k) { const v = say.call(this, k); return typeof v === 'string' && /swiftshader/i.test(v) ? 'A graphics card' : v; };
    HTMLCanvasElement.prototype.getContext = function (t, o) { return ask.call(this, t, o && { ...o, failIfMajorPerformanceCaveat: false }); };
    // A machine too slow to move them has them stand still, and this one may be: a picture took no time (draw.ts `time` reads a point of it, then the clock).
    const clock = performance.now.bind(performance); let last = 0, timed = false;
    performance.now = () => { if (timed) { timed = false; return last; } return (last = clock()); };
    WebGL2RenderingContext.prototype.readPixels = () => { timed = true; };
    // How often anything is drawn into a card.
    const put = CanvasRenderingContext2D.prototype.drawImage; window.put = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (...a) { if (this.canvas.parentElement?.className === 'waits') window.put++; return put.apply(this, a); };
  }, look);
  const app = await ctx.newPage(); app.setDefaultTimeout(8000); app.on('pageerror', (e) => faults.push(`${look}: ${String(e.stack ?? e).slice(0, 300)}`));
  await app.goto(BASE + '/?at=lounge');
  return { ctx, app, come, asked };
}
const shot = (app, n) => SHOTS && app.screenshot({ path: join(SHOTS, n + '.png') });
/** What stands in the cards of a place, and whether it is drawn: any point of it that is not clear. */
const standing = (app, where) => app.evaluate((q) => [...document.querySelectorAll(q + ' .waits')].map((w) => {
  const c = w.querySelector('canvas'), d = c?.getContext('2d').getImageData(0, 0, c.width, c.height).data, r = w.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight - r.top) * .4);
  return { drawn: !!d && d.some((v, i) => i % 4 === 3 && v > 200), pressed: !!at && w.contains(at) };
}), where);

async function run(look) {
  const fail = (m) => { faults.push(`${look}: ${m}`); };
  const quick = await open(look, false);
  await quick.app.waitForSelector('.work .card'); await sleep(1500);
  if (quick.asked.some((p) => /\/waits-/.test(p))) fail('pictures that are there soon ask for what stands in for late ones');
  if ((await standing(quick.app, 'body')).length) fail('something stands in a card whose picture is there');
  await quick.ctx.close();

  await Promise.all(['.strip', '.lounge', '.mine'].map(async (place) => {
    const { ctx, app, come } = await open(look, true), name = place === '.mine' ? 'Mine' : 'the Lounge';
    await app.waitForSelector('.work .card');
    if (place === '.mine') await app.locator('.tabs').getByRole('button', { name: 'Mine' }).click();
    const q = place === '.mine' ? '.pile-front' : '.strip';
    const found = await app.waitForSelector(q + ' .waits', { timeout: 6000 }).catch(() => null);
    if (!found) { fail(`in ${name}, nothing stands in a card whose picture is late`); await shot(app, `${look}-${q}-none`); await ctx.close(); return; }
    await sleep(2500); await shot(app, `${look}${q}-waits`);
    const on = await standing(app, q);
    if (!on.some((w) => w.drawn)) fail(`in ${name}, what stands there is not drawn`);
    if (on.some((w) => w.pressed)) fail(`in ${name}, it takes the press meant for the card`);
    // It moves again every 5 s where it is seen, and not under the work that plays over it.
    if (place === '.strip') {
      const puts = async (ms) => { const n = await app.evaluate(() => window.put); await sleep(ms); return await app.evaluate(() => window.put) - n; };
      await app.waitForFunction((n) => window.put > n, await app.evaluate(() => window.put), { timeout: 20000 }).catch(() => fail('it never does again what it is for'));
      await app.locator('.lead-play').first().tap(); await sleep(1500);
      const under = await puts(5600); await shot(app, `${look}${q}-under`); if (under) fail(`${under} are drawn under the work that plays over them`);
      come(); await ctx.close(); return;
    }
    come(); await sleep(250); await shot(app, `${look}${q}-comes`);
    await app.waitForFunction((s) => !document.querySelector(s + ' .waits'), q, { timeout: 4000 }).catch(() => fail(`in ${name}, it stays after the picture came`));
    await shot(app, `${look}${q}-came`); await ctx.close();
  }));
}
await run('dark'); await run('light');
await browser.close();
if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
console.log('late-card ok: one of the objets stands in a card until its late picture comes, in the Lounge and in Mine');
