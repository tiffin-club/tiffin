// A work pressed while it is still loading in its card goes on loading over the whole screen, and back: one frame, asked for once (web/src/lent.ts).
//   node tests/lent-loading.e2e.mjs        (npm run build first; SHOTS=<dir> keeps screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = Number(process.env.PORT ?? 8823), BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--inspector-port', String(PORT + 1000), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const CSP = `sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: ${BASE}; connect-src blob: data:; frame-ancestors ${BASE}`;
const svg = (a, b) => `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844"><rect width="390" height="844" fill="${a}"/><circle cx="195" cy="360" r="120" fill="${b}"/></svg>`;
const WORKS = [['pg_slow', 'The slow one', '#1d3a52', '#f0b35a'], ['pg_next', 'The next one', '#3a1d2d', '#8fd0c0']];
let failed = 0; const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) failed++; };
const browser = await chromium.launch();
try {
  await up();
  for (const back of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' }), asked = [];
    // Its picture comes only once the test lets it: however slow the machine, the work is still loading as it is pressed.
    let come; const comes = new Promise((f) => { come = f; });
    await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); localStorage.setItem('tiffin.turn', 'push'); } catch { /* a sandboxed page has none */ } });
    await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: WORKS.map(([id, title, color]) => ({ id, title, tiffin: title, color, likes: 0, cover: `/play/${id}/assets/cover.svg` })) } }));
    await ctx.route(/\/play\/pg_(slow|next)/, async (r) => {
      const u = new URL(r.request().url()), w = WORKS.find(([id]) => u.pathname.includes(id));
      if (u.pathname.endsWith('cover.svg')) return r.fulfill({ contentType: 'image/svg+xml', body: svg(w[2], w[3]) });
      if (u.pathname.endsWith('late.svg')) { await comes; return r.fulfill({ contentType: 'image/svg+xml', body: svg('#0c5a3c', '#fff') }).catch(() => undefined); }
      asked.push(w[0]);
      return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head><body style="margin:0;background:#0c5a3c"><img src="${BASE}/play/${w[0]}/late.svg" style="width:100%"></body></html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP } });
    });
    const app = await ctx.newPage(), t0 = Date.now(), times = () => asked.filter((x) => x === 'pg_slow').length, shot = async (n) => { if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
    // The page's own load event waits for the work in its card, whose picture is held here.
    await app.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    const frame = await app.locator('.work[data-plays] .card-live').first().elementHandle({ timeout: 15000 });
    await app.waitForTimeout(500);
    check(!(await frame.evaluate((f) => f.hasAttribute('data-drawn'))), 'the work has not drawn as it is pressed (the test is right)');
    await app.locator('.lead-play').click(); await app.waitForTimeout(900);
    const at = (q) => app.evaluate((s) => document.querySelector(s) !== null, q);
    check(await frame.evaluate((f) => f.isConnected && f.hasAttribute('data-lent')), 'over the whole screen it is the same frame, lent');
    check(await at('.reel .leaf[data-rel="0"] .card-hole:not([data-drawn])'), 'its picture stands there until it has drawn');
    check(asked.filter((x) => x === 'pg_next').length === 0, 'the work beside it waits until it stands');
    const scale = () => app.evaluate(() => Number(getComputedStyle(document.querySelector('.reel .leaf[data-rel="0"] .card')).scale) || 1), a = await scale(); await app.waitForTimeout(500); check((await scale()) > a, 'the picture goes on coming nearer'); await shot('1-waits');
    if (back) {
      await app.locator('.focus-x, [aria-label="Back"]').first().click(); await app.waitForFunction(() => !document.querySelector('.reel'), null, { timeout: 4000 });
      check(await frame.evaluate((f) => f.isConnected), 'closed before it drew, its card has the same frame');
    }
    come();
    await frame.evaluate((f) => new Promise((done, no) => { const t = setTimeout(() => no(new Error('it never drew')), 12000), go = () => (f.hasAttribute('data-drawn') ? (clearTimeout(t), done()) : requestAnimationFrame(go)); go(); }));
    for (let i = 0; i < 4; i++) { await shot(`${back ? 'b' : 'a'}-drew-${i}`); await app.waitForTimeout(90); }
    console.log('     drew', Date.now() - t0, 'ms from the start');
    await app.waitForTimeout(500);
    if (!back) check(await app.evaluate(() => getComputedStyle(document.querySelector('.reel .leaf[data-rel="0"] .card')).opacity === '0'), 'its picture is gone once it stands');
    await shot(back ? '3-home' : '2-stands');
    check(times() === 1, `it was asked for once (${times()})`);
    await ctx.close();
  }
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
process.exit(failed ? 1 : 0);
