// Share takes a work to X: one press opens X's own composer in a new window with the work's name and the very link Copy link gives,
// where that link is open and where it opens only as it goes; and every way of the sheet stands whole on a phone. X is a stand-in: nothing is posted.
//   vite build && node tests/share-x.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://x-share.test', OPEN = 'pg_0123456789ab', SHUT = 'pg_feed00000000', KEY = 'k_1+/&=é';
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const NAME = 'Tides & 밀물 #1 100%', check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const work = (id, more) => ({ id, title: `${NAME} — a day by the sea`, tr: 'tr_1', tiffin: 'Tides', color: '#23405a', likes: 0, version: 1, mine: true, ...more });
const browser = await chromium.launch();
/** The built app over a stand-in tiffin, on the work its link names. `sheets`: the phone has a share sheet of its own. */
async function opened(size, { touch = false, sheets = touch, iphone = touch, shut = false } = {}) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch, serviceWorkers: 'block', colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...(iphone ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1' } : {}) });
  // On an iPhone the sheet has the way to its Home Screen too (web/src/homescreen.ts): the longest row there is.
  if (iphone) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => false }));
  await ctx.addInitScript((on) => { if (on) { Navigator.prototype.share = async () => {}; Navigator.prototype.canShare = () => true; } else delete Navigator.prototype.share; }, sheets);
  const page = shut ? work(SHUT) : work(OPEN, { lounge: true }), asked = [];
  await ctx.route('https://x.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>X</title>' }));
  await ctx.route(BASE + '/**', async (r) => {
    const u = new URL(r.request().url()), p = u.pathname;
    if (p === `/api/pages/${page.id}/link`) { asked.push(r.request().postDataJSON()); return r.fulfill({ json: { key: KEY } }); }
    if (p.endsWith('/view')) return r.fulfill({ json: { ok: true } });
    if (p === '/api/pages/' + page.id) return r.fulfill({ json: { own: page } });
    if (p === '/api/feed') return r.fulfill({ json: { pages: shut && u.searchParams.get('tab') !== 'mine' ? [] : [page] } });
    if (p === '/api/me') return r.fulfill({ json: { person: { name: 'Mina', googleName: 'Mina', email: 'mina@example.com', picture: '', topics: [] }, joining: null, age: 'ok', google: true, test: false } });
    if (p === '/api/mine/tiffins') return r.fulfill({ json: { tiffins: [{ ...page, at: 1, subject: 'Tides', own: true, count: 1, latest: 1.7e12, faces: [page], line: [page], seen: 1, fresh: false, began: 1.7e12 }] } });
    if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title><body style="margin:0;height:100vh;background:#23405a">' });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const on = await ctx.newPage(); on.setDefaultTimeout(9000); await on.goto(BASE + (touch ? `/?p=${page.id}` : '/')); await on.waitForTimeout(4000);
  if (touch) { if (!(await on.locator('.about').count())) await on.locator('.focus-more').click(); await on.locator('.about').getByRole('button', { name: 'Share' }).click(); }
  else { await on.locator('.work .card').first().click(); await on.locator('.beside-acts').getByRole('button', { name: 'Share' }).click(); }
  await on.locator('.share-ways').waitFor(); await on.waitForTimeout(700);
  return { ctx, on, asked, x: on.locator('.share-ways').getByRole('link', { name: 'X', exact: true }), shot: (n) => (process.env.SHOTS ? on.screenshot({ path: `${process.env.SHOTS}/share-${n}.png` }) : null) };
}
const wrong = [], hold = async (what, does) => { try { await does(); } catch (e) { wrong.push(`${what}: ${e.message.split('\n')[0]}`); console.log('NOT', what, e.message.split('\n')[0]); } };
try {
  for (const [what, size, how] of [['a phone', { width: 390, height: 844 }, { touch: true }], ['a phone, a link still closed', { width: 390, height: 844 }, { touch: true, shut: true }], ['a phone with no sheet of its own', { width: 390, height: 844 }, { touch: true, sheets: false, iphone: false }], ['a desk', { width: 1440, height: 900 }, {}]]) {
    const v = await opened(size, how); await v.shot(what.replace(/\W+/g, '-'));
    const said = await v.on.locator('.share-ways b').allInnerTexts(); console.log(what, JSON.stringify(said));
    await hold(what, async () => {
      check(said.includes('X'), `${what}: X is one of the ways`);
      if (how.shut) check(!v.asked.some((b) => b.open), `${what}: the sheet opens no link by itself`);
      const [to] = await Promise.all([v.ctx.waitForEvent('page', { timeout: 5000 }), v.x.click()]); await to.waitForLoadState();
      const at = new URL(to.url()), link = at.searchParams.get('url');
      check(at.origin + at.pathname === 'https://x.com/intent/tweet' && at.searchParams.get('text') === NAME, `${what}: one press opens X's composer in a window of its own, with the work's name`);
      if (how.shut) check(v.asked.some((b) => b.open), `${what}: the link opens as it goes`);
      await v.on.bringToFront(); check(await v.on.locator('.share').count() === 1, `${what}: the work and its sheet are where they were`); await v.shot(`${what.replace(/\W+/g, '-')}-went`);
      await v.on.waitForTimeout(1800); await v.on.getByRole('button', { name: 'Copy link' }).click(); const copied = await v.on.evaluate(() => navigator.clipboard.readText());
      check(link === copied && link.startsWith(`${BASE}/?p=`), `${what}: its link is Copy link's, letter for letter`);
      if (said.includes('More')) check(!said.includes('Messages') && said.length <= 6, `${what}: no more ways than before, Messages is in More`); else if (how.touch) check(said.includes('Messages'), `${what}: Messages stays where there is no More`);
    });
    await v.ctx.close();
  }
  const v = await opened({ width: 390, height: 844 }, { touch: true });
  for (const [w, h] of [[320, 568], [375, 667], [390, 844], [402, 874], [440, 956], [951, 669], [669, 951]]) {
    await v.on.setViewportSize({ width: w, height: h }); await v.on.waitForTimeout(300); await v.shot(`at-${w}`);
    const m = await v.on.evaluate(() => { const row = document.querySelector('.share-ways'), edge = document.querySelector('.share').getBoundingClientRect(); return { room: row.clientWidth, needs: row.scrollWidth, ways: [...row.children].map((b) => { const r = b.getBoundingClientRect(), s = b.querySelector('span').getBoundingClientRect(); return [b.innerText.trim(), Math.round(s.left - edge.left), Math.round(edge.right - s.right), Math.round(r.width), Math.round(r.height)]; }) }; });
    console.log(w, JSON.stringify(m));
    await hold(`at ${w}`, async () => { const x = m.ways.find((b) => b[0] === 'X'); check(x && x[1] >= 0 && x[2] >= 0 && x[3] >= 44 && x[4] >= 44, `at ${w} X stands whole, and is a finger wide`); });
  }
  await v.ctx.close();
  if (wrong.length) throw new Error(`share-x: ${wrong.length} wrong\n${wrong.join('\n')}`);
  console.log('share-x: ok');
} finally { await browser.close(); }
