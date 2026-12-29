// Someone who came by a link watches with no account; what they reach for next stands behind one sign-in over the work
// (web/src/opening/Reach.tsx), which gives the same work back when it is left, and comes back to it with that done. A real
// browser over the real worker, and an account new to it, as most who come by a link are.
//   vite build && node tests/reach.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8991, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const bad = [], browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const click = (q) => async (p) => { await p.locator(q).first().waitFor({ state: 'attached', timeout: 6000 }); await p.locator(q).first().evaluate((e) => e.click()); };
const inMenu = (row) => async (p) => { await click('.rail [aria-label="More"]')(p); await click('.about h1 button')(p); await click(`.more-menu .row:has-text("${row}")`)(p); };
/** What is pressed, the line that answers it, and what is there once they are back and signed in. */
const ACTS = {
  like: [click('.rail [aria-label^="Like"]'), 'Keep what you love', '.rail [aria-label^="Like"][aria-pressed="true"]'],
  save: [click('.rail [aria-label="Save"]'), 'Keep it close', null],
  favorite: [async (p) => { await click('.rail [aria-label="More"]')(p); await click('.about [aria-label="Save"]')(p); }, 'Keep it close', null],
  details: [async (p) => { await click('.rail [aria-label="More"]')(p); await click('.about h1 button')(p); }, 'See how it was made', '.more-menu .about'],
  comments: [click('.rail [aria-label^="Comment"]'), 'Say what you think', '.comments'],
  // Signed out, an AI pressed in the line over the work: signed in, its way to connect stands there at once.
  connect: [async (p) => { await click('.focus-say.door')(p); await p.locator('textarea[aria-label^="Say what to change"]').fill('Make the sea warmer'); await click('[aria-label^="Connect Claude"].tk-off')(p); }, 'Bring your agent', '.signin.room[aria-label="Bring your agent"]'],
  follow: [async (p) => { await click('.place-maker')(p); await click('.maker-follow')(p); }, 'Follow what comes next', '.maker-follow[aria-pressed="true"]'],
};
const LEAVE = { Back: (p) => p.locator('.reach-back').click(), Escape: (p) => p.keyboard.press('Escape'), 'the system\'s back': (p) => p.evaluate(() => history.back()), 'a press on the card': async (p) => { const b = await p.locator('.reach-card').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 3); } };
/** What fails in one of them is told with the rest. */
const told = (what, run) => run().catch((e) => bad.push(`${what}: ${String(e.message).split('\n')[0]}`));
const post = (p, path, body) => p.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
const opened = async (ctx, link) => { const p = await ctx.newPage(); p.broke = []; p.on('pageerror', (e) => p.broke.push(e.message)); await p.goto(link); await p.locator('.app[data-focus] .rail').waitFor({ state: 'attached', timeout: 20000 }); await p.waitForTimeout(1000); return p; };
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' };
try {
  await up();
  const m = await (await browser.newContext(phone)).newPage(); await m.goto(BASE + '/');
  await post(m, '/auth/test', {}); await post(m, '/api/age', { year: 1990 }); await post(m, '/api/join', {});
  const make = async (title, more = {}) => (await post(m, '/api/pages', { title, subject: title, color: '#23405a', html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#23405a;color:#fff"><main>${title}</main></body></html>`, ...more })).id;
  const open = await make('Low tide'), own = await make('Kept by its link'); passes(CWD, [open]);
  // Its maker lets others make their own of it, so there is something to say to it.
  execSync(`npx wrangler d1 execute DB --local --command "UPDATE pages SET remix_ok = 1 WHERE id = '${open}'"`, { cwd: CWD, stdio: 'ignore' });
  const key = await m.evaluate(async (id) => (await (await fetch('/api/feed?tab=mine')).json()).pages.find((p) => p.id === id)?.key, own);
  if (!key) throw new Error('the maker is given no link');
  const links = { open: `${BASE}/?p=${open}`, own: `${BASE}/?p=${own}&k=${encodeURIComponent(key)}` };

  // Left, each way, twice: the same work is there, never loaded again, and nothing is done for them later.
  await Promise.all(Object.entries(LEAVE).map(([how, leave]) => told(how, async () => {
    const ctx = await browser.newContext({ ...phone, reducedMotion: how === 'Back' ? 'no-preference' : 'reduce' }), p = await opened(ctx, links.own);
    await p.evaluate(() => { for (const f of document.querySelectorAll('.stage iframe')) f.dataset.same = '1'; });
    for (const n of [1, 2]) {
      await ACTS.details[0](p); await p.locator('.reach').waitFor({ timeout: 8000 }); await p.waitForTimeout(700);
      if (!await p.evaluate(() => sessionStorage.getItem('tiffin.reach'))) bad.push(`${how}, ${n}: what they came for is not kept`);
      if (await p.evaluate(() => getComputedStyle(document.querySelector('.stage')).contentVisibility) !== 'hidden') bad.push(`${how}, ${n}: the work under it is still drawn`);
      await leave(p); await p.locator('.reach').waitFor({ state: 'detached', timeout: 4000 }).catch(() => bad.push(`${how}, ${n}: it did not go`)); await p.waitForTimeout(400);
      const left = await p.evaluate(() => ({ focus: document.querySelector('.app').hasAttribute('data-focus'), same: Boolean(document.querySelector('.stage iframe[data-same]')), body: document.body.hasAttribute('data-signin') || document.body.hasAttribute('data-covered'), held: sessionStorage.getItem('tiffin.reach'), inert: document.querySelector('.app').inert }));
      if (!left.focus || !left.same || left.body || left.held || left.inert) bad.push(`${how}, ${n}: left as ${JSON.stringify(left)}`);
    }
    if (p.broke.length) bad.push(`${how}: ${p.broke.join(' | ')}`);
    await ctx.close();
  })));

  // Signed in by it, new to tiffin: back at the work, by its link, with what they pressed done.
  await Promise.all(Object.entries(ACTS).map(([act, [press, line, there]]) => told(act, async () => {
    const listed = ['save', 'comments', 'follow', 'connect'].includes(act), ctx = await browser.newContext(phone), p = await opened(ctx, listed ? links.open : links.own);
    await press(p); await p.locator('.reach h1').waitFor({ timeout: 8000 });
    if (await p.locator('.reach h1').innerText() !== line) bad.push(`${act}: it says ${await p.locator('.reach h1').innerText()}`);
    if (await p.locator('.more-menu, .comments, .maker').count()) bad.push(`${act}: something is left under it`);
    await Promise.all([p.waitForNavigation(), p.locator('.signin-go').click()]);
    if (!listed && new URL(p.url()).searchParams.get('k') !== key) bad.push(`${act}: the link's key is lost: ${p.url().replace(key, '…')}`);
    await post(p, '/api/age', { year: 1990 }); const { then } = await post(p, '/api/join', {});
    if (!then) { bad.push(`${act}: an account made on the way does not come back to the work`); return ctx.close(); }
    await p.goto(BASE + then); await p.locator('.app[data-focus]').waitFor({ timeout: 20000 });
    if (there) await p.locator(there).first().waitFor({ state: 'attached', timeout: 10000 }).catch(() => bad.push(`${act}: signed in, and it is not done`));
    else { await p.waitForTimeout(2500); const has = await p.evaluate(async (save) => (save ? (await (await fetch('/api/feed?tab=mine')).json()).pages : (await (await fetch('/api/marks')).json()).favorite).length, act === 'save'); if (!has) bad.push(`${act}: signed in, and it is not kept`); }
    if (act === 'connect') {
      if (process.env.SHOTS) { await p.waitForTimeout(1500); await p.screenshot({ path: `${process.env.SHOTS}/reach-connect-back.png` }); }
      await p.locator('.signin.room [aria-label="Back to the work"]').click(); await p.locator('.signin.room').waitFor({ state: 'detached' }); if (new URL(p.url()).searchParams.get('p') !== open) bad.push('connect: it is not over the work it was pressed at');
      await click('.focus-say.door')(p); const kept = await p.locator('textarea[aria-label^="Say what to change"]').inputValue({ timeout: 6000 }); if (kept !== 'Make the sea warmer') bad.push(`connect: what they were writing is ${JSON.stringify(kept)}`);
      // An AI comes in: the work again, the line open on the same words.
      await click('[aria-label^="Connect Claude"].tk-off')(p); await p.locator('.signin.room .pair').click(); const code = /[2-9A-Z]{4}(?:-[2-9A-Z]{4}){2}/.exec(await p.locator('.cl-paste').innerText())?.[0];
      if (!(await fetch(BASE + '/oauth/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, client_name: 'Pickle' }) })).ok) bad.push('connect: the code was refused');
      await p.locator('.signin.room').waitFor({ state: 'detached', timeout: 20000 }); const goes = await p.locator('textarea[aria-label^="Say what to change"]').inputValue({ timeout: 6000 }); if (goes !== 'Make the sea warmer') bad.push(`connect: connected, the line says ${JSON.stringify(goes)}`);
      if (process.env.SHOTS) { await p.waitForTimeout(900); await p.screenshot({ path: `${process.env.SHOTS}/reach-connect-on.png` }); }
    }
    // Once: the same work opened again later does nothing more.
    if (act === 'details') { await p.reload(); await p.locator('.app[data-focus]').waitFor({ timeout: 20000 }); await p.waitForTimeout(1500); if (await p.locator('.more-menu').count()) bad.push('details: it is told again each time'); }
    if (p.broke.length) bad.push(`${act}: ${p.broke.join(' | ')}`);
    await ctx.close();
  })));

  // On each screen the work's card, the line and the way in stand whole, clear of one another.
  await Promise.all([[320, 568], [390, 844], [466, 678], [669, 951], [844, 390], [951, 669], [1440, 900]].map(([width, height]) => told(`${width}x${height}`, async () => {
    const ctx = await browser.newContext({ ...phone, viewport: { width, height } }), p = await opened(ctx, links.open); await ACTS.like[0](p); await p.locator('.reach').waitFor(); await p.waitForTimeout(900);
    const wrong = await p.evaluate(() => {
      const r = (q) => document.querySelector(q).getBoundingClientRect(), all = { card: r('.reach-card'), line: r('.reach h1'), go: r('.reach .signin-go'), back: r('.reach-back') }, out = [], names = Object.keys(all);
      for (const n of names) { const a = all[n]; if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push(`${n} runs out`); for (const o of names) if (n < o) { const b = all[o]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${n} lies on ${o}`); } }
      if (Math.min(all.go.height, all.back.height, all.back.width) < 44) out.push('a target under 44 px'); if (all.card.width < 72) out.push('no card'); return out; });
    if (wrong.length) bad.push(`${width}x${height}: ${wrong.join(', ')}`);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/reach-${width}x${height}.png` });
    await ctx.close();
  })));
  if (bad.length) throw new Error('\n  ' + bad.join('\n  '));
  console.log('reach ok: left to the same work each way, and back to it signed in with the thing done');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone already */ } }
