// Mine's lead in a real browser over the real worker (web/src/MineLead.tsx): the page that just came plays first in Mine, is not
// looked at by that, opens in Focus in the same frame, and once opened leads no more.
//   node tests/mine-lead.e2e.mjs
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8807, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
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
const covers = async (a) => (await a.get('/api/mine/tiffins')).tiffins;
const toMine = async (p) => { await p.locator('.tabs').getByRole('button', { name: 'Mine' }).click(); };
const leads = (p) => p.locator('.mlead-hit').getAttribute('aria-label', { timeout: 8000 });
try {
  await up();
  const a = await person();
  await a.make('Older'); await a.make('Newest');
  const p = await a.ctx.newPage(); await p.goto(BASE + '/'); await toMine(p);
  if (await leads(p) !== 'Newest') fail('the newest upload does not lead');
  await p.locator('.mlead .card-live[data-drawn]').waitFor({ timeout: 10000 }).catch(() => fail('their own private page does not play in place'));
  if (await p.locator('.mshelves [aria-label="Newest"]').count()) fail('the lead stands on a shelf too');
  await p.waitForTimeout(2600);
  if ((await covers(a)).some((c) => c.seen)) fail('playing in Mine counted as looking at it');
  // Shown and not opened, it gives way at the next visit; that one shown too, it comes round again.
  const again = async () => { await p.locator('.tabs').getByRole('button', { name: 'Lounge' }).click(); await p.waitForTimeout(700); await toMine(p); await p.waitForTimeout(700); return leads(p); };
  if (await again() !== 'Older') fail('it did not give its place to the next');
  // The keyboard and the finger get to the shelves; the scroll rests there.
  await p.evaluate(() => { const e = document.querySelector('.mscroll'); e.scrollTo(0, e.scrollHeight); }); await p.waitForTimeout(700);
  if (!(await p.evaluate(() => document.querySelector('.mlead').hasAttribute('data-away') && document.querySelector('.mshelves').getBoundingClientRect().bottom <= innerHeight + 1))) fail('the shelves do not stand whole');
  await p.evaluate(() => document.querySelector('.mscroll').scrollTo(0, 0)); await p.waitForTimeout(700);
  const frame = await p.locator('.mlead .card-live').elementHandle();
  await p.locator('.mlead-hit').click(); await p.locator('.app[data-focus]').waitFor({ timeout: 5000 }); await p.waitForTimeout(700);
  const box = await frame.evaluate((f) => ({ on: f.isConnected && f.hasAttribute('data-focus'), y: f.getBoundingClientRect().y, h: f.getBoundingClientRect().height }));
  if (!box.on || box.y !== 0 || box.h !== 844) fail(`Focus did not take the same frame whole: ${JSON.stringify(box)}`);
  for (let i = 0; i < 20 && !(await covers(a)).some((c) => c.seen); i++) await p.waitForTimeout(300);
  await p.evaluate(() => history.back()); await p.waitForTimeout(900);
  if (await leads(p) !== 'Older') fail('leaving Focus did not lead back to it');
  if (await again() !== 'Newest') fail('a page looked at leads again');
  // It came while the app stood open: the list in hand does not know it yet, and the visit still opens on it.
  await a.make('Just came');
  await p.locator('.tabs').getByRole('button', { name: 'Lounge' }).click(); await p.waitForTimeout(700); await toMine(p);
  await p.locator('.mlead-hit[aria-label="Just came"]').waitFor({ timeout: 4000 }).catch(() => fail('a page that came while the app was open does not lead'));
  console.log('lead ok: plays first, gives way, opens in the same frame, and leads no more once opened');
} finally {
  await browser.close();
  process.kill(-dev.pid);
}
