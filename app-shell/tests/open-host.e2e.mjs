// A work an AI puts up with no account, and its person makes theirs (src/carried/open.ts, web/src/tokeep.ts), on the real worker and in a
// real browser: node tests/open-host.e2e.mjs. SHOTS=<dir> keeps screenshots. One line an expectation; the last line counts them.
import { world, HOUSE, night, until } from './carried.world.mjs';
const w = await world(Number(process.env.PORT ?? 8874), { open: true }); let ok = 0, bad = 0;
const is = (n, a, b) => { const y = typeof b === 'function' ? b(a) : JSON.stringify(a) === JSON.stringify(b); y ? ok++ : bad++; console.log((y ? 'ok   ' : 'FAIL ') + n + (y ? '' : '  got ' + JSON.stringify(a)?.slice(0, 500))); };
const row = (id) => w.row('SELECT made_by, link_gen FROM pages WHERE id = ?', id), post = (app, path, body) => app.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).json().catch(() => null), [path, body]);
const signIn = async (app) => { await post(app, '/auth/test', {}); await post(app, '/api/age', { year: 1990 }); await post(app, '/api/join', {}); };
const plays = (app, id) => until(() => app.frames().some((f) => f.url().includes('/play/' + id)) && Promise.all(app.frames().filter((f) => f.url().includes('/play/' + id)).map((f) => f.evaluate(() => Boolean(document.getElementById('house'))).catch(() => false))).then((x) => x.includes(true)), id + ' on the stage').then(() => true, () => false);
try {
  const up = async (html, h = { 'content-type': 'text/html' }) => (await w.ai(w.OPEN + '/', 'POST', html, h)).j;
  const how = await w.ai(w.OPEN + '/'); is('the host says how, in words', [how.s, how.t.includes(`'${w.OPEN}/'`)], [200, true]);
  is('no sign-in is told of on it, nor anything of the app', await Promise.all(['/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server', '/oauth/pair', '/api/me', '/manifest.webmanifest'].map(async (p) => (await w.ai(w.OPEN + p)).s)), [404, 404, 404, 404, 404]);
  is('and the app\'s own origin is as it was', [(await w.ai('/api/me')).s, (await w.ai('/manifest.webmanifest')).s, (await w.ai('/mcp', 'POST', '{}')).s, (await w.ai('/mcp/ask', 'POST', '{"id":1,"method":"tools/list"}')).t.includes('publish_page')], [200, 200, 401, false]);
  const a = await up(HOUSE); is('one request, and it is up', [a.ok, a.keep.startsWith(w.BASE + '/?p=' + a.page), a.again.startsWith(w.OPEN + '/c/')], [true, true, true]);
  const ctx = await w.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' }), app = await ctx.newPage(), errors = []; app.on('pageerror', (e) => errors.push(e.message)); await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
  const shot = async (n) => { if (process.env.SHOTS) { await app.waitForTimeout(900); await app.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } };
  await app.goto(a.keep); is('its address plays it, signed out', await plays(app, a.page), true); await shot('open-draft');
  is('and holds the key no longer', new URL(app.url()).search, (s) => s === '?p=' + a.page);
  is('no frame was asked for by it', app.frames().map((f) => f.url()).filter((u) => u.includes('keep.')), []);
  await app.reload(); is('loaded anew it still plays', await plays(app, a.page), true);
  const v2 = await w.ai(a.again, 'POST', night(HOUSE, 'v2')); is('its next version goes to the address in again', [v2.s, v2.j?.ok], [200, true]);
  await app.reload(); is('and shows at the same one', await until(async () => { for (const f of app.frames().filter((x) => x.url().includes('/play/' + a.page))) if (await f.evaluate(() => document.title.includes('by night')).catch(() => false)) return true; return false; }, 'the next version').catch(() => false), true);
  // Save, signed out: the sign-in, and back from it the work is theirs.
  /** The way to its Save or Share: behind the work's own ⋯. */
  const press = async (name) => { await app.locator('.focus-more').click({ timeout: 8000 }); await app.waitForTimeout(700); await shot('open-more-' + name); await app.getByRole('button', { name, exact: true }).locator('visible=true').first().click({ timeout: 6000 }); };
  await press('Save'); await app.waitForTimeout(2200); await shot('open-signin');
  is('the sign-in is a sheet, and the work plays on over it', [await app.locator('.keep-sheet').count(), await plays(app, a.page), (await app.locator('.keep-sheet').boundingBox()).y > 422], [1, true, true]);
  is('Save asks for a sign-in first, and keeps nothing yet', row(a.page).made_by.slice(0, 2), 'v_');
  await signIn(app); await app.goto(`${w.BASE}/?p=${a.page}&mine=1`); is('back from it the work is theirs, with a link', await until(() => row(a.page).link_gen === 1, 'kept').catch(() => false), true); is('and plays', await plays(app, a.page), true); await shot('open-kept');
  is('it is in Mine', await app.evaluate(async () => JSON.stringify(await (await fetch('/api/feed?tab=mine')).json())), (x) => x.includes(a.page));
  // An address somebody made, opened by somebody signed in: nothing is kept without a press.
  const b = await up(night(HOUSE, 'b')); await app.goto(b.keep + '&mine=1'); is('an address with mine=1 in it plays', await plays(app, b.page), true); await app.waitForTimeout(2500); is('and keeps nothing', row(b.page).made_by.slice(0, 2), 'v_');
  // Signed in already: Save keeps it at once; Share does it first.
  await press('Share'); is('Share on one that is nobody\'s makes it theirs first', await until(() => row(b.page).link_gen === 1, 'kept by Share').catch(() => false), true); await shot('open-shared');
  // Somebody else with the same address.
  const other = await (await w.browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await other.goto(w.BASE + '/'); await signIn(other); await other.goto(b.keep); await other.waitForTimeout(1500);
  is('the address opens nothing for the next one', [(await post(other, '/api/carried/keep', { page: b.page, k: new URL(b.keep).searchParams.get('k') })).error, other.frames().some((f) => f.url().includes('/play/' + b.page))], ['KEPT', false]);
  is('the app threw nothing', errors, []);
} catch (e) { bad++; console.log('STOP', e.stack); } finally { console.log(`${ok} ok, ${bad} not`); await w.done(); process.exit(bad ? 1 : 0); }
