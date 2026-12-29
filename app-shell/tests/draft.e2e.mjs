// What someone a link brought writes to have a work changed is there until it is sent (web/src/draft.ts): the line closed, the tab loaded
// anew or closed, the sign-in left; and signed in, it goes once and is no longer in the line. A real browser over the real worker.
//   vite build && node tests/draft.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8993, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, WORDS = 'Make the sea warmer';
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const FIELD = 'textarea[aria-label^="Say what to change"]', bad = [], browser = await chromium.launch(), phone = { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' };
const click = async (p, q) => { await p.locator(q).first().waitFor({ state: 'attached', timeout: 8000 }); await p.locator(q).first().evaluate((e) => e.click()); };
const post = (p, path, body) => p.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
const line = async (p) => { if (!await p.locator(FIELD).count()) await click(p, '.focus-say'); await p.locator(FIELD).waitFor({ timeout: 8000 }); return p.locator(FIELD); };
const shot = async (p, n) => { if (process.env.SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: `${process.env.SHOTS}/draft-${n}.png` }); } };
try {
  await up();
  const m = await (await browser.newContext(phone)).newPage(); await m.goto(BASE + '/');
  await post(m, '/auth/test', {}); await post(m, '/api/age', { year: 1990 }); await post(m, '/api/join', {});
  const { id } = await post(m, '/api/pages', { title: 'Low tide', subject: 'Low tide', color: '#23405a', html: '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#23405a;color:#fff"><h1>Low tide</h1><p>A page to say something about.</p></body></html>' });
  passes(CWD, [id]); execSync(`npx wrangler d1 execute DB --local --command "UPDATE pages SET remix_ok = 1 WHERE id = '${id}'"`, { cwd: CWD, stdio: 'ignore' });
  const open = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', (e) => bad.push('broke: ' + e.message)); await p.goto(`${BASE}/?p=${id}`); await p.locator('.app[data-focus]').waitFor({ timeout: 20000 }); await p.waitForTimeout(800); return p; };
  const toSignIn = async (p) => { await (await line(p)).fill(WORDS); await click(p, '.tk-send'); await p.locator('.reach h1').waitFor({ timeout: 8000 }); };
  /** Each way they may go, and the page they are at then. */
  const WAYS = {
    'the line closed': async (p) => { await (await line(p)).fill(WORDS); await p.keyboard.press('Escape'); await p.locator('.tk').waitFor({ state: 'detached' }); return p; },
    'loaded anew': async (p) => { await (await line(p)).fill(WORDS); await p.reload(); await p.locator('.app[data-focus]').waitFor(); await p.waitForTimeout(800); return p; },
    'the tab closed': async (p) => { await (await line(p)).fill(WORDS); const ctx = p.context(); await p.close(); return open(ctx); },
    'the sign-in left': async (p) => { await toSignIn(p); await p.waitForTimeout(700); await p.locator('.reach-back').click(); await p.locator('.reach').waitFor({ state: 'detached' }); return p; },
    'the tab closed at the sign-in': async (p) => { await toSignIn(p); const ctx = p.context(); await p.close(); return open(ctx); },
  };
  await Promise.all([...Object.entries(WAYS).map(async ([how, go], n) => { try {
    const ctx = await browser.newContext(phone), p = await go(await open(ctx)), has = await (await line(p)).inputValue();
    if (has !== WORDS) bad.push(`${how}: the line has ${JSON.stringify(has)}`); await shot(p, n);
    // Taken out by them, it is gone for good.
    await (await line(p)).fill(''); await p.reload(); await p.locator('.app[data-focus]').waitFor(); await p.waitForTimeout(800); const after = await (await line(p)).inputValue(); if (after) bad.push(`${how}: taken out, it is back as ${JSON.stringify(after)}`);
    await ctx.close();
  } catch (e) { bad.push(`${how}: ${e.message.split('\n')[0]}`); } }), (async () => { try {
    const ctx = await browser.newContext(phone), p = await open(ctx), asks = () => p.evaluate(async (id) => (await (await fetch(`/api/pages/${id}/asks`)).json()).mine.map((a) => a.words), id);
    await toSignIn(p); await post(p, '/auth/test', {}); await post(p, '/api/age', { year: 1990 }); await post(p, '/api/join', {});
    await p.goto(BASE + '/'); await p.locator('.signin.room[aria-label="Bring your agent"]').waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    if ((await asks()).join('|') !== WORDS) bad.push('signed in: asked ' + JSON.stringify(await asks())); await shot(p, 'in');
    await p.reload(); await p.waitForTimeout(3000); if ((await asks()).length !== 1) bad.push('signed in, loaded anew: asked again');
    if (await p.evaluate((id) => (localStorage.getItem('tiffin.drafts') ?? '').includes(id), id)) bad.push('sent, and still a draft');
    await ctx.close();
  } catch (e) { bad.push(`signed in: ${e.message.split('\n')[0]}`); } })()]);
  if (bad.length) throw new Error('\n  ' + bad.join('\n  '));
  console.log('draft ok: there after each way they may go, and sent once');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone already */ } }
