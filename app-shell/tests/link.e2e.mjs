// A link to a page whose answer does not come (web/src/arrive.ts), signed out, on a phone and at a desk: the request is cut, or
// tiffin answers 503. The Lounge's first work never plays in its place, the address stays, and the page opens as soon as it answers.
// A work left for the Lounge keeps an address that opens it.
//   vite build && node tests/link.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://link.test', PAGE = 'pg_0123456789ab', OTHER = 'pg_feed00000000', OLDER = 'pg_older0000000', KEY = '1.' + 'k'.repeat(43);
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const work = (title, hue) => `<!doctype html><title>${title}</title><body style="margin:0;height:100vh;background:hsl(${hue} 50% 40%);color:#fff;font:600 32px system-ui;display:grid;place-items:center">${title}</body>`;
const browser = await chromium.launch();
/** The built app over a stand-in tiffin; `now.is` is how it answers for the page the link names. */
async function opened(size, now, at = `/?p=${PAGE}`) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: size.width < 600, serviceWorkers: 'block', colorScheme: 'dark' });
  now.asked = 0; now.apps = 0; now.feeds = 0; now.loads = []; now.unplayed = 0;
  await ctx.route(BASE + '/**', async (r) => {
    const u = new URL(r.request().url()), p = u.pathname;
    if (p === '/api/pages/' + PAGE) { now.asked++; return now.is === 'cut' ? r.abort('connectionreset') : now.is === 503 ? r.fulfill({ status: 503, body: 'no' }) : now.is === 403 ? r.fulfill({ status: 403, json: { error: 'NOT_PUBLIC' } }) : r.fulfill({ json: { look: { title: 'Street to Space', tiffin: 'Scale', color: '#224' } } }); }
    if (p === '/api/pages/' + OLDER) return r.fulfill({ json: { look: { title: 'Older', tiffin: 'Older', color: '#264' } } });
    if (p === '/api/feed') { now.feeds++; if (!now.loads.length) now.unplayed++; return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? now.mine ?? [] : [{ id: OTHER, title: 'Another work', tiffin: 'Other', color: '#842', likes: 0 }] } }); }
    if (p === '/api/me') return r.fulfill({ json: { person: now.mine ? { name: 'Ana', googleName: 'Ana', email: 'ana@tiffin.test', picture: '', topics: ['x'], turn: null } : null, age: 'ok', google: true, test: false } });
    if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (p === '/api/connectors' && ++now.apps) return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (/^\/play\/pg_\w+$/.test(p) && r.request().resourceType() === 'document') now.loads.push(p.slice(6));
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: p.includes(PAGE) ? work('Street to Space', 230) : work('Another work', 28) });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const app = await ctx.newPage(); await app.goto(BASE + at);
  return { ctx, app, why: () => app.locator('.shut').getAttribute('data-why', { timeout: 200 }).catch(() => null), at: () => app.evaluate(() => location.pathname + location.search), shot: (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) };
}
try {
  await Promise.all([['a phone', { width: 390, height: 844 }], ['a desk', { width: 1440, height: 900 }]].flatMap(([on, size]) => ['cut', 503].map(async (is) => {
    const now = { is }, v = await opened(size, now), what = `${on}, ${is === 'cut' ? 'cut' : 'answered 503'}`;
    await v.app.locator('.shut[data-why="unanswered"]').waitFor({ timeout: 15000 }); await v.app.waitForTimeout(800);
    check(now.asked === 3 && now.feeds === 0 && await v.at() === `/?p=${PAGE}`, `${what}: asked three times, no feed asked, the address as it came`);
    check(await v.app.locator('iframe').count() === 0 && await v.app.locator('.tabs button[aria-current]').count() === 0, `${what}: no other work plays, and no tab is lit`);
    const again = v.app.getByRole('button', { name: 'Try again' }), box = await again.boundingBox();
    check(box.width >= 44 && box.height >= 44, `${what}: its place is the button that asks again`);
    await v.shot(`link-${is}-${size.width}`);
    // By the keyboard; it still does not answer, and nothing else opens.
    await again.focus(); await v.app.keyboard.press('Enter'); await v.app.locator('.shut-card[aria-busy="true"]').waitFor(); await v.app.locator('.shut-card[aria-busy="false"]').waitFor({ timeout: 15000 });
    check(now.asked === 6 && await v.why() === 'unanswered' && await v.at() === `/?p=${PAGE}`, `${what}: asked again with no answer, it stays`);
    // Answered at last: the page where it opens to them, the lock where it is somebody's own.
    if (is === 'cut') { now.is = 200; await v.app.evaluate(() => dispatchEvent(new Event('online'))); await v.app.locator(`.player-stage iframe[title="Street to Space"], .card-live[data-focus][title="Street to Space"]`).first().waitFor({ timeout: 10000 }); check(await v.at() === `/?p=${PAGE}`, `${what}: back on the network, the page itself opens`); }
    else { now.is = 403; await again.click(); await v.app.locator('.shut[data-why="private"]').waitFor({ timeout: 10000 }); check(await v.at() === `/?p=${PAGE}`, `${what}: answered that it is its maker's, the lock`); }
    await v.ctx.close();
    // Their own way out is still there, and the Lounge opens by it.
    if (is === 'cut') { const w = await opened(size, { is }); await w.app.locator('.shut[data-why="unanswered"]').waitFor({ timeout: 15000 }); await w.app.locator('.shut-behind').click({ position: { x: 20, y: size.height - 40 } }); await w.app.locator('.shut').waitFor({ state: 'detached' }); await w.app.locator('.face[data-face="lounge"][data-on] .card').first().waitFor({ timeout: 10000 }); check(!(await w.at()).includes(PAGE), `${what}: a press beside it goes to the Lounge`); await w.ctx.close(); }
  })));
  // It plays before any list is asked for, once, and nothing else loads unseen behind it; the lists come after, and it plays on in the same frame.
  await Promise.all([['a phone', { width: 390, height: 844 }], ['a desk', { width: 1440, height: 900 }]].map(async ([on, size]) => {
    const now = { is: 200 }, v = await opened(size, now), work = v.app.locator('.player-stage iframe[title="Street to Space"]').first();
    await work.waitFor({ timeout: 10000 }); await work.evaluate((f) => { f.dataset.same = ''; });
    for (let i = 0; i < 80 && !now.feeds; i++) await v.app.waitForTimeout(100); await v.app.waitForTimeout(1500);
    check(now.feeds > 0 && now.unplayed === 0 && now.asked === 1, `${on}: the lists are asked for after the work has loaded, and the work itself is asked for once`);
    check(now.loads.join() === PAGE, `${on}: the work loads once and no other beside it (${now.loads})`);
    check(await work.getAttribute('data-same') === '', `${on}: it plays on in its frame as the lists come`); await v.ctx.close();
  }));
  // Left, a work opened by its link stands in the Lounge under that same link (12-30: `/?at=` with no key, which opened another work for whoever was sent it).
  await Promise.all([['a phone', { width: 390, height: 844 }], ['a desk', { width: 1440, height: 900 }]].map(async ([on, size]) => {
    const link = `/?p=${PAGE}&k=${KEY}`, plays = (v, title) => v.app.locator(`.player-stage iframe[title="${title}"], .card-live[data-focus][title="${title}"]`).first().waitFor({ timeout: 10000 });
    const v = await opened(size, { is: 200 }, link); await plays(v, 'Street to Space'); await v.app.keyboard.press('Escape'); await v.app.locator(`.face[data-face="lounge"][data-on] .card[data-page="${PAGE}"]`).first().waitFor({ timeout: 10000 }); await v.app.waitForTimeout(800);
    check(await v.at() === link, `${on}: left for the Lounge, the address is still the work's link`); await v.shot(`link-left-${size.width}`);
    await v.app.reload(); await plays(v, 'Street to Space'); check(await v.at() === link, `${on}: opened again from that address, the same work plays`); await v.ctx.close();
    // A work of the Lounge past what its feed brings: the Lounge opens on it.
    const o = await opened(size, { is: 200 }, `/?at=${OLDER}`); await o.app.locator('.face[data-face="lounge"][data-on] .card').first().waitFor({ timeout: 10000 }); await o.app.waitForTimeout(800);
    check(await o.app.locator('.face[data-face="lounge"][data-on] .card').first().getAttribute('data-page') === OLDER && await o.at() === `/?at=${OLDER}`, `${on}: an older work the address names is the one the Lounge opens on`); await o.ctx.close();
  }));
  // A work of their own by its link, at a desk: the work alone on its sides, and Mine as it was once they are back.
  const own = { is: 200, mine: [{ id: PAGE, title: 'Street to Space', tiffin: 'Space', color: '#264', own: true, likes: 0 }, { id: OTHER, title: 'Another work', tiffin: 'Other', color: '#842', own: true, likes: 0 }] }, m = await opened({ width: 1920, height: 945 }, own);
  const behind = () => m.app.evaluate(() => getComputedStyle(document.querySelector('.face[data-face="profile"] > .covers')).opacity);
  await m.app.locator('.player-stage iframe[title="Street to Space"]').first().waitFor({ timeout: 10000 }); await m.app.waitForTimeout(600); await m.shot('link-own-1920');
  check(await behind() === '0', 'a desk: beside a work of their own that plays, nothing of Mine is seen');
  await m.app.waitForTimeout(3000); check(own.apps === 1, `a desk: the AIs of theirs are asked for once as it opens (${own.apps})`);
  await m.app.locator('.focus-exit').click(); await m.app.waitForTimeout(1200); await m.shot('link-own-back'); check(await behind() === '1', 'a desk: left, Mine is there again'); await m.ctx.close();
  console.log('link: ok');
} finally { await browser.close(); }
