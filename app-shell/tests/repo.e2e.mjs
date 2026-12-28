// A page's maker puts the GitHub repository it is built from in its Details, changes it and takes it off, and anyone else reads the link;
// the open source it stands on is named there, each project under its own finger, and on a spin-off of it: in a real browser on the real
// worker (wrangler dev, local D1/R2, its own empty state).
//   vite build && node tests/repo.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8857, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-repo-');
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) throw new Error(m); };
const STANDS = [['three.js', 'mrdoob/three.js', 'MIT'], ['Rapier', 'dimforge/rapier.js', 'Apache-2.0'], ['Pretendard', 'orioncactus/pretendard', 'OFL-1.1']].map(([name, at, license]) => ({ name, url: 'https://github.com/' + at, license }));
const REPO = 'https://github.com/acme-studio/night-harbour-at-low-tide', browser = await chromium.launch();
try {
  await up();
  await Promise.all([['phone-dark', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }], ['phone-light', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'light' }], ['small', { viewport: { width: 320, height: 568 }, hasTouch: true, colorScheme: 'dark' }], ['desk', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }]].map(async ([name, o]) => {
    const ctx = await browser.newContext({ ...o, deviceScaleFactor: 2 }), app = await ctx.newPage(), errors = [], shot = async (n) => { if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}-${n}.png` }); };
    app.on('pageerror', (e) => errors.push(e.message));
    const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
    await app.goto(BASE + '/');
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const { id } = await j('/api/pages', 'POST', { open_source: STANDS, title: 'Night harbour ' + name, subject: 'Harbour ' + name, color: '#10243A', html: '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:#10243A;color:#F3E9D2;font:600 40px system-ui">Harbour</body></html>' });
    await app.goto(`${BASE}/?p=${id}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 25000 });
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click();
    await app.waitForTimeout(500); await app.locator('.rail [aria-label="More"]').first().click(); await app.getByRole('button', { name: 'Details' }).click();
    const add = app.getByRole('button', { name: 'Add GitHub link' }), change = app.getByRole('button', { name: 'Change GitHub link' }), field = app.getByRole('textbox', { name: 'GitHub link' }), link = app.locator('.more-menu .about .made-by:not(.stands) a[href^="https://github.com/"]'), menu = app.locator('.more-menu');
    await add.waitFor({ timeout: 5000 }); await app.waitForTimeout(600); await shot('1-details');
    const met = await app.locator('.stands a').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [document.elementFromPoint(r.x + r.width / 2, r.y + 3) === e && document.elementFromPoint(r.x + r.width / 2, r.bottom - 3) === e && r.height >= 32, e.getAttribute('href')]; }));
    check(JSON.stringify(met) === JSON.stringify(STANDS.map((o) => [true, o.url])), `${name}: each open source project it stands on is there to press, none under another ${JSON.stringify(met)}`);
    check((await add.boundingBox()).height >= 44, `${name}: its maker has the row, a whole tap high`);
    await add.click();
    check(await field.evaluate((e) => e === document.activeElement && parseFloat(getComputedStyle(e).fontSize) >= 16), `${name}: the field has the keys at once, at a size a phone does not zoom to`);
    await field.press('Escape');
    check(await add.isVisible(), `${name}: Escape puts the field away and leaves Details open`);
    await add.click(); await field.fill('my laptop'); await field.press('Enter');
    check(await app.getByRole('alert').isVisible() && !(await j(`/api/pages/${id}/details`)).repo, `${name}: what is no repository is not kept, and is said`);
    // The keys come up: the window shrinks to them (a Home Screen app).
    if (o.hasTouch) {
      const { width, height } = o.viewport, keys = height - 300;
      await app.setViewportSize({ width, height: keys }); await app.waitForTimeout(400); await shot('2-keys');
      const f = await app.locator('.repo-field').boundingBox(), m = await menu.boundingBox();
      check(f.y >= m.y && f.y + f.height <= m.y + m.height && m.y + m.height <= keys && m.y >= 0, `${name}: the field, and what was wrong with it, stand whole in the menu, over the keys`);
      await app.setViewportSize({ width, height });
    }
    // And over it, where the window keeps its height (Safari): what is seen of it is all that shrinks.
    if (name === 'phone-light') {
      await field.press('Escape');
      await app.evaluate(() => { const vv = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); });
      await add.click(); await app.evaluate(() => { visualViewport.height = innerHeight - 336; visualViewport.dispatchEvent(new Event('resize')); }); await app.waitForTimeout(300); await shot('2-over');
      const f = await field.boundingBox(), m = await menu.boundingBox();
      check(f.y + f.height <= 508 && m.y >= 0 && m.y + m.height <= 508, `${name}: and over keys that lie upon the window`);
    }
    await field.fill(REPO + '.git'); await app.getByRole('button', { name: 'Save GitHub link' }).click(); await change.waitFor({ timeout: 5000 }); await app.waitForTimeout(400); await shot('3-link');
    const a = await link.boundingBox(), m = await menu.boundingBox();
    check(await link.getAttribute('href') === REPO && a.height >= 40 && a.x + a.width <= m.x + m.width, `${name}: the link stands in Details, inside the menu, with its touch`);
    check(await menu.evaluate((e) => e.scrollWidth <= e.clientWidth && !e.style.bottom), `${name}: nothing runs off its side, and it is back at its own foot`);
    await change.click(); await field.fill(''); await field.press('Enter'); await add.waitFor({ timeout: 5000 });
    check(!(await j(`/api/pages/${id}/details`)).repo && await link.count() === 0, `${name}: emptied, it is taken off`);
    await j(`/api/pages/${id}/remixable`, 'POST', { on: true });
    const spin = await j(`/api/pages/${id}/remix`, 'POST', {});
    check(JSON.stringify((await j(`/api/pages/${spin.id}/details`)).openSource) === JSON.stringify(STANDS), `${name}: a spin-off of it stands on the same`);
    check(errors.length === 0, `${name}: no error ${errors.join('; ')}`);
    await ctx.close();
  }));
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
