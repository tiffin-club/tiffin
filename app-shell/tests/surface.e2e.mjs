// The app's common surfaces (cards, sheets, buttons), shot and measured the same way before and after a change.
//   node tests/surface.e2e.mjs <out-dir>        (after `vite build`)
// It runs the worker (wrangler dev), signs a test person in, hands the app fixed pages (tests/fixtures/pages), and for a phone
// (390x844, a notch's 47 px safe top) and a desk (1280x800), dark and light, writes 01-page, 02-menu, 03-press (phone)
// and measures.json: how soon a press shows (headless Chromium, not a device), whether numbers keep their width, the menu's edge.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUTDIR = process.argv[2] ?? 'surface-shots';
mkdirSync(OUTDIR, { recursive: true });
const PORT = 8798, BASE = `http://localhost:${PORT}`;
const CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };

const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const PAGES = [['first', 'Low tide, first light', '#36414F'], ['ridge', 'Ridge line, last light', '#5B3A2E'], ['pour', 'The pour-over, slowly', '#2E4A3F']];
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const routes = async (ctx) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: PAGES.map(([id, title, color], i) => ({ id, title, tiffin: i < 2 ? 'Coast' : 'Morning', color, likes: [1, 11, 111][i] })) } }));
  await ctx.route(BASE + '/api/marks*', (r) => r.fulfill({ json: { like: ['first', 'ridge', 'pour'], favorite: [], report: [] } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(first|ridge|pour)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    const html = readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8').replace('<head>', `<head><script>${BRIDGE}</script>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};

const VIEWS = [
  { name: 'phone', viewport: { width: 390, height: 844 }, touch: true, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', safe: { top: 47, bottom: 34 } },
  { name: 'desk', viewport: { width: 1280, height: 800 }, touch: false },
];
const measures = {};
const browser = await chromium.launch();
try {
  await up();
  for (const view of VIEWS) for (const look of ['dark', 'light']) {
    const key = `${view.name}-${look}`;
    if (process.env.ONLY && process.env.ONLY !== key) continue;
    const m = measures[key] = {};
    const shot = (n, page) => page.screenshot({ path: `${OUTDIR}/${key}-${n}.png` });
    const ctx = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: 2, hasTouch: view.touch, isMobile: view.touch, colorScheme: look, ...(view.ua ? { userAgent: view.ua } : {}) });
    await routes(ctx);
    // The app starts dark whatever the phone says; light is the person's own choice, kept on the device (look.ts).
    await ctx.addInitScript((l) => localStorage.setItem('tiffin.look', l), look);
    const app = await ctx.newPage();
    const cdp = await ctx.newCDPSession(app);
    if (view.safe) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: view.safe });
    await app.goto(BASE + '/');
    await app.evaluate(async () => { const j = (p, b) => fetch(p, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(b) }); await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {}); });
    await app.goto(BASE + '/');
    const ON = '.face[data-on] ';
    await app.frameLocator(ON + 'iframe[title="Low tide, first light"]').locator('h1').waitFor({ timeout: 20000 });
    await app.evaluate(() => { localStorage.setItem('tiffin.seen', '1'); });
    await app.waitForTimeout(900);
    await shot('01-page', app);

    // Every number keeps its width: a digit run written in Inter (whose own digits are proportional) inside the page's foot, 111 then 888.
    m.count = await app.evaluate(() => { const host = document.querySelector('.face[data-on] .info .from'); if (!host) return null; const s = document.createElement('span'); s.style.fontFamily = 'Inter'; host.append(s); const w = (t) => { s.textContent = t; return +s.getBoundingClientRect().width.toFixed(2); }; const r = { w111: w('111'), w888: w('888'), numeric: getComputedStyle(s).fontVariantNumeric }; s.remove(); return r; });

    // More's menu over the page, and a press on one of its rows.
    await app.locator(ON + '.rail [aria-label="More"]').click();
    await app.locator('.more-menu').waitFor();
    await app.waitForTimeout(500);
    await shot('02-menu', app);
    m.menuEdge = await app.evaluate(() => getComputedStyle(document.querySelector('.more-menu')).boxShadow);
    if (view.touch) {
      // How soon a press shows: from the touch to the first frame the row is scaled, read frame by frame in the page.
      const row = app.locator('.more-menu .row').first();
      const b = await row.boundingBox();
      await app.evaluate(() => {
        const el = document.querySelector('.more-menu .row'); window.__press = null;
        el.addEventListener('touchstart', (e) => { const t0 = e.timeStamp; const look = () => { const tr = getComputedStyle(el).transform; if (tr !== 'none' && tr !== 'matrix(1, 0, 0, 1, 0, 0)') { window.__press = { ms: +(performance.now() - t0).toFixed(1), transform: tr }; return; } if (performance.now() - t0 < 400) requestAnimationFrame(look); else window.__press = { ms: null }; }; requestAnimationFrame(look); }, { once: true, passive: true });
      });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await app.waitForTimeout(160);
      await shot('03-press', app);
      m.press = await app.evaluate(() => window.__press);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    }
    await ctx.close();
  }
  writeFileSync(`${OUTDIR}/measures.json`, JSON.stringify(measures, null, 2));
  console.log(JSON.stringify(measures, null, 2));
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
