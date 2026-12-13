// The app's surfaces and the player curtain, shot and measured the same way before and after a change.
//   node tests/surface.e2e.mjs <out-dir>        (after `vite build`)
// It runs the worker (wrangler dev), signs a test person in, hands the app fixed pages (tests/fixtures/pages) and a stand-in
// YouTube frame, and for a phone (390x844, a notch's 47 px safe top) and a desk (1280x800), dark and light, writes:
//   01-page, 02-sheet, 03-press (phone), 04-swipe-mid, 05-cube-mid, 06-gallery, 07-player, 08-player-tucked
// and measures.json: how soon a press shows, whether counts keep their width, where the tucked player sits.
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
// A stand-in for YouTube's embed: it answers the iframe API as YouTube does (infoDelivery with the time, the length and the state) and takes seekTo.
const YT = `<!doctype html><body style="margin:0;background:#202020;color:#fff;font:600 15px system-ui;display:grid;place-items:center;height:100vh">
<div style="text-align:center"><div style="width:68px;height:48px;border-radius:12px;background:#f00;margin:0 auto 10px"></div>stand-in video</div><script>
let t = 64, playing = true, to = null;
addEventListener('message', (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } to = e.source;
  if (m.func === 'seekTo') t = +m.args[0]; if (m.func === 'pauseVideo') playing = false; if (m.func === 'playVideo') playing = true; });
setInterval(() => { if (playing) t += .25; to && to.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: t, duration: 245, playerState: playing ? 1 : 2 } }), '*'); }, 250);
</script>`;

