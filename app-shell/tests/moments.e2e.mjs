// Three moments of the app, shot and timed the same way before and after a change: a page turned within a tiffin (turn),
// the talk opened over a page and folded back (sheet), and a page asked for in the talk arriving on the stage (arrival).
//   node tests/moments.e2e.mjs <out-dir> [turn|sheet|arrival ...]        (after `vite build`)
// It runs the worker (wrangler dev), signs a test person in and hands the app fixed pages (tests/fixtures/pages). The talk's
// answer and the run that makes the page are stand-ins too (a fixed reply, a run that is "making" for 3 s and then "made"):
// they time the app's own plumbing, not what the agent would say or make. For a phone (390x844, a notch's safe area) and a
// desk (1280x800), dark and light, it writes the frames below and measures.json: how soon the screen answers a hand
// (ms, from the input sent to the first frame that changed) and frames longer than 33 ms (headless Chromium, not a device).
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUTDIR = process.argv[2] ?? 'moment-shots';
const WANT = process.argv.slice(3).length ? process.argv.slice(3) : ['turn', 'sheet', 'arrival'];
mkdirSync(OUTDIR, { recursive: true });
const PORT = 8799, BASE = `http://localhost:${PORT}`;
const CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', 'src/worker.ts', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };

const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const PAGES = [['first', 'Low tide, first light', '#36414F', 'Coast'], ['ridge', 'Ridge line, last light', '#5B3A2E', 'Coast'], ['pour', 'The pour-over, slowly', '#2E4A3F', 'Morning']];
const FRESH = ['fresh', 'Tides, this week', '#2B3F55', 'Coast'];
const FILE = { first: 'first', ridge: 'ridge', pour: 'pour', fresh: 'steer' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;

/** The stand-ins: the feed (the made page joins it once made), the talk's reply, and a run that makes the page in 3 s. */
const routes = async (ctx, run) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: [...(run.made ? [FRESH] : []), ...PAGES].map(([id, title, color, tiffin]) => ({ id, title, tiffin, color, likes: 1 })) } }));
  await ctx.route(BASE + '/api/marks*', (r) => r.fulfill({ json: { like: [], favorite: [], report: [] } }));
  await ctx.route(BASE + '/api/talk', (r) => r.fulfill({ json: JSON.parse(r.request().postData() || '{}').wake ? { text: 'Morning.' } : { text: 'Tides for the Coast, this week.', make: { brief: 'Tides this week on the coast' } } }));
  const view = () => {
    const made = run.t0 && Date.now() - run.t0 > 3000;
    if (made) run.made = true;
    return { id: 'r1', kind: 'make', state: made ? 'made' : 'making', steps: [], tiffin: { name: 'Coast', fresh: false }, code: '', startedAt: run.t0, endedAt: made ? run.t0 + 3000 : null,
      page: made ? { id: FRESH[0], title: FRESH[1], color: FRESH[2], tiffin: FRESH[3] } : null, link: made ? BASE + '/play/fresh' : null };
  };
  await ctx.route(new RegExp('^' + BASE + '/api/runs(\\?.*)?$'), (r) => {
    if (r.request().method() === 'POST') { run.t0 = Date.now(); return r.fulfill({ json: view() }); }
    return r.fulfill({ json: { runs: [] } });
  });
  await ctx.route(BASE + '/api/runs/r1', (r) => r.fulfill({ json: view() }));
  await ctx.route(new RegExp('^' + BASE + '/play/(first|ridge|pour|fresh)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    const html = readFileSync(new URL(`./fixtures/pages/${FILE[id]}.html`, import.meta.url), 'utf8').replace('<head>', () => `<head><script>${BRIDGE}</script>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};

/**
 * Watches the screen frame by frame from now: `read` (a function's source, run in the app) says what the frame shows; the
 * first frame whose reading differs from the first is the answer to the hand. Frames longer than 33 ms are counted.
 */
const watch = (app, read) => app.evaluate((src) => {
  const look = new Function('return (' + src + ')()');
  const w = window.__w = { t0: performance.now(), first: look(), answer: null, frames: [], blank: 0, cls: 0, on: true };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) w.cls += e.value; }).observe({ type: 'layout-shift' }); } catch { /* none */ }
  let last = performance.now();
  const tick = (t) => {
    if (!w.on) return;
    w.frames.push(+(t - last).toFixed(1)); last = t;
    const now = look();
    if (w.answer === null && now !== w.first) w.answer = +(t - w.t0).toFixed(1);
    if (window.__blank?.()) w.blank++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, read.toString());
