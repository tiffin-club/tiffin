// Where a work leads out to, in a real browser (docs/INTERACTION_SPEC.md §0.6): build the app, run the worker, open works by their
// links and leave them by the menu Escape opens (the app's and the page's own), by two Escapes in one breath, ✕ and the system's back. Out of the
// menu a work's own screen comes first, and one more step leads on (owner 01-02).
//   node tests/leave.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8797, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch();
const opt = { viewport: { width: 390, height: 844 }, hasTouch: true };
/** Someone signed in, with a way to ask the API as them. */
const person = async () => {
  const ctx = await browser.newContext(opt), p = await ctx.newPage(); await p.goto(BASE + '/');
  const j = (path, body) => p.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
  await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {});
  const make = async (title, subject = title) => { const r = await j('/api/pages', { title, subject, color: '#23405a', html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#23405a;color:#fff;font:600 32px system-ui}</style></head><body><main>${title}</main></body></html>` }); return r.id ?? fail(`"${title}" was not kept: ${JSON.stringify(r)}`); };
  const get = (path) => p.evaluate(async (path) => (await fetch(path)).json(), path);
  return { ctx, j, get, make };
};
/** The work's own screen, and one step on from it. */
const own = async (p) => { await p.locator('.app[data-view]:not([data-focus])').waitFor({ timeout: 3000 }).catch(() => fail('the menu did not lead to the work\'s own screen')); await p.waitForTimeout(500); if (await p.locator('.pause').count()) fail('the menu stands over the work\'s own screen'); await p.keyboard.press('Escape'); await p.locator('.app[data-view]').waitFor({ state: 'detached', timeout: 3000 }); };
const twice = async (p) => { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); };
const WAYS = {
  'Escape': async (p) => { await p.keyboard.press('Escape'); await p.locator('.pause').getByRole('button', { name: 'Back' }).click({ timeout: 3000 }); await own(p); },
  'Escape in the page': async (p) => { await p.mouse.click(195, 300); await p.keyboard.press('Escape'); await p.locator('.pause').getByRole('button', { name: 'Back' }).click({ timeout: 3000 }); await own(p); },
  'two Escapes': async (p) => { await twice(p); await own(p); },
  'two Escapes in the page': async (p) => { await p.mouse.click(195, 300); await twice(p); await own(p); },
  '✕': (p) => p.evaluate(() => document.querySelector('.focus-exit').click()),
  'the system\'s back': (p) => p.evaluate(() => history.back()),
};
/** Opens an address in a new tab, waits for the work to play, and leaves it. */
const leave = async (ctx, url, way) => {
  const p = await ctx.newPage(); await p.goto(BASE + url);
  await p.locator('.app[data-focus] .player-stage iframe').first().waitFor({ timeout: 15000 }).catch(() => fail(`${url} did not open in Focus`));
  await p.waitForTimeout(1200);
  await WAYS[way](p);
  await p.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 3000 }).catch(() => fail(`${way} did not lead out of ${url}`));
  await p.waitForTimeout(700);
  return p;
};
/** The face shown, the grid over it, its ringed card, and whether a card so named is whole on the screen. */
const seen = (p, name) => p.evaluate((name) => {
  const face = document.querySelector('.face[data-on]'), grid = [...face.querySelectorAll('.mgrid, .bundle')].at(-1);
  const inSight = [...(grid ?? face).querySelectorAll('.cover, .card, .oth-pic, .bundle [data-key]')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.top < innerHeight && (e.textContent.includes(name) || e.getAttribute('aria-label')?.includes(name)); });
  return { face: face.dataset.face, grid: grid?.getAttribute('aria-label') ?? null, on: document.activeElement?.closest('.mshelf .cover')?.textContent.includes(name) ?? false, ring: grid?.querySelector('[aria-current="true"]')?.getAttribute('aria-label') ?? null, inSight };
}, name);
const want = (got, is, how) => { for (const [k, v] of Object.entries(is)) if (got[k] !== v) fail(`${how}: ${k} is ${JSON.stringify(got[k])}, not ${JSON.stringify(v)} (${JSON.stringify(got)})`); };
const shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/leave-${n}.png` }) : undefined);
try {
  await up();
  const a = await person(), b = await person();
  // Oldest first, so the shelf's row (twelve) ends before it.
  const old = await a.make('Oldest work');
  for (let i = 1; i <= 8; i++) await a.make(`Work ${i}`);
  const k1 = await a.make('Kyoto one', 'Kyoto'); await a.make('Kyoto two', 'Kyoto');
  const works = []; for (let i = 0; i < 5; i++) { const id = await b.make(`Lounge ${i}`); await b.j(`/api/pages/${id}/lounge`, { on: true }); works.push(id); }
  passes(CWD, works);
  // A day starts ten tiffins of one's own: the rest of a long shelf is what they saved.
  const kept = await a.get('/api/feed?tab=lounge'); for (const id of works) await a.j(`/api/tiffins/${kept.pages.find((p) => p.id === id).tr}/save`, {});

  // 1. The person's own chapter: Mine, its tiffin laid out and that chapter ringed, whichever way they leave it.
  await Promise.all(Object.keys(WAYS).map(async (way, i) => {
    // One chapter for all, and not the latest: they are one person's tabs, and the last one looked at is the one ringed.
    const p = await leave(a.ctx, `/?p=${k1}`, way), name = 'Kyoto one';
    want(await seen(p, name), { face: 'profile', grid: 'Kyoto', ring: `1. ${name}`, inSight: true }, `own chapter, left by ${way}`);
    if (!i) await shot(p, 'own-chapter');
    // One more step leads to the shelves, and only that.
    if (way.startsWith('the system')) await p.evaluate(() => history.back()); else await p.keyboard.press('Escape');
    await p.waitForTimeout(500);
    want(await seen(p, 'Kyoto'), { face: 'profile', grid: null, inSight: true }, `the next step after ${way}`);
    await p.close();
  }));
  // 2. The person's own work alone in its tiffin, past the end of its shelf's row: the shelf laid out, open where it is.
  { const p = await leave(a.ctx, `/?p=${old}`, 'Escape'); want(await seen(p, 'Oldest work'), { face: 'profile', grid: null, on: true, inSight: true }, 'their oldest work, on the shelf where it stands'); await shot(p, 'own-old'); await p.close(); }
  // 3. A work of the Lounge's: the Lounge, on that work, not on another. Its maker's own link to it leads to Mine.
  for (const [i, id] of works.entries()) { const p = await leave(a.ctx, `/?p=${id}`, 'Escape'); want(await seen(p, `Lounge ${i}`), { face: 'lounge', inSight: true }, `the Lounge's work ${i}`); await p.close(); }
  { const p = await leave(b.ctx, `/?p=${works[0]}`, 'Escape'); want(await seen(p, 'Lounge 0'), { face: 'profile', on: true, inSight: true }, 'their own work in the Lounge'); await shot(p, 'own-cover'); await p.close(); }
  // 4. Sent by a link: not kept, the Lounge holds it for them; kept, Mine, among what stands there of others.
  const { key } = await a.j(`/api/pages/${old}/link`, {});
  if (!key) fail('no key for the link');
  { const p = await leave(b.ctx, `/?p=${old}&k=${key}`, 'Escape'); want(await seen(p, 'Oldest work'), { face: 'lounge', inSight: true }, 'sent, not kept'); await p.close(); }
  await b.j('/api/fork', { id: old, k: key });
  { const p = await leave(b.ctx, `/?p=${old}&k=${key}`, 'Escape'); want(await seen(p, 'Oldest work'), { face: 'profile', inSight: true }, 'sent and kept'); await p.close(); }
  // 5. Played from a tiffin laid out: two Escapes to the work's own screen, from which it plays again; one more to the tiffin, another to the shelves.
  await Promise.all([{ width: 390, height: 844 }, { width: 1440, height: 900 }].map(async (size) => {
    const p = await a.ctx.newPage(), at = `${size.width} wide`; await p.setViewportSize(size); await p.goto(BASE + '/'); await p.waitForTimeout(1200);
    await p.locator('.tabs').getByRole('button', { name: 'Mine' }).click();
    const kyoto = p.locator('.face[data-face="profile"] [data-key]', { hasText: 'Kyoto' }).first(); await kyoto.waitFor({ timeout: 8000 }); await p.waitForTimeout(500);
    await kyoto.locator('.pile-hand').or(kyoto).first().click(); await p.locator('.bundle [aria-label$="Kyoto one"]').first().click({ timeout: 4000 });
    for (const inIt of [false, true]) {
      await p.locator('.view-play, .beside-play').filter({ visible: true }).click({ timeout: 4000 }); await p.locator('.app:not([data-view])').waitFor({ timeout: 4000 }); await p.waitForTimeout(700);
      if (inIt) await p.mouse.click(size.width / 2, size.height / 3);
      await twice(p); await p.locator('.app[data-view]').waitFor({ timeout: 3000 }).catch(() => fail(`two Escapes did not lead to the work, ${at}`)); await p.waitForTimeout(600);
      if (!(await p.locator('.app[data-view]').count()) || await p.locator('.pause').count()) fail(`two Escapes went past the work, ${at}`);
    }
    await shot(p, `own-screen-${size.width}`);
    await p.keyboard.press('Escape'); await p.locator('.app[data-view]').waitFor({ state: 'detached', timeout: 3000 });
    if (!(await p.locator('.bundle [aria-current][aria-label$="Kyoto one"]').count())) fail(`the third did not lead to the tiffin it was opened from, ${at}`);
    await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.locator('.bundle').waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail(`the fourth did not lead to the shelves, ${at}`));
    await p.close();
  }));
  console.log('leave ok: each work led out to where it lives, in sight');
} finally {
  await browser.close();
  process.kill(-dev.pid);
}
