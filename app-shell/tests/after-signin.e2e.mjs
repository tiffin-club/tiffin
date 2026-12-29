// What follows the sign-in stands where it stood (web/src/opening/Room.tsx), in a real browser over the real worker: asking to be let
// in, the birth date and the agreement, and a first agent by the line to paste. Who is here is told by a stand-in for /api/me.
//   node tests/after-signin.e2e.mjs        (SHOTS=<dir> to keep screenshots, ONLY=<phone, small, turned, tablet or desktop> for one size)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8987, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const flat = await chromium.launch({ args: ['--disable-3d-apis'] });
const PHONE = ['phone', 390, 844], SMALL = ['small', 320, 568], TURNED = ['turned', 844, 390], DESK = ['desktop', 1440, 900], TABLET = ['tablet', 820, 1180];

async function at([name, width, height], look = 'dark', { calm = false, ring = true } = {}) {
  const tag = `${name}-${look}${calm ? '-calm' : ''}${ring ? '' : '-flat'}`, ctx = await (ring ? browser : flat).newContext({ viewport: { width, height }, hasTouch: width < 900, reducedMotion: calm ? 'reduce' : 'no-preference' });
  await ctx.addInitScript((look) => { try { localStorage.setItem('tiffin.greeted', '1'); localStorage.setItem('tiffin.look', look); } catch { /* a sandboxed page has none */ }
    // The ring is held still for a picture: drawn without a graphics card it leaves the browser no time to take one.
    const next = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => next(function wait(t) { if (window.held) next(wait); else f(t); }); }, look);
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  const broke = []; p.on('pageerror', (e) => broke.push(e.message));
  let me = {}; await p.route('**/api/me', async (r) => { const got = await r.fetch(); await r.fulfill({ response: got, json: { ...(await got.json()), ...me } }); });
  const asks = []; await p.route('**/api/invite', async (r) => { asks.push(r.request().method()); me = { ...me, asking: { ...me.asking, state: 'asked' } }; await r.fulfill({ json: { asking: me.asking } }); });
  const shot = async (n) => { if (!process.env.SHOTS) return; await p.evaluate(() => { window.held = true; }); await p.screenshot({ path: `${process.env.SHOTS}/after-${tag}-${n}.png`, timeout: 60000 }); await p.evaluate(() => { window.held = false; }); };
  const room = p.locator('.signin.room'), go = room.locator('.signin-go');
  /** Drawn, and nothing of the words runs out of the screen or under the way out. */
  const whole = async (when) => {
    await room.waitFor(); if (ring) await p.locator('.signin.room[data-ring]').waitFor();
    await p.waitForTimeout(ring && !calm ? 1800 : 400);
    const bad = await p.evaluate((ring) => {
      const out = [], room = document.querySelector('.signin.room'), end = room.querySelector('.signin-end').getBoundingClientRect(), name = room.querySelector('.signin-name').getBoundingClientRect();
      if (room.scrollWidth > innerWidth) out.push('it scrolls sideways');
      if (ring && name.width > 90 || name.left < 0 || name.top < 0) out.push('the name is not at its place');
      const parts = [...room.querySelectorAll('h1, .signin-copy > :not(h1), .signin-copy button, .signin-copy a')].map((e) => [e.className || e.tagName, e.getBoundingClientRect()]).filter(([, r]) => r.height);
      for (const [n, r] of parts) { if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) out.push(`${n} runs out`); if (r.top < end.bottom && r.right > end.left) out.push(`${n} lies under the way out`); }
      return out; }, ring);
    if (bad.length) fail(`${tag}, ${when}: ${bad.join(', ')}`);
    await shot(when);
  };

  // Not let in yet: asked once, made of lines while it waits, and the way in the moment they are let in.
  me = { person: null, joining: null, google: true, asking: { email: 'new.person@example.com', state: null } };
  await p.goto(BASE + '/?auth=ask'); await whole('ask');
  if (new URL(p.url()).search) fail(`${tag}: the address is not left clean`);
  if (await go.textContent() !== 'Ask to join') fail(`${tag}: the first screen after Google does not ask`);
  await go.click(); await room.getByRole('status').filter({ hasText: 'Asked' }).waitFor(); await whole('asked');
  if (asks.length !== 1) fail(`${tag}: asked ${asks.length} times`);
  me = { ...me, asking: { ...me.asking, state: 'approved' } };
  await room.getByRole('link', { name: 'Continue with Google' }).waitFor(); await whole('let-in');
  me = { ...me, asking: { ...me.asking, state: 'rejected' } };
  await p.goto(BASE + '/?auth=ask'); await room.getByRole('status').filter({ hasText: 'Not approved' }).waitFor(); await whole('not');
  await p.keyboard.press('Escape'); await room.waitFor({ state: 'detached' });

  // Joining: the birth date, then the agreement, with what it says of the curator.
  me = { person: null, asking: undefined, google: true, joining: { name: 'New', email: 'new.person@example.com' }, age: null };
  await p.goto(BASE + '/?join=1'); await whole('born');
  await room.getByRole('button', { name: 'Skip' }).click(); await room.getByRole('button', { name: 'Agree', exact: true }).waitFor(); await whole('agree');
  if (!/\bAI\b/.test(await room.innerText())) fail(`${tag}: the curator is not said to be an AI`);

  // A first agent: the line, and on by itself once one is in.
  const signed = await ctx.request.post(BASE + '/auth/test', { headers: { 'x-tiffin': '1' }, data: {} }); if (!signed.ok()) fail(`${tag}: not signed in`);
  for (const [path, data] of [['/api/age', { year: 1990 }], ['/api/join', {}]]) await ctx.request.post(BASE + path, { headers: { 'x-tiffin': '1' }, data });
  me = { needsAgent: true }; await p.goto(BASE + '/'); await whole('agent');
  if (await room.locator('.mcp-url').count()) fail(`${tag}: an address stands beside the line`);
  await room.locator('.pair').click(); const line = p.locator('.cl-paste'); await line.waitFor(); await p.waitForTimeout(800); await shot('line');
  // It hangs over this page: what a finger finds at its code and at its button is the line's own (on a low screen the cloth ends before them).
  const under = await p.evaluate(() => (innerHeight > 640 ? ['.cl-back', '.cl-code', '.cl-copy'] : ['.cl-back']).filter((q) => { const r = document.querySelector(q).getBoundingClientRect(); return !document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(q); })); if (under.length) fail(`${tag}: the line is not on top, at ${under.join(', ')}`);
  const code = /[2-9A-Z]{4}(?:-[2-9A-Z]{4}){2}/.exec(await line.innerText())?.[0]; if (!code) fail(`${tag}: no code in the line`);
  const r = await fetch(BASE + '/oauth/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, client_name: 'Pickle' }) }); if (!r.ok) fail(`${tag}: the code was refused`);
  me = {}; await room.waitFor({ state: 'detached', timeout: 60000 }).catch(async () => fail(`${tag}: an agent is in and the app does not open; here is ${JSON.stringify(await p.evaluate(async () => (await fetch('/api/me')).json()))}, paired ${JSON.stringify(await p.evaluate(async () => (await fetch('/api/connectors/pair', { headers: { 'x-tiffin': '1' } })).text()))}`)); await p.waitForTimeout(600); await shot('in');
  if (await p.evaluate(() => document.body.hasAttribute('data-signin'))) fail(`${tag}: the app is left in the sign-in's colours`);
  if (broke.length) fail(`${tag}: ${broke.join(' | ')}`);
  await ctx.close();
}
try {
  await up();
  for (const run of [[PHONE, 'light', { ring: false }], [PHONE], [PHONE, 'light'], [DESK], [DESK, 'light'], [SMALL], [TURNED], [TABLET, 'light'], [PHONE, 'dark', { calm: true }]].filter(([[n]]) => !process.env.ONLY || n === process.env.ONLY)) await at(...run);
  console.log('after sign-in ok: asked once, let in by itself, joined, and on with the first agent');
} finally { await browser.close(); await flat.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
