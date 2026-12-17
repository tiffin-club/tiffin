// UI spikes (app-shell/web/src/spike.ts), measured: node ../docs/qa/2026-12-17-ui-spikes/probe.mjs <outdir>   (run from app-shell after `vite build`)
// wrangler dev, a test person signed in with four real published pages in one tiffin, all sent to the Lounge; 390x844, DPR 2,
// real CDP touch. Each variant is one value of localStorage `tiffin.spike`; '' is main as it is.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const CWD = process.cwd();
const { chromium } = createRequire(CWD + '/package.json')('playwright');
const OUT = process.argv[2] ?? 'spikes'; mkdirSync(OUT, { recursive: true });
const PORT = 8791, BASE = `http://localhost:${PORT}`;
const VARIANTS = (process.env.VARIANTS ?? 'base,cards,x,pill,calm').split(',');
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const PAGES = [['first', 'Low tide, first light'], ['pour', 'The pour'], ['ridge', 'Over the ridge'], ['scene', 'The scene']];
const R = {};
const browser = await chromium.launch();
try {
  await up();
  const seed = await browser.newContext();
  const sp = await seed.newPage();
  await sp.goto(BASE + '/');
  const made = await sp.evaluate(async (pages) => {
    const j = async (p, m = 'GET', b) => { const r = await fetch(p, { method: m, headers: { 'x-tiffin': '1' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => null); };
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const out = [];
    for (const [title, html] of pages) { const m = await j('/api/pages', 'POST', { title, html, subject: 'Tides' }); if (m?.id) await j(`/api/pages/${m.id}/lounge`, 'POST', { on: true }); out.push(m); }
    return out;
  }, PAGES.map(([id, title]) => [title, readFileSync(`${CWD}/tests/fixtures/pages/${id}.html`, 'utf8')]));
  if (!made.every((m) => m?.id)) throw new Error('publish: ' + JSON.stringify(made));
  const state = await seed.storageState();
  await seed.close();

  for (const v of VARIANTS) {
    const r = R[v] = { errors: [] };
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, storageState: state, colorScheme: 'dark' });
    await ctx.addInitScript((sv) => {
      if (window.top !== window) return;
      localStorage.setItem('tiffin.spike', sv); localStorage.setItem('tiffin.opens', 'lounge'); localStorage.setItem('tiffin.turn', 'push');
      // The longest gap between two frames since the last mark, and the page's drag messages, read from outside.
      window.__gap = 0; let last = 0;
      const loop = (t) => { if (last) window.__gap = Math.max(window.__gap, t - last); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      window.__drags = 0; addEventListener('message', (e) => { if (e.data?.tiffin === 'drag') window.__drags++; });
    }, v === 'base' ? '' : v);
    const app = await ctx.newPage();
    app.on('pageerror', (e) => r.errors.push('pageerror: ' + e.message));
    app.on('response', (res) => { if (res.status() >= 400) r.errors.push(`http ${res.status()} ${new URL(res.url()).pathname}`); });
    app.on('console', (m) => { if (m.type() === 'error') r.errors.push('console: ' + m.text().slice(0, 140)); });
    const t0 = Date.now();
    await app.goto(BASE + '/');
    const ON = '.face[data-on] ';
    // Entry: what is first on screen and how long until a page plays.
    const first = await Promise.race([
      app.locator(ON + '.gallery .card').first().waitFor({ timeout: 20000 }).then(() => 'cards'),
      app.locator(ON + '.pages iframe[aria-hidden="false"]').first().waitFor({ timeout: 20000 }).then(() => 'stage'),
    ]);
    r.entry = { first, firstMs: Date.now() - t0 };
    await app.waitForTimeout(4500);
    const wake = async () => { await app.evaluate(() => document.querySelector('.app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await app.waitForTimeout(260); };
    const cdp = await ctx.newCDPSession(app);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const hold = async (from, to, steps = 10) => { await touch('touchStart', ...from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await app.waitForTimeout(16); } };
    const title = () => app.evaluate(() => document.querySelector('.face[data-on] .info .title')?.textContent ?? null);
    const tab = () => app.evaluate(() => document.querySelector('.header [aria-selected="true"]')?.textContent);
    const mark = () => app.evaluate(() => { window.__gap = 0; window.__drags = 0; });
    const read = () => app.evaluate(() => ({ gap: Math.round(window.__gap), drags: window.__drags }));
    const flat = () => app.evaluate(() => { const f = document.querySelector('.face[data-on] .pages iframe[aria-hidden="false"]'), c = document.querySelector('.cube'); if (!f) return 'none'; const b = f.getBoundingClientRect(); return Math.abs(b.left) < 1 && Math.abs(b.top) < 1 && getComputedStyle(c).transform === 'none' ? 'flat' : 'moving'; });
    const still = async (ms = 3000) => { const s = Date.now(); while (Date.now() - s < 250 && (await flat()) === 'flat') await app.waitForTimeout(8); while (Date.now() - s < ms) { if ((await flat()) === 'flat') return Date.now() - s; await app.waitForTimeout(16); } return null; };
    const until = async (f, was, ms = 3000) => { const s = Date.now(); while (Date.now() - s < ms) { if ((await f()) !== was) return Date.now() - s; await app.waitForTimeout(16); } return null; };
    const shot = (n) => app.screenshot({ path: `${OUT}/${v}-${n}.png` });
    if (first === 'cards') {
      await wake(); await shot('0-cards');
      r.entry.cards = await app.locator(ON + '.gallery .card').count();
      const s = Date.now();
      await app.locator(ON + '.gallery .card').first().click();
      await app.locator(ON + '.pages iframe[aria-hidden="false"]').first().waitFor({ timeout: 10000 });
      r.entry.tapToStageMs = Date.now() - s;
      await app.waitForTimeout(1500);
    }
    // The chrome awake: each mark's box, the band they cover top and bottom, and the box the page is told (--tf-safe-*).
    await wake();
    r.chrome = await app.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e || getComputedStyle(e).opacity === '0') return null; const b = e.getBoundingClientRect(); return b.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; };
      const marks = { header: box('.header .tabs'), mark: box('.header .mark'), end: box('.header .end'), rail: box('.face[data-on] .rail'), info: box('.face[data-on] .info') };
      const hits = [...document.querySelectorAll('.header button, .face[data-on] .rail button, .face[data-on] .info button')].filter((b) => getComputedStyle(b).opacity !== '0').map((b) => { const r = b.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }).filter((x) => x > 0);
      const top = Math.max(...['header', 'mark', 'end'].map((k) => marks[k]?.[3] ?? 0));
      const low = Math.min(...['rail', 'info'].map((k) => marks[k]?.[1] ?? innerHeight));
      const area = Object.values(marks).filter(Boolean).reduce((a, [l, t, r, b]) => a + (r - l) * (b - t), 0);
      return { marks, topBand: top, bottomBand: innerHeight - low, railHeight: marks.rail ? marks.rail[3] - marks.rail[1] : 0, coveredPct: Math.round(1000 * area / (innerWidth * innerHeight)) / 10, smallestHit: Math.min(...hits) };
    });
    const f = await app.locator(ON + '.pages iframe[aria-hidden="false"]').first().elementHandle();
    r.chrome.safe = await (await f.contentFrame()).evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k).trim()).join(' '));
    await shot('1-rest');
    // A first touch on the page (State A): does the chrome stay?
    await touch('touchStart', 195, 470); await app.waitForTimeout(90); await touch('touchEnd'); await app.waitForTimeout(400);
    r.afterTap = await app.evaluate(() => ({ calm: document.querySelector('.app').hasAttribute('data-calm'), focus: document.querySelector('.app').hasAttribute('data-focus') }));
    await shot('2-after-tap');
    if (r.afterTap.focus) { await app.keyboard.press('Escape'); await app.waitForTimeout(400); }
    // Next page, in the variant's axis: held half way (picture), then let go.
    const x = v === 'x';
    await wake(); await mark();
    const t1 = await title();
    await hold(x ? [300, 470] : [195, 640], x ? [150, 470] : [195, 420]);
    await app.waitForTimeout(80); await shot('3-held');
    await touch('touchMove', x ? 70 : 195, x ? 470 : 300); await touch('touchEnd');
    await app.waitForTimeout(16);
    r.turn = { from: t1, settleMs: await still(), to: await title(), ...(await read()) };
    await app.waitForTimeout(700);
    // Back to the first page by key, then the sweep that goes across to Mine (the cube).
    await app.keyboard.press('ArrowUp'); await app.waitForTimeout(800);
    await wake(); await mark();
    const tb = await tab();
    if (first === 'cards') { await app.keyboard.press('Escape'); await app.waitForTimeout(900); }
    await hold([60, 470], [260, 470]); await app.waitForTimeout(60); await shot('4-across-held');
    await touch('touchMove', 330, 470); await touch('touchEnd');
    await app.waitForTimeout(16);
    r.across = { from: tb, settleMs: await still(), to: await tab(), ...(await read()) };
    await app.waitForTimeout(800); await shot('5-after-across');
    // On Mine's opened page, a sweep to the left: main goes on to the Lounge; spike x turns to the next page.
    if ((await tab()) === 'Mine') {
      await app.waitForTimeout(1200); await wake(); await mark();
      const mt = await title();
      await hold([300, 470], [120, 470]); await touch('touchMove', 60, 470); await touch('touchEnd'); await app.waitForTimeout(16);
      r.mineLeft = { from: mt, settleMs: await still(), to: await title(), tab: await tab(), ...(await read()) };
      await app.waitForTimeout(700); await shot('6-mine-left');
    }
    // Keys still turn (a button and a key for every gesture).
    r.keyTurn = await (async () => { if (await app.locator(ON + '.gallery .card').count() && !(await app.locator(ON + '.opened').count())) return 'on a card floor: see floorKeys'; const a = await title(); await app.keyboard.press('ArrowDown'); await app.waitForTimeout(800); return (await title()) !== a; })();
    // Keys on a card floor (spike cards: the Lounge's; main: Mine's gallery): does ArrowDown, ArrowRight or Tab+Enter open or move anything?
    if (v === 'base' || v === 'cards') r.floorKeys = await (async () => {
      if (v === 'cards') { if ((await tab()) !== 'Lounge') { await app.locator('.header [role="tab"]', { hasText: 'Lounge' }).click(); await app.waitForTimeout(900); } }
      else { if ((await tab()) !== 'Mine') { await app.locator('.header [role="tab"]', { hasText: 'Mine' }).click(); await app.waitForTimeout(900); } await app.keyboard.press('Escape'); await app.waitForTimeout(900); }
      const floor = async () => app.evaluate(() => ({ cards: document.querySelectorAll('.face[data-on] .gallery .card').length, open: Boolean(document.querySelector('.face[data-on] .opened')), focus: document.activeElement?.className ?? '' }));
      const out = { where: await tab(), at: await floor() };
      if (!out.at.cards) return out;
      await app.keyboard.press('ArrowDown'); await app.waitForTimeout(500); out.down = await floor();
      await app.keyboard.press('ArrowRight'); await app.waitForTimeout(500); out.right = await floor();
      await app.locator('.face[data-on] .gallery .card').first().focus(); await app.keyboard.press('Enter'); await app.waitForTimeout(900); out.enter = await floor();
      return out;
    })();
    await ctx.close();
  }
} finally {
  writeFileSync(`${OUT}/numbers.json`, JSON.stringify(R, null, 2));
  console.log(JSON.stringify(R, null, 2));
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
