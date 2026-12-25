// A page's maker sends it to the Lounge and is asked, once, whether others may make spin-offs of it, in a real browser on the real worker
// (wrangler dev, local D1/R2, its own empty state).
//   vite build && node tests/remix-ask.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8823, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-ask-');
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) throw new Error(m); };
const browser = await chromium.launch();
try {
  await up();
  for (const [name, o] of [['phone-dark', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }], ['phone-light', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'light' }], ['desk', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }]]) {
    const ctx = await browser.newContext(o), app = await ctx.newPage(), errors = [];
    app.on('pageerror', (e) => errors.push(e.message));
    const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
    await app.goto(BASE + '/');
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const { id } = await j('/api/pages', 'POST', { title: 'Low tide ' + name, subject: 'Tides ' + name, color: '#1F4B5A', html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:#1F4B5A;color:#fff;font:600 40px system-ui"><p>Low tide ${name}</p></body></html>` });
    await app.goto(`${BASE}/?p=${id}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 });
    const tap = async (label) => {
      for (let i = 0; i < 12 && await app.evaluate(() => document.querySelector('.app')?.getAttribute('data-chrome') === 'off'); i++) { await app.mouse.move(150 + i * 7, 300); await app.mouse.move(160 + i * 7, 310); await app.waitForTimeout(300); }
      await app.locator(`.rail [aria-label="${label}"]`).first().click();
    };
    const sheet = app.getByRole('dialog', { name: 'Let others make spin-offs?' }), allowed = async () => (await j(`/api/pages/${id}/details`)).allowRemix;
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    await tap('Send to the Lounge'); await sheet.waitFor({ timeout: 5000 }); await app.waitForTimeout(500);
    if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    const small = await sheet.locator('button').evaluateAll((l) => l.filter((b) => b.getBoundingClientRect().height < 44).length);
    check(small === 0 && await allowed() === false, `${name}: asked as the page goes up, with whole taps, and nothing is allowed yet`);
    if (name === 'desk') { await app.keyboard.press('Escape'); await sheet.waitFor({ state: 'detached' }); check(await allowed() === false && await app.evaluate(() => document.querySelector('.app').hasAttribute('data-focus')), 'Escape closes the question alone, and it stays off'); }
    else { await sheet.getByRole('button', { name: 'Allow spin-offs' }).click(); await sheet.waitFor({ state: 'detached' }); await app.waitForTimeout(400); check(await allowed() === true, 'Allow spin-offs allows it'); }
    const again = await j(`/api/pages/${id}/lounge`, 'POST', { on: true, ask: true });
    check(again.askRemix === undefined && errors.length === 0, 'it is not asked again' + errors.join('; '));
    await ctx.close();
  }
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
