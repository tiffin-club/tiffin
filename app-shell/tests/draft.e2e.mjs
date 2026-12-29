// What someone a link brought writes to have a work changed, and the picture given with it, are there until they are sent
// (web/src/draft.ts, web/src/given.ts): the line closed, the tab loaded
// anew or closed, the sign-in left; and signed in, it goes once and is no longer in the line. A real browser over the real worker.
//   vite build && node tests/draft.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { passes } from './passes.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8993, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, WORDS = 'Make the sea warmer', TESTS = randomBytes(24).toString('hex');
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', 'GOOGLE_CLIENT_ID:e2e', '--var', 'GOOGLE_CLIENT_SECRET:e2e', '--var', `TEST_KEY:${TESTS}`, '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const FIELD = 'textarea[aria-label^="Say what to change"]', bad = [], browser = await chromium.launch(), phone = { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' };
const click = async (p, q) => { await p.locator(q).first().waitFor({ state: 'attached', timeout: 8000 }); await p.locator(q).first().evaluate((e) => e.click()); };
const post = (p, path, body) => p.evaluate(async ([path, body, key]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1', 'x-test-key': key }, body: JSON.stringify(body) })).json(), [path, body, TESTS]);
const line = async (p) => { if (!await p.locator(FIELD).count()) await click(p, '.focus-say'); await p.locator(FIELD).waitFor({ timeout: 8000 }); return p.locator(FIELD); };
/** A picture given with the words, as a finger gives it. */
const PICTURE = { name: 'shore.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') };
const give = async (p) => { await line(p); const [c] = await Promise.all([p.waitForEvent('filechooser'), click(p, '[aria-label="Add pictures or files"]')]); await c.setFiles(PICTURE); await p.locator('.tk-file').waitFor({ timeout: 4000 }); };
const shot = async (p, n) => { if (process.env.SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: `${process.env.SHOTS}/draft-${n}.png` }); } };
try {
  await up();
  const m = await (await browser.newContext(phone)).newPage(); await m.goto(BASE + '/');
  await post(m, '/auth/test', {}); await post(m, '/api/age', { year: 1990 }); await post(m, '/api/join', {});
  const { id } = await post(m, '/api/pages', { title: 'Low tide', subject: 'Low tide', color: '#23405a', html: '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#23405a;color:#fff"><h1>Low tide</h1><p>A page to say something about.</p></body></html>' });
  passes(CWD, [id]); execSync(`npx wrangler d1 execute DB --local --command "UPDATE pages SET remix_ok = 1 WHERE id = '${id}'"`, { cwd: CWD, stdio: 'ignore' });
  const open = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', (e) => bad.push('broke: ' + e.message)); await p.goto(`${BASE}/?p=${id}`); await p.locator('.app[data-focus]').waitFor({ timeout: 20000 }); await p.waitForTimeout(800); return p; };
  const write = async (p) => { await (await line(p)).fill(WORDS); await give(p); await p.waitForTimeout(150); };
  const toSignIn = async (p) => { await write(p); await click(p, '.tk-send'); await p.locator('.reach h1').waitFor({ timeout: 8000 }); };
  /** Each way they may go, and the page they are at then. */
  const WAYS = {
    'the line closed': async (p) => { await write(p); await p.keyboard.press('Escape'); await p.locator('.tk').waitFor({ state: 'detached' }); return p; },
    'loaded anew': async (p) => { await write(p); await p.reload(); await p.locator('.app[data-focus]').waitFor(); await p.waitForTimeout(800); return p; },
    'the tab closed': async (p) => { await write(p); const ctx = p.context(); await p.close(); return open(ctx); },
    'the sign-in left': async (p) => { await toSignIn(p); await p.waitForTimeout(700); await p.locator('.reach-back').click(); await p.locator('.reach').waitFor({ state: 'detached' }); return p; },
    // As from Google's own Cancel: its page is not opened, only where it would send them back.
    'Cancel at Google': async (p) => { await toSignIn(p); const at = await p.locator('.reach a[href*="/auth/google/start"]').getAttribute('href'), r = await p.context().request.get(BASE + at, { maxRedirects: 0 }), state = new URL(r.headers().location).searchParams.get('state');
      await p.goto(`${BASE}/auth/google/callback?error=access_denied&state=${state}`); await p.waitForTimeout(2000); if (!await p.locator('.app[data-focus]').count()) throw new Error('back at the front, not at the work'); return p; },
    'the tab closed at the sign-in': async (p) => { await toSignIn(p); const ctx = p.context(); await p.close(); return open(ctx); },
  };
  await Promise.all([...Object.entries(WAYS).map(async ([how, go], n) => { try {
    const ctx = await browser.newContext(phone), p = await go(await open(ctx)), has = await (await line(p)).inputValue();
    if (has !== WORDS) bad.push(`${how}: the line has ${JSON.stringify(has)}`); await shot(p, n);
    if (await p.locator('.tk-file').count() !== 1) await p.locator('.tk-file').waitFor({ timeout: 2000 }).catch(() => bad.push(`${how}: the picture is not there`));
    // Taken out by them, it is gone for good.
    await (await line(p)).fill(''); await click(p, `[aria-label="Take out ${PICTURE.name}"]`); await p.waitForTimeout(300); await p.reload(); await p.locator('.app[data-focus]').waitFor(); await p.waitForTimeout(800); const after = await (await line(p)).inputValue(); await p.waitForTimeout(400); if (after || await p.locator('.tk-file').count()) bad.push(`${how}: taken out, it is back as ${JSON.stringify(after)}`);
    await ctx.close();
  } catch (e) { bad.push(`${how}: ${e.message.split('\n')[0]}`); } }), (async () => { try {
    const ctx = await browser.newContext(phone), p = await open(ctx), asks = () => p.evaluate(async (id) => (await (await fetch(`/api/pages/${id}/asks`)).json()).mine.map((a) => `${a.words} + ${(a.files ?? []).map((f) => f.name)}`), id);
    await toSignIn(p); const to = new URL(await p.locator('.reach a[href*="/auth/google/start"]').getAttribute('href'), BASE).searchParams.get('then') ?? '/'; await post(p, '/auth/test?then=' + encodeURIComponent(to), {}); await post(p, '/api/age', { year: 1990 });
    if ((await post(p, '/api/join', {})).then !== `/?p=${id}`) bad.push('signed in: not sent back to the work'); await p.goto(BASE + to); await p.locator('.signin.room[aria-label="Bring your agent"]').waitFor({ timeout: 15000 }); await p.waitForTimeout(800);
    if ((await asks()).join('|') !== `${WORDS} + ${PICTURE.name}`) bad.push('signed in: asked ' + JSON.stringify(await asks())); await shot(p, 'in');
    await p.reload(); await p.waitForTimeout(3000); if ((await asks()).length !== 1) bad.push('signed in, loaded anew: asked again');
    if (await p.evaluate((id) => (localStorage.getItem('tiffin.drafts') ?? '').includes(id), id)) bad.push('sent, and still a draft');
    await p.keyboard.press('Escape'); await p.goto(`${BASE}/?p=${id}`); await p.locator('.app[data-focus]').waitFor({ timeout: 20000 }); await p.waitForTimeout(800); const left = await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('tiffin', 1); r.onsuccess = () => { const k = r.result.transaction('given').objectStore('given').getAllKeys(); k.onsuccess = () => ok(k.result.length); }; })); if (left) bad.push('sent, and its picture is still kept on the device');
    await ctx.close();
  } catch (e) { bad.push(`signed in: ${e.message.split('\n')[0]}`); } })()]);
  if (bad.length) throw new Error('\n  ' + bad.join('\n  '));
  console.log('draft ok: there after each way they may go, and sent once');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone already */ } }
