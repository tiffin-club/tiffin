// Someone signed in stays in, on a phone, whatever becomes of the question who is here (web/src/whohere.ts): cut, answered 503, or answered with
// something else, it is never taken for nobody. They are signed out only where tiffin says so, or by their own hand.
//   vite build && node tests/stays-in.e2e.mjs        (ENGINE=webkit for the iPhone's engine; SHOTS=<dir> to keep screenshots;
//   AT=https://staging.tiffin.club for the app as it stands there, with what it asks still answered here: nobody's account is touched)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { [process.env.ENGINE ?? 'chromium']: engine } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, AT = process.env.AT, BASE = AT ?? 'https://stays.test', ONLY = process.env.ONLY?.split(',');
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const failed = [], check = (ok, what) => { console.log(ok ? 'ok' : 'NOT', what); if (!ok) failed.push(what); };
const ANA = { person: { name: 'Ana', googleName: 'Ana', email: 'ana@tiffin.test', picture: '', topics: ['x'], turn: null }, joining: null, age: 'ok', google: true, test: false }, NOBODY = { person: null, joining: null, age: null, google: true, test: false };
const OWN = { id: 'pg_0123456789ab', title: 'Of Ana', color: '#226644' };
const HOW = {
  cut: (r) => r.abort('connectionreset'),
  503: (r) => r.fulfill({ status: 503, json: { error: 'BUSY' } }),
  other: (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Sign in to this network</title>' }),
  in: (r) => r.fulfill({ json: ANA }), out: (r) => r.fulfill({ json: NOBODY }),
};
const browser = await engine.launch();
/** The built app over a stand-in tiffin; `now.me` is how it answers who is here. */
async function opened(now) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', colorScheme: 'dark' });
  now.asked = 0; now.left = 0;
  // Opened before on this phone, so the opening is not what stands there.
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* another origin's */ } });
  await ctx.route(BASE + '/**', async (r) => {
    const u = new URL(r.request().url()), p = u.pathname, i = !now.signedOut;
    if (p === '/api/me') { now.asked++; return HOW[now.me](r); }
    if (p === '/auth/logout') { now.left++; now.signedOut = true; return r.fulfill({ json: { ok: true } }); }
    // What is theirs does not come either, while the net is out.
    if (!['in', 'out'].includes(now.me) && !now.signedOut && (p === '/api/mine/tiffins' || u.searchParams.get('tab') === 'mine')) return HOW[now.me](r);
    if (p === '/api/feed') return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? (i ? [{ ...OWN, tiffin: 'Ana', own: true, likes: 0 }] : []) : [{ id: 'pg_feed00000000', title: 'Another work', tiffin: 'Other', color: '#842', likes: 0 }] } });
    if (p === '/api/mine/tiffins') return i ? r.fulfill({ json: { tiffins: [{ ...OWN, tr: 'tr_1', at: 1, subject: 'Of Ana', own: true, count: 1, latest: 1.7e12, faces: [OWN], line: [OWN], seen: 1, fresh: false, began: 1.7e12 }] } }) : r.fulfill({ status: 401, json: { error: 'SIGN_IN' } });
    if (p === '/api/marks') return i ? r.fulfill({ json: { like: [], favorite: [], report: [] } }) : r.fulfill({ status: 401, json: { error: 'SIGN_IN' } });
    if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (AT && !p.startsWith('/auth/') && !p.startsWith('/play/')) return r.continue();
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;height:100vh;background:#357">' });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const app = await ctx.newPage(); await app.goto(BASE + '/');
  await app.locator('.header .tabs').waitFor(); await app.locator('.face[data-face="lounge"] .card').first().waitFor({ timeout: 15000 });
  const face = app.locator('.header .face-me');
  return {
    ctx, app, now, shot: (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${n}.png` }),
    /** Known to be Ana, by the face in the header, within so long. */
    known: (ms = 8000) => face.waitFor({ timeout: ms }).then(() => true, () => false), isIn: () => face.isVisible(),
    /** Whether anything asks them to sign in. */
    asksIn: () => app.evaluate(() => [...document.querySelectorAll('a[href^="/auth/google/start"], .first')].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > 0 && b.left < innerWidth && b.bottom > 0 && b.top < innerHeight; })),
    /** The phone put away and taken out again. */
    wake: async () => { for (const s of ['hidden', 'visible']) { await app.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }, s); await app.waitForTimeout(100); } },
    /** So much time goes by, to the app's clock. */
    later: (ms) => app.evaluate((n) => { const was = Date.now; Date.now = () => was() + n; }, ms),
  };
}
const run = async (name, f) => { if (ONLY && !ONLY.includes(name)) return; try { await f(); } catch (e) { check(false, `${name}: ${String(e).split('\n')[0]}`); } };
try {
  await Promise.all([
    ...['cut', '503', 'other'].map((how) => run(`opens-${how}`, async () => {
      const v = await opened({ me: how }), what = `opened while who is here is ${how === 'cut' ? 'cut' : how === '503' ? 'answered 503' : 'answered by something else'}`;
      await v.app.getByRole('button', { name: 'Mine' }).click(); await v.app.waitForTimeout(1500); await v.shot(`opens-${how}-1`);
      check(!await v.asksIn(), `${what}: Mine does not ask them to sign in`);
      v.now.me = 'in'; check(await v.known(12000), `${what}: they are in as soon as it answers, with nothing pressed`);
      check(await v.app.locator('.face[data-face="profile"]').locator('[data-page="pg_0123456789ab"], [aria-label*="Of Ana"], [data-tr="tr_1"]').first().waitFor({ timeout: 6000 }).then(() => true, () => false), `${what}: and their works are in Mine`); await v.shot(`opens-${how}-2`); await v.ctx.close();
    })),
    run('wakes', async () => {
      const v = await opened({ me: 'in' }); check(await v.known(), 'opened: in');
      v.now.me = 'cut'; const n = v.now.asked; await v.later(3_600_000); await v.wake(); await v.app.waitForTimeout(1200); await v.shot('wakes-cut');
      check(v.now.asked > n && await v.isIn(), 'taken out again with no net: asked, and still in');
      v.now.me = 'in'; await v.later(3_600_000); const m = v.now.asked; await v.wake(); await v.app.waitForTimeout(600); check(v.now.asked === m + 1 && await v.isIn(), 'taken out again: asked once, and in');
      await v.wake(); await v.app.waitForTimeout(600); check(v.now.asked === m + 1, 'taken out again at once: not asked again');
      v.now.me = 'out'; v.now.signedOut = true; await v.later(3_600_000); await v.wake(); await v.app.locator('.header .face-me').waitFor({ state: 'detached', timeout: 6000 }).catch(() => undefined); await v.shot('wakes-out');
      check(!await v.isIn(), 'taken out again, and tiffin says nobody is signed in: out'); await v.ctx.close();
    }),
    run('in-meanwhile', async () => {
      const v = await opened({ me: 'out', signedOut: true }); await v.app.waitForTimeout(800); check(!await v.isIn(), 'opened: out');
      v.now.me = 'in'; v.now.signedOut = false; await v.later(3_600_000); await v.wake(); check(await v.known(), 'signed in meanwhile in another window: in, once this one is seen again'); await v.ctx.close();
    }),
    run('leaves', async () => {
      const v = await opened({ me: 'in' }); await v.known(); await v.app.getByRole('button', { name: 'You' }).click();
      v.now.me = 'cut'; await v.app.getByRole('button', { name: /Log out/ }).click(); await v.app.waitForTimeout(1500); await v.shot('leaves');
      check(v.now.left === 1 && !await v.isIn(), 'signed out by their own hand: out at once, though who is here is not answered'); await v.ctx.close();
    }),
  ]);
} finally { await browser.close(); }
if (failed.length) { console.error(`stays-in: ${failed.length} not so`); process.exit(1); }
console.log('stays-in: ok');