const routes = async (ctx) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: PAGES.map(([id, title, color], i) => ({ id, title, tiffin: i < 2 ? 'Coast' : 'Morning', color, likes: [1, 11, 111][i] })) } }));
  await ctx.route(BASE + '/api/marks*', (r) => r.fulfill({ json: { like: ['first', 'ridge', 'pour'], favorite: [], report: [] } }));
  await ctx.route(BASE + '/api/youtube/*', (r) => r.fulfill({ json: { embeddable: true, title: 'Harbour wall at low tide (stand-in)', author: 'Stand-in channel' } }));
  await ctx.route(/^https:\/\/www\.youtube-nocookie\.com\/embed\//, (r) => r.fulfill({ body: YT, headers: { 'content-type': 'text/html' } }));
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

    // Counts keep their width as they change: the rail's like count, written 111 and then 888.
    m.count = await app.evaluate(() => { const s = document.querySelector('.face[data-on] .rail span'); if (!s) return null; const w = (t) => { s.textContent = t; return s.getBoundingClientRect().width; }; const r = { w111: w('111'), w888: w('888'), w1: w('1'), w8: w('8') }; s.textContent = '1'; return r; });

    // A sheet over the page (More), and a press on one of its rows.
    await app.locator(ON + '.rail [aria-label="More"]').click();
    await app.locator('.sheet').waitFor();
    await app.waitForTimeout(500);
    await shot('02-sheet', app);
    m.sheetEdge = await app.evaluate(() => getComputedStyle(document.querySelector('.sheet')).boxShadow);
    if (view.touch) {
      // How soon a press shows: from the touch to the first frame the row is scaled, read frame by frame in the page.
      const row = app.locator('.sheet .row').first();
      const b = await row.boundingBox();
      await app.evaluate(() => {
        const el = document.querySelector('.sheet .row'); window.__press = null;
        el.addEventListener('touchstart', (e) => { const t0 = e.timeStamp; const look = () => { const tr = getComputedStyle(el).transform; if (tr !== 'none' && tr !== 'matrix(1, 0, 0, 1, 0, 0)') { window.__press = { ms: performance.now() - t0, transform: tr }; return; } if (performance.now() - t0 < 400) requestAnimationFrame(look); else window.__press = { ms: null }; }; requestAnimationFrame(look); }, { once: true, passive: true });
      });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await app.waitForTimeout(160);
      await shot('03-press', app);
      m.press = await app.evaluate(() => window.__press);
      m.pressHeld = await row.evaluate((el) => getComputedStyle(el).transform);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    }
    await app.keyboard.press('Escape');
    await app.waitForTimeout(400);
    if (await app.locator('.sheet').count()) { await app.mouse.click(5, view.viewport.height / 3); await app.waitForTimeout(400); }

    // The player curtain: a YouTube link a page asks for plays in it; Escape tucks it to the top.
    await app.evaluate(() => dispatchEvent(new CustomEvent('tiffin:out', { detail: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })));
    await app.locator('.pcurtain iframe').waitFor({ timeout: 8000 });
    await app.waitForTimeout(2800);
    await shot('07-player', app);
    m.player = await app.evaluate(() => { const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; }; return { scene: r('.scene'), sceneT: getComputedStyle(document.querySelector('.scene')).transform, playerH: getComputedStyle(document.documentElement).getPropertyValue('--player-h'), curtain: r('.pcurtain'), grip: r('.pc-grip'), times: [...document.querySelectorAll('.pc-time')].map((e) => e.textContent), scrub: r('.pc-scrub') }; });
    await app.keyboard.press('Escape');
    await app.waitForTimeout(800);
    await shot('08-player-tucked', app);
    m.tucked = await app.evaluate(() => { const e = document.querySelector('.pc-tab, .pc-isle, .pc-mini'); if (!e) return null; const b = e.getBoundingClientRect(); const p = document.createElement('div'); p.style.cssText = 'position:fixed;padding-top:env(safe-area-inset-top)'; document.body.append(p); const safe = parseFloat(getComputedStyle(p).paddingTop); p.remove(); return { cls: e.className, top: Math.round(b.top), bottom: Math.round(b.bottom), height: Math.round(b.height), safeTop: safe }; });
    // Close it: lift it back and take the media away by reloading.
    await app.goto(BASE + '/');
    await app.frameLocator(ON + 'iframe[title="Low tide, first light"]').locator('h1').waitFor({ timeout: 20000 });
    await app.waitForTimeout(600);

    // Across to Mine, held half way: the cube turns, and what is behind the faces shows.
    const W = view.viewport.width, H = view.viewport.height;
    const touchDrag = async (from, to, steps = 8) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] }); for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * i / steps, y: from[1] + (to[1] - from[1]) * i / steps }] }); await app.waitForTimeout(16); } };
    const mouseDrag = async (from, to, steps = 8) => { await app.mouse.move(...from); await app.mouse.down(); for (let i = 1; i <= steps; i++) { await app.mouse.move(from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await app.waitForTimeout(16); } };
    const drag = view.touch ? touchDrag : mouseDrag;
    const letGo = async () => { if (view.touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await app.mouse.up(); };
    // A sweep on the page goes through the page's bridge; start it on the page's left half, away from the rail.
    await drag([W * .6, H * .45], [W * .6 - W * .35, H * .45]);
    await app.waitForTimeout(120);
    await shot('05-cube-mid', app);
    await letGo();
    await app.waitForTimeout(900);
    await app.goto(BASE + '/');
    await app.frameLocator(ON + 'iframe[title="Low tide, first light"]').locator('h1').waitFor({ timeout: 20000 });
    await app.waitForTimeout(600);

    // Mine's floor: the gallery of a tiffin's pages (a page folds back into it with a drag down).
    await drag([W * .4, H * .35], [W * .4, H * .8], 10);
    await letGo();
    await app.waitForTimeout(1200);
    await shot('06-gallery', app);
    m.stageBg = await app.evaluate(() => { const f = document.querySelector('.face[data-on]'); const s = document.querySelector('.stage'); return { face: getComputedStyle(f).backgroundImage.slice(0, 160), stage: getComputedStyle(s).backgroundImage.slice(0, 160), ambient: getComputedStyle(f).getPropertyValue('--stage-ambient').slice(0, 160) }; });

    // Liked (a tab whose pages turn sideways), held half way through a sideways drag.
    await app.locator('.header [aria-label="You"]').click();
    await app.getByText('Liked', { exact: true }).first().click();
    await app.frameLocator(ON + 'iframe[title="Low tide, first light"]').locator('h1').waitFor({ timeout: 10000 });
    await app.waitForTimeout(800);
    await drag([W * .7, H * .5], [W * .7 - W * .3, H * .5]);
    await app.waitForTimeout(120);
    await shot('04-swipe-mid', app);
    m.swipe = await app.evaluate(() => [...document.querySelectorAll('.face[data-on] .pages iframe')].map((f) => { const b = f.getBoundingClientRect(); return { title: f.title, left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), radius: getComputedStyle(f).borderRadius }; }));
    await letGo();
    await ctx.close();
  }
  writeFileSync(`${OUTDIR}/measures.json`, JSON.stringify(measures, null, 2));
  console.log(JSON.stringify(measures, null, 2));
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
