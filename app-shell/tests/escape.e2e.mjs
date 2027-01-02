// One Escape, or one system back, closes one thing, the topmost, in a real browser (docs/INTERACTION_SPEC.md §1.1).
//   node tests/escape.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
import { agents } from './two.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8796, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch(), opt = { viewport: { width: 390, height: 844 }, hasTouch: true };
const click = (q) => (p) => p.locator(q).first().evaluate((e) => e.click());
/** What may lie over a page in Focus: how it comes, and what it is. */
const OVER = {
  'what it is': [click('.rail [aria-label="More"]'), '.about'],
  'the comments': [click('.rail [aria-label^="Comment"]'), '.comments'],
  'the chapters': [click('.rail [aria-label="Chapters"]'), '.chapters'],
  'the sign-in at a work': [click('.rail [aria-label^="Like"]'), '.reach'],
  'the pause menu': [(p) => p.keyboard.press('Escape'), '.pause'],
  'the player': [(p) => p.evaluate(() => dispatchEvent(new CustomEvent('tiffin:out', { detail: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }))), 'body[data-player-open]'],
};
const HOW = { Escape: (p) => p.keyboard.press('Escape'), 'the system\'s back': (p) => p.evaluate(() => history.back()).catch(() => undefined) };
try {
  await up();
  const maker = await browser.newContext(opt), m = await maker.newPage(); await m.goto(BASE + '/');
  const j = (path, body) => m.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
  await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {});
  const make = async (title) => { const r = await j('/api/pages', { title, subject: 'Tides', color: '#23405a', html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#23405a;color:#fff"><main style="padding:40vh 24px">${title}</main></body></html>` }); if (!r.id) fail(JSON.stringify(r)); await j(`/api/pages/${r.id}/lounge`, { on: true }); return r.id; };
  const one = await make('Low tide'), two = await make('High tide'); passes(CWD, [one, two]);
  const secret = (await j('/api/pages', { title: 'Kept', subject: 'Kept', html: '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><main>Kept to oneself</main></body></html>' })).id;
  const guest = await browser.newContext(opt);
  await guest.route(/youtube|ytimg/, (r) => r.abort());
  const inFocus = (p) => p.evaluate(() => Boolean(document.querySelector('.app')?.hasAttribute('data-focus')));
  const bad = [];
  for (const [how, go] of Object.entries(HOW)) await Promise.all(Object.entries(OVER).map(async ([what, [open, is]]) => {
    // The comments are read by someone signed in: a guest who came by the link is asked for that first.
    const p = await (what === 'the comments' ? maker : guest).newPage(); await p.goto(`${BASE}/?p=${one}`);
    await p.locator('.app[data-focus] .rail').waitFor({ state: 'attached', timeout: 15000 }); await p.waitForTimeout(1200);
    await open(p); await p.locator(is).first().waitFor({ state: 'attached', timeout: 4000 }).catch(() => fail(`${what} did not open`)); await p.waitForTimeout(500);
    await go(p); await p.locator(is).first().waitFor({ state: 'detached', timeout: 4000 }).catch(() => undefined); await p.waitForTimeout(200);
    if (await p.locator(is).count()) bad.push(`${how} left ${what} up`);
    // Out of the pause menu the work's own screen is next, by either (owner 01-02).
    if (what === 'the pause menu') { if (!(await p.locator('.app[data-view]').count())) bad.push(`${how} on the pause menu did not lead to the work's own screen`); }
    else if (!(await inFocus(p))) bad.push(`${how} on ${what} left Focus under it`);
    else { await go(p); await p.waitForTimeout(700); if (how === 'Escape' ? !(await p.locator('.pause').count()) : await inFocus(p)) bad.push(`the next ${how}, after ${what}, did not ${how === 'Escape' ? 'open the menu' : 'leave Focus'}`); }
    await p.close();
  }));
  // The curtain over the home folds by either, and the app is still there.
  for (const [how, go] of Object.entries(HOW)) {
    const p = await guest.newPage(); await p.goto(BASE + '/'); await p.waitForTimeout(1500);
    await agents(p); await p.locator('.curtain[data-state="open"]').waitFor({ timeout: 4000 }).catch(() => fail('the curtain did not open')); await p.waitForTimeout(500);
    await go(p); await p.waitForTimeout(700);
    if (!(await p.locator('.curtain[data-state="closed"]').count())) bad.push(`${how} did not fold the curtain`);
    await p.close();
  }
  // A shut stage goes to the Lounge, as a tap on its ground does.
  { const p = await guest.newPage(); await p.goto(`${BASE}/?p=${secret}`); await p.locator('.shut').waitFor({ timeout: 8000 }); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(500); if (await p.locator('.shut').count()) bad.push('Escape did not leave a shut stage'); }
  if (bad.length) fail('\n  ' + bad.join('\n  '));
  console.log('escape ok: one step closes one thing, the topmost');
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone already */ }
}
