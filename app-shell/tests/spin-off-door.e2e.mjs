// A page's maker sends it to the Lounge: its Details show that others may make spin-offs of it, and one press there turns it off, in a real browser on the real worker
// (wrangler dev, local D1/R2, its own empty state).
//   vite build && node tests/spin-off-door.e2e.mjs        (SHOTS=<dir> to keep screenshots)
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
    // tiffin's browser is not here: the page has passed its check.
    execSync(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "DELETE FROM page_checks WHERE page_id = '${id}'; INSERT INTO page_meta (page_id, source, gate, at) VALUES ('${id}', 'person', '{\\"g2\\":\\"pass\\"}', 1) ON CONFLICT(page_id) DO UPDATE SET gate = excluded.gate, unchecked = NULL;"`, { cwd: CWD, stdio: 'ignore' });
    await app.goto(`${BASE}/?p=${id}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 });
    const tap = async (label) => {
      if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click(); await app.waitForTimeout(500);
      await app.locator(`.rail [aria-label="${label}"]`).first().click();
    };
    const turn = app.getByRole('button', { name: 'Allow spin-offs' }), allowed = async () => (await j(`/api/pages/${id}/details`)).allowRemix;
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    check(await allowed() === false, `${name}: off while it is theirs alone`);
    await tap('Send to the Lounge'); await app.locator('.rail [aria-label="In the Lounge"]').first().waitFor({ timeout: 8000 }); for (let i = 0; i < 40 && !await allowed(); i++) await app.waitForTimeout(150);
    // Nothing is told as it goes up (lounge-send.e2e.mjs): the switch is in the ⋯, under Details.
    await app.locator('.rail [aria-label="More"]').first().click(); await app.getByRole('button', { name: 'Details' }).click(); await turn.waitFor({ timeout: 5000 }); await app.waitForTimeout(600);
    if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}-on.png` });
    const box = await turn.boundingBox();
    check(await turn.getAttribute('aria-pressed') === 'true' && await allowed() === true && box.width >= 44 && box.height >= 44, `${name}: on in the Lounge, and shown so in its Details, with a whole tap`);
    await turn.click(); await app.waitForTimeout(400);
    if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}-off.png` });
    check(await turn.getAttribute('aria-pressed') === 'false' && await allowed() === false, `${name}: one press turns it off`);
    const again = await j(`/api/pages/${id}/lounge`, 'POST', { on: true });
    check(again.spins === false && errors.length === 0, 'and it stays off ' + errors.join('; '));
    await ctx.close();
  }
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