const done = (app) => app.evaluate(() => { const w = window.__w; w.on = false; const f = w.frames.slice(1); return { answerMs: w.answer, frames: f.length, over33: f.filter((d) => d > 33).length, worstMs: Math.max(0, ...f), blankFrames: w.blank, cls: +w.cls.toFixed(4) }; });

const VIEWS = [
  { name: 'phone', viewport: { width: 390, height: 844 }, touch: true, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', safe: { top: 47, bottom: 34 } },
  { name: 'desk', viewport: { width: 1280, height: 800 }, touch: false },
];
const ON = '.face[data-on] ';
const measures = {};
const browser = await chromium.launch();
try {
  await up();
  for (const view of VIEWS) for (const look of ['dark', 'light']) {
    const key = `${view.name}-${look}`;
    if (process.env.ONLY && process.env.ONLY !== key) continue;
    const m = measures[key] = {};
    const shot = (n, app) => app.screenshot({ path: `${OUTDIR}/${key}-${n}.png` });
    const open = async () => {
      const run = {};
      const ctx = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: 2, hasTouch: view.touch, isMobile: view.touch, colorScheme: look, ...(view.ua ? { userAgent: view.ua } : {}) });
      await routes(ctx, run);
      await ctx.addInitScript((l) => { localStorage.setItem('tiffin.look', l); localStorage.setItem('tiffin.seen', '1'); }, look);
      const app = await ctx.newPage();
      const cdp = await ctx.newCDPSession(app);
      if (view.safe) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: view.safe });
      await app.goto(BASE + '/');
      await app.evaluate(async () => { const j = (p, b) => fetch(p, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(b) }); await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {}); });
      await app.goto(BASE + '/');
      await app.locator('.tabs [role="tab"]', { hasText: 'Lounge' }).click();
      await app.frameLocator(ON + 'iframe[title="Low tide, first light"]').locator('h1').waitFor({ timeout: 20000 });
      await app.waitForTimeout(900);
      return { ctx, app, cdp, run };
    };
    const touch = (cdp, type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    /** A hand pressed at (x, y) and drawn by (dx, dy) in `n` steps a frame apart, not let go. */
    const press = async ({ app, cdp }, x, y) => (view.touch ? touch(cdp, 'touchStart', x, y) : (await app.mouse.move(x, y), app.mouse.down()));
    const move = async ({ app, cdp }, x, y) => (view.touch ? touch(cdp, 'touchMove', x, y) : app.mouse.move(x, y));
    const lift = async ({ app, cdp }, x, y) => (view.touch ? touch(cdp, 'touchEnd', x, y) : app.mouse.up());
    const tap = async (s, x, y) => { await press(s, x, y); await lift(s, x, y); };

    if (WANT.includes('turn')) {
      // Turn: the Lounge's next page of the same tiffin, pushed up by the finger, held, then let go at speed.
      const s = await open(); const { app } = s;
      const W = view.viewport.width, H = view.viewport.height, x = W / 2, y0 = H * .7;
      await app.evaluate(() => { window.__look = () => [...document.querySelectorAll('.face[data-on] .pages iframe')].map((f) => f.style.transform).join('|'); });
      if (!view.touch) {
        // A desk turns its pages by its keys; there is no finger to hold, so its frames are the turn and its settle.
        await app.mouse.click(x, 20);
        await watch(app, () => window.__look());
        await app.keyboard.press('ArrowDown');
        await app.waitForTimeout(140);
        await shot('turn-2-release', app);
        await app.waitForTimeout(700);
        await shot('turn-3-settled', app);
        m.turnRelease = await done(app);
        await s.ctx.close();
      } else {
      await press(s, x, y0);
      await watch(app, () => window.__look());
      for (let i = 1; i <= 8; i++) { await move(s, x, y0 - i * 18); await app.waitForTimeout(16); }
      await app.waitForTimeout(120);
      await shot('turn-1-held', app);
      m.turnHold = await done(app);
      await move(s, x, y0 - 8 * 18 - 40);
      await watch(app, () => window.__look());
      await lift(s, x, y0 - 8 * 18 - 40);
      await app.waitForTimeout(140);
      await shot('turn-2-release', app);
      await app.waitForTimeout(700);
      await shot('turn-3-settled', app);
      m.turnRelease = await done(app);
      m.turnOn = await app.evaluate(() => document.querySelector('.face[data-on] .pages iframe[data-stage]')?.title ?? [...document.querySelectorAll('.face[data-on] .pages iframe')].find((f) => /translate[XY]\(calc\(0%/.test(f.style.transform))?.title ?? null);
      await s.ctx.close();
      }
    }

    if (WANT.includes('sheet')) {
      // Sheet: the talk opened from the page, its grip drawn by the finger, then folded back to the page.
      const s = await open(); const { app } = s;
      const curtainBox = () => { const c = document.querySelector('.curtain'); const p = document.querySelector('.face[data-on] .pages'); const r = c ? c.getBoundingClientRect() : null; const q = p ? p.getBoundingClientRect() : null; return `${r ? Math.round(r.bottom) : ''}/${c?.dataset.state ?? ''}/${q ? Math.round(q.top) : ''}`; };
      await app.evaluate((src) => { window.__box = new Function('return (' + src + ')()'); }, curtainBox.toString());
      const before = await app.evaluate(() => [...document.querySelectorAll('.face[data-on] .pages iframe')].find((f) => /\(calc\(0%/.test(f.style.transform))?.title);
      await app.locator('.menu').click(); await app.waitForTimeout(600); const talk = await app.locator('.drawer-new').boundingBox();
      await watch(app, () => window.__box());
      await tap(s, talk.x + talk.width / 2, talk.y + talk.height / 2);
      await app.waitForTimeout(130);
      await shot('sheet-1-opening', app);
      await app.waitForTimeout(900);
      await shot('sheet-2-open', app);
      m.sheetOpen = await done(app);
      m.sheetOpenBox = await app.evaluate(() => { const box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round); const c = document.querySelector('.curtain').getBoundingClientRect(); const p = document.querySelector('.face[data-on] .pages').getBoundingClientRect(); const side = c.left >= p.right - 1 || c.right <= p.left + 1; return { curtain: box(c), page: box(p), pageShownPx: Math.round(side ? Math.min(p.bottom, innerHeight) - Math.max(p.top, 0) : Math.max(0, Math.min(p.bottom, innerHeight) - Math.max(p.top, c.bottom))) }; });
      if (!view.touch) {
        // A desk's talk is docked beside the stage; it folds back with Escape.
        await watch(app, () => window.__box());
        await app.keyboard.press('Escape');
        await app.waitForTimeout(110);
        await shot('sheet-4-closing', app);
        await app.waitForTimeout(900);
        await shot('sheet-5-closed', app);
        m.sheetClose = await done(app);
        m.sheetClosedState = await app.evaluate(() => document.querySelector('.curtain')?.dataset.state ?? null);
      }
      const grip = view.touch ? await app.locator('.curtain .grip').boundingBox().catch(() => null) : null;
      if (grip) {
        // The grip drawn up by 120 px, held: does the sheet follow the finger?
        const gx = grip.x + grip.width / 2, gy = grip.y + grip.height / 2;
        await press(s, gx, gy);
        await watch(app, () => window.__box());
        for (let i = 1; i <= 6; i++) { await move(s, gx, gy - i * 20); await app.waitForTimeout(16); }
        await app.waitForTimeout(100);
        await shot('sheet-3-drawn', app);
        m.sheetDrag = await done(app);
        await watch(app, () => window.__box());
        await lift(s, gx, gy - 120);
        await app.waitForTimeout(110);
        await shot('sheet-4-closing', app);
        await app.waitForTimeout(900);
        await shot('sheet-5-closed', app);
        m.sheetClose = await done(app);
        m.sheetClosedState = await app.evaluate(() => document.querySelector('.curtain')?.dataset.state ?? null);
      }
      m.sheetSamePage = { before, after: await app.evaluate(() => [...document.querySelectorAll('.face[data-on] .pages iframe')].find((f) => /\(calc\(0%/.test(f.style.transform))?.title) };
      await s.ctx.close();
    }

    if (WANT.includes('arrival')) {
      // Arrival: a page asked for in the talk; the screen while it is made (3 s, a stand-in run); then opened onto the stage.
      const s = await open(); const { app } = s;
      await app.locator('.menu').click(); await app.waitForTimeout(600); const talk = await app.locator('.drawer-new').boundingBox();
      await tap(s, talk.x + talk.width / 2, talk.y + talk.height / 2);
      await app.locator('.curtain input[type="text"]').waitFor();
      await app.waitForTimeout(700);
      await app.locator('.curtain input[type="text"]').fill('A page on the tides this week');
      await app.evaluate(() => { window.__talk = () => { const c = document.querySelector('.curtain'); return c ? c.innerHTML.length + ':' + Math.round(c.getBoundingClientRect().bottom) : ''; }; });
      const send = await app.locator('.curtain [aria-label="Send"]').boundingBox();
      await watch(app, () => window.__talk());
      await tap(s, send.x + send.width / 2, send.y + send.height / 2);
      await app.waitForTimeout(200);
      m.askAnswer = await done(app);
      for (let i = 1; i <= 3; i++) { await app.waitForTimeout(i === 1 ? 800 : 1000); await shot(`arrival-${i}-waiting`, app); }
      const card = app.locator('.curtain .making.made').first();
      await card.waitFor({ timeout: 8000 });
      await app.waitForTimeout(400);
      await shot('arrival-4-made', app);
      const b = await card.boundingBox();
      // Frames from the tap on the made page: the stage's page, whether the face on show is bare (no page painted on it), and layout shift.
      await app.evaluate(() => {
        window.__land = () => { const f = document.querySelector('.face[data-on] .pages iframe[src*="/play/fresh"]'); const r = f?.getBoundingClientRect(); return `${document.querySelector('.curtain')?.dataset.state}|${f ? Math.round(r.top) + ',' + Math.round(r.left) : 'none'}`; };
        // Bare: the face on show holds no page at all (the black of the stage, waiting for one); a face turning in with its pages is not bare.
        window.__blank = () => { const face = document.querySelector('.face[data-on]'); return !face || !face.querySelector('.pages iframe'); };
      });
      await watch(app, () => window.__land());
      await tap(s, b.x + b.width / 2, b.y + b.height / 2);
      await app.waitForTimeout(150);
      await shot('arrival-5-landing', app);
      await app.waitForTimeout(1400);
      await shot('arrival-6-landed', app);
      m.arrival = await done(app);
      m.arrivalOn = await app.evaluate(() => Boolean(document.querySelector('.face[data-on] .pages iframe[src*="/play/fresh"]')));
      await s.ctx.close();
    }
  }
  writeFileSync(`${OUTDIR}/measures.json`, JSON.stringify(measures, null, 2));
  console.log(JSON.stringify(measures, null, 2));
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
