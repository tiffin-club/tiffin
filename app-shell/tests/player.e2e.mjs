// The player's curtain and its small window under a real finger (docs/INTERACTION_SPEC.md §1.0).
//   node tests/player.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8795, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch(), opt = { viewport: { width: 390, height: 844 }, hasTouch: true };
const PAGE = '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#23405a;color:#fff;font:20px sans-serif"><main style="padding:160px 24px 1600px"><p>The river mistletoe grows on alders beside the water.</p><button style="height:72px;width:240px">Play</button><p>Its cells hold more than any animal\'s.</p></main><script>window.presses=0;document.querySelector("button").onclick=function(){window.presses++}</script></body></html>';
const CLIP = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
try {
  await up();
  const maker = await browser.newContext(opt), m = await maker.newPage(); await m.goto(BASE + '/');
  const j = (path, body) => m.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
  await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {});
  const made = await j('/api/pages', { title: 'River mistletoe', subject: 'Trees', color: '#23405a', html: PAGE }); if (!made.id) fail(JSON.stringify(made));
  await j(`/api/pages/${made.id}/lounge`, { on: true }); passes(CWD, [made.id]);

  const ctx = await browser.newContext(opt);
  await ctx.route(/\/api\/youtube\//, (r) => r.fulfill({ json: { embeddable: true } }));
  await ctx.route(/youtube-nocookie\.com/, (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:linear-gradient(120deg,#3b2a55,#a3445c,#e9a15b)">' }));
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await p.waitForTimeout(60); await touch('touchEnd'); };
  const slide = async ([x, y], [X, Y], rest = 0) => { await touch('touchStart', x, y); for (let i = 1; i <= 12; i++) { await touch('touchMove', x + (X - x) * i / 12, y + (Y - y) * i / 12); await p.waitForTimeout(16); } await p.waitForTimeout(rest); await touch('touchEnd'); };
  const shot = async (name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
  const at = () => p.evaluate(() => {
    const el = document.querySelector('.pcurtain'); if (!el) return null;
    const r = el.getBoundingClientRect(), x = document.querySelector('.pc-end')?.getBoundingClientRect();
    return { mini: el.dataset.mini === 'true', tuck: el.dataset.tuck === 'true', corner: el.dataset.corner, left: r.left, right: r.right, top: r.top, bottom: r.bottom, same: el.querySelector('iframe') === window.__clip, x: x && { x: x.x + x.width / 2, y: x.y + x.height / 2, w: x.width, h: x.height } };
  });
  const is = async (what, ok) => { for (let i = 0; i < 20; i++) { const a = await at(); if (ok(a)) return a; await p.waitForTimeout(100); } fail(`${what}: ${JSON.stringify(await at())}`); };
  const play = async () => { await p.evaluate((url) => dispatchEvent(new CustomEvent('tiffin:out', { detail: url })), CLIP); await p.locator('body[data-player-open]').waitFor({ timeout: 4000 }); await p.waitForTimeout(700); await p.evaluate(() => { window.__clip = document.querySelector('.pcurtain iframe'); }); };

  // 1. In Focus: the page under the curtain scrolls as ever; a press on it closes the curtain upward, and presses nothing in it.
  await p.goto(`${BASE}/?p=${made.id}`); await p.locator('.app[data-focus]').waitFor({ timeout: 15000 }); await p.waitForTimeout(2500);
  await play(); await shot('1-curtain');
  // The Lounge behind may play the same page: the one in Focus is asked for by its place.
  const stage = p.locator('.player-stage iframe[aria-hidden="false"], .card-live[data-focus]').first(), work = await (await stage.elementHandle()).contentFrame();
  const page = () => work.evaluate(() => ({ presses: window.presses, y: scrollY, b: document.querySelector('button').getBoundingClientRect().toJSON() }));
  await slide([200, 700], [200, 560]); await p.waitForTimeout(400);
  if (!((await page()).y > 40)) fail(`the page under the curtain did not scroll: ${JSON.stringify([await page(), await stage.boundingBox(), await p.evaluate(() => { const e = document.elementFromPoint(200, 700); return e?.outerHTML.slice(0, 160); })])}`);
  if (!(await p.locator('body[data-player-open]').count())) fail('a scroll of the page closed the curtain');
  await slide([200, 500], [200, 800]); await p.waitForTimeout(900);
  // Every frame of the way up: how far the app under the cloth still is from the top, and how wide what plays is.
  const button = async () => { const o = await stage.boundingBox(), b = (await page()).b; return [o.x + b.x + b.width / 2, o.y + b.y + b.height / 2]; };
  const [bx, by] = await button();
  await p.evaluate(() => { window.__way = []; const t0 = performance.now(), look = () => { const c = document.querySelector('.pcurtain'), a = document.querySelector('.app'); if (c && performance.now() - t0 < 1500) { window.__way.push([a.getBoundingClientRect().top, c.getBoundingClientRect().width]); requestAnimationFrame(look); } }; look(); });
  await tap(bx, by); await p.waitForTimeout(90); await shot('2-closing');
  await is('a press on the page did not close the curtain into the small window', (a) => a?.mini);
  await p.waitForTimeout(700);
  const way = await p.evaluate(() => window.__way), tall = way[0][0], between = way.filter(([y, w]) => y > 4 && y < tall - 4 && w > 180 && w < 386);
  if (between.length < 3) fail(`the app did not rise as what plays drew together: ${JSON.stringify(way.slice(-12))}`);
  if (way.some(([y, w], n) => n && (y > way[n - 1][0] + 1 || w > way[n - 1][1] + 1))) fail(`it went back on its way: ${JSON.stringify(way)}`);
  if ((await page()).presses) fail('the press that closed the curtain pressed the page\'s button too');
  await p.waitForTimeout(500); await shot('3-small');
  await tap(...await button()); await p.waitForTimeout(300);
  if ((await page()).presses !== 1) fail('with the curtain gone, the page\'s button did not hear a press');

  // 2. The small window: its ✕ takes a finger; slid to a side it is put away there, playing on; a press or a pull brings it back.
  let a = await is('the small window is not at the top right', (w) => w?.mini && w.right > 370);
  if (!a.same) fail('the clip was loaded again on its way to the small window');
  if (a.x.w < 44 || a.x.h < 44 || a.x.x < a.right - 44 || a.x.y > a.top + 44) fail(`the ✕ is not 44 px at the top right: ${JSON.stringify(a)}`);
  await slide([a.left + 40, a.bottom - 20], [a.left + 150, a.bottom - 20], 200);
  a = await is('slid to the right it was not put away there', (w) => w?.tuck && Math.abs(w.left - 362) < 2); await shot('4-tucked');
  if (!a.same) fail('put away, the clip was loaded again');
  await tap(382, a.top + 50); await is('a press did not bring it back', (w) => w && !w.tuck && w.mini && Math.abs(w.right - 378) < 2);
  a = await at(); await slide([a.left + 90, a.bottom - 20], [10, a.bottom - 20], 200); await p.waitForTimeout(400);
  a = await at(); if (!a.tuck) { await slide([a.left + 120, a.bottom - 20], [a.left + 20, a.bottom - 20], 200); }
  a = await is('slid to the left it was not put away there', (w) => w?.tuck && w.corner === 'tl' && Math.abs(w.right - 28) < 2);
  await slide([14, a.top + 50], [80, a.top + 50], 200); await is('a pull did not bring it back', (w) => w && !w.tuck && w.corner === 'tl' && Math.abs(w.left - 12) < 2);

  // 3. A tap grows it, a pull up on the foot and Escape close it, two taps turn it wide, and the ✕ alone ends it.
  a = await at(); await tap(a.left + 60, a.bottom - 20); a = await is('a tap did not grow the curtain back', (w) => w && !w.mini); await p.waitForTimeout(500);
  a = await at(); await slide([195, a.bottom + 14], [195, a.bottom - 90]); a = await is('a pull up did not close it', (w) => w?.mini); await p.waitForTimeout(500);
  // The app's row over the work stands under the hem: a press on its own room closes the curtain, and so does a pull up on it.
  a = await at(); await tap(a.left + 60, a.bottom - 20); a = await is('a tap did not grow the curtain back', (w) => w && !w.mini); await p.waitForTimeout(700); a = await at();
  await tap(230, a.bottom + 45); await is('a press on the row did not close it', (w) => w?.mini); await p.waitForTimeout(500);
  a = await at(); await tap(a.left + 60, a.bottom - 20); a = await is('a tap did not grow the curtain back', (w) => w && !w.mini); await p.waitForTimeout(700); a = await at();
  await slide([230, a.bottom + 45], [230, a.bottom - 60]); await is('a pull up on the row did not close it', (w) => w?.mini); await p.waitForTimeout(500);
  if (await p.locator('.app[data-focus]').count() !== 1) fail('the row under the curtain left the work');
  // Pulled further down it has the whole screen; from there a pull either way brings it back to the curtain.
  const whole = () => p.evaluate(() => document.body.hasAttribute('data-player-full'));
  await p.evaluate(() => { const e = document.documentElement; e.requestFullscreen = e.webkitRequestFullscreen = null; });
  a = await at(); await tap(a.left + 60, a.bottom - 20); a = await is('a tap did not grow the curtain back', (w) => w && !w.mini); await p.waitForTimeout(700); a = await at();
  await touch('touchStart', 195, a.bottom + 14); for (let i = 1; i <= 8; i++) { await touch('touchMove', 195, a.bottom + 14 + i * 14); await p.waitForTimeout(16); } await p.waitForTimeout(200); await shot('6-pulled'); await touch('touchEnd'); await p.waitForTimeout(700);
  if (!(await whole())) fail('a pull down did not give it the whole screen'); await shot('7-whole'); if (!(await at()).same) fail('the clip was loaded again on its way to the whole screen');
  await slide([195, 30], [100, 30]); await p.waitForTimeout(700); if (await whole()) fail('a pull did not leave the whole screen'); a = await is('it is not back on the curtain', (w) => w && !w.mini);
  await slide([195, a.bottom + 14], [195, a.bottom - 90]); await is('a pull up did not close it', (w) => w?.mini); await p.waitForTimeout(500);
  a = await at(); await tap(a.left + 60, a.bottom - 20); await is('a tap did not grow the curtain back', (w) => w && !w.mini); await p.keyboard.press('Escape'); await is('Escape did not close it', (w) => w?.mini); await p.waitForTimeout(500);
  a = await at(); await tap(a.left + 60, a.bottom - 20); await tap(a.left + 60, a.bottom - 20); a = await is('two taps did not turn it wide', (w) => w?.mini && w.right - w.left > 360); await p.waitForTimeout(500);
  if (!(await at()).same) fail('the clip was loaded again');
  await shot('5-wide'); a = await at(); await tap(a.x.x, a.x.y); await is('the ✕ did not end it', (w) => w === null);
  if (await p.locator('body[data-player], body[data-player-open]').count()) fail('the app still stands as under a player');

  // 4. Out of Focus the works are the app's buttons: a press on one closes the curtain too, and opens nothing.
  await p.goto(BASE + '/'); await p.locator('.work .card').first().waitFor({ timeout: 10000 }); await p.waitForTimeout(1500);
  await play(); const card = await p.locator('.work .card').first().boundingBox();
  await tap(card.x + card.width / 2, 560); await is('a press on a work in the Lounge did not close the curtain', (w) => w?.mini); await p.waitForTimeout(500);
  if (await p.locator('.app[data-reel], .app[data-focus]').count()) fail('the press that closed the curtain opened the work too');
  console.log('player ok: a press on the page closes the curtain upward, the ✕ ends it, a slide puts it away');
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone already */ }
}
