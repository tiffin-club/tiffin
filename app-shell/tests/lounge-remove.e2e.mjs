// The person's own page moved from the Lounge to Mine, or deleted, from the Lounge itself, in a real browser on the real worker
// (wrangler dev, local D1/R2, its own empty state).
//   vite build && node tests/lounge-remove.e2e.mjs        (SHOTS=<dir> to keep screenshots; ASIS=1 only shows and says what happens)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8797, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-remove-');
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const ASIS = Boolean(process.env.ASIS);
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok && !ASIS) throw new Error(m); };
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' });
  const app = await ctx.newPage();
  const shot = async (n) => { if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
  await app.goto(BASE + '/');
  await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
  const make = async (title, color) => {
    const p = await j('/api/pages', 'POST', { title, subject: title, color, html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:${color};color:#fff;font:600 34px system-ui"><h1 style="font-size:34px">${title}</h1></body></html>` });
    if (!p?.id) throw new Error('publish: ' + JSON.stringify(p));
    await j(`/api/pages/${p.id}/lounge`, 'POST', { on: true });
    return p.id;
  };
  const tide = await make('Low tide', '#1F4B5A'), ridge = await make('Ridge line', '#6B3E2E'), dune = await make('Dune wind', '#8A6A2B');
  passes(CWD, [tide, ridge, dune], STATE);
  const listed = async (tab, id) => (await j('/api/feed?tab=' + tab)).pages.some((p) => p.id === id);
  /** Whether the page comes by as the Lounge is turned: only the page on show and the next stand in the DOM, so it is gone round once. */
  const inLine = async (id) => {
    if (await focused()) { await app.keyboard.press('Escape'); await app.getByRole('button', { name: 'Leave' }).click(); await app.waitForTimeout(700); }
    // Opened by its link, one's own work leads out to Mine: the Lounge is a turn of the pill away (the notice lies over it).
    await app.locator('.tabs button', { hasText: 'Lounge' }).evaluate((b) => b.click()); await app.waitForTimeout(700);
    for (let i = 0; i < 5; i++) {
      if (await app.locator(`.face[data-face="lounge"] [data-page="${id}"]`).count()) return true;
      await app.mouse.move(195, 420); await app.mouse.wheel(0, 400); await app.waitForTimeout(900);
    }
    return false;
  };
  const focused = () => app.evaluate(() => document.querySelector('.app').hasAttribute('data-focus'));
  const row = (name) => app.locator('.more-menu .row', { hasText: name });
  const open = async (id) => { await app.goto(`${BASE}/?p=${id}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 }); await app.waitForTimeout(500); await more(); };
  // The rail and ✕ are away in Focus until the mouse moves over the page.
  const more = async () => {
    if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click(); await app.waitForTimeout(500);
    await app.locator('.rail [aria-label="More"]').click(); await app.locator('.about h1 button, .more-menu').first().waitFor(); if (await app.locator('.about').count()) await app.locator('.about h1 button').click(); await row('Details').waitFor(); await app.waitForTimeout(500);
  };
  const twice = async (name) => { await row(name).click(); await app.waitForTimeout(150); await row(name).click(); await app.waitForTimeout(900); };

  // 1. Taken out of the Lounge from its ⋯: gone from the Lounge at once, still in Mine; a tap on the notice sends it back.
  await open(tide); await shot('1-menu');
  const offered = await row('Move to Mine').count() === 1;
  check(offered, 'the menu of one\'s own page in the Lounge offers Move to Mine');
  if (offered) {
    await row('Move to Mine').click(); await app.waitForTimeout(250); await shot('2-armed');
    check(await listed('lounge', tide), 'one tap only arms the row');
    await row('Move to Mine').click(); await app.waitForTimeout(900); await shot('3-removed');
    check(!(await listed('lounge', tide)) && await listed('mine', tide), 'removed: out of the Lounge, still in Mine');
    check(!(await focused()) && !(await inLine(tide)), 'removed: the page left the screen and the Lounge\'s line');
    await app.locator('.notice', { hasText: 'Tap to undo' }).click(); await app.waitForTimeout(900);
    check(await listed('lounge', tide) && await inLine(tide), 'undo: back in the Lounge');
  }

  // 2. Deleted from the Lounge: off the stage and the Lounge at once, into the Trash; undone, back in both.
  await open(ridge); await twice('Delete'); await shot('4-deleted');
  check(!(await listed('mine', ridge)) && !(await listed('lounge', ridge)), 'deleted: the server lists it nowhere');
  check(!(await focused()), 'deleted: the page left the stage');
  check(!(await inLine(ridge)), 'deleted: the page left the Lounge\'s line');
  if (!ASIS) {
    await app.locator('.notice', { hasText: 'Tap to undo' }).click(); await app.waitForTimeout(900);
    check(await listed('lounge', ridge) && await inLine(ridge), 'undo: back from the Trash, in the Lounge');
  }

  // 3. A page its owner hid from Mine still stands in the Lounge, and is taken out from there too.
  await j(`/api/pages/${dune}/hide`, 'POST', { hidden: true });
  await open(dune); await shot('5-hidden-menu');
  check(await row('Show in Mine').count() === 1 && await row('Move to Mine').count() === 1 && await row('Delete').count() === 1, 'a page hidden from Mine can be moved and deleted from the Lounge');
  await twice('Move to Mine');
  check(!(await listed('lounge', dune)) && await listed('mine', dune) && !(await j('/api/pages?in=hidden')).pages.some((p) => p.id === dune), 'moved to Mine, a hidden page shows in Mine again');
  await app.locator('.notice', { hasText: 'Tap to undo' }).click(); await app.waitForTimeout(900);
  check(await listed('lounge', dune) && (await j('/api/pages?in=hidden')).pages.some((p) => p.id === dune), 'undo: in the Lounge, hidden from Mine as before');

  // 4. A refusal says so, and the page is where it was.
  await app.route('**/api/pages/*/lounge', (r) => r.fulfill({ status: 500, json: { error: 'X' } }));
  await app.route((u) => u.pathname === `/api/pages/${tide}`, (r) => (r.request().method() === 'DELETE' ? r.fulfill({ status: 500, json: { error: 'X' } }) : r.continue()));
  for (const name of ['Move to Mine', 'Delete']) {
    await open(tide); if (await row(name).count() === 0) continue;
    await twice(name);
    check(await app.locator('.notice', { hasText: 'That did not go through' }).count() === 1 && await inLine(tide), `${name} refused: said, and the page is back`);
  }
  await app.unrouteAll({ behavior: 'ignoreErrors' });

  // The header's own way from the Lounge to Mine: the page stands there.
  await app.goto(BASE + '/'); await app.waitForTimeout(1200); await shot('6-lounge');
  await app.locator('.header').getByRole('button', { name: 'Mine' }).click(); await app.waitForTimeout(1200); await shot('7-mine');
  check(await app.evaluate(() => document.querySelector('.face[data-face="profile"]').hasAttribute('data-on')), 'the header leads from the Lounge to Mine');

  // 5. Signed out it is someone else's page: neither row.
  await ctx.clearCookies(); await app.goto(`${BASE}/?p=${dune}`); await app.locator('.app[data-focus]').waitFor({ timeout: 8000 }); await app.waitForTimeout(500);
  if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click(); await app.locator('.rail [aria-label="More"]').click(); await app.locator('.about [aria-label="Report"]').waitFor();
  check(await app.locator('.about [aria-label="Trash"]').count() === 0 && await row('Move to Mine').count() === 0 && await row('Delete').count() === 0, 'someone else\'s page offers neither');
  console.log('lounge-remove: done');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
