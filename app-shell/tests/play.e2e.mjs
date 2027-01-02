// The app plays a page in a real browser: build the app, run the worker (wrangler dev) and drive it with Playwright.
//   npm run e2e            (SHOTS=<dir> to keep screenshots)
// Checks what the unit tests cannot: the bridge runs inside the sandbox, reports time, holds and turns the page,
// and a link the page shows leaves only through the app.
import { agents } from './two.mjs';
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
// Playwright as the machine has it (a project may also add it as a dependency).
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8799, BASE = `http://localhost:${PORT}`;
/** What the work in Focus is, by its ⋯, and from its name there everything else that may be done with it. */
const rest = async (p, row) => { await p.locator('.focus-more').click({ timeout: 6000 }); const name = p.locator('.about h1 button'); await name.or(p.locator('.more-menu')).first().waitFor({ timeout: 6000 }); if (await name.count()) await name.click(); await p.locator('.more-menu').getByRole('button', { name: row, exact: true }).click({ timeout: 6000 }); await p.waitForTimeout(500); };
// The page runtime keeps pages in local D1/R2 and needs a signed-in person: the staging test sign-in (STAGING_PASS).
execSync('npx wrangler d1 migrations apply DB --local', { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
// The bridge is checked on fixed pages (tests/fixtures/pages), handed to the app in place of its feed: the app's own
// first page is the live weather, which a test cannot hold still.
const { bridgeModule, storeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]), STORE = JSON.parse(storeModule().match(/= (".*");\n$/)[1]);
const FIXTURES = { first: 'Low tide, first light', ridge: 'Ridge line, last light', pour: 'The pour-over, slowly' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const fixtures = async (ctx) => {
  // The fixtures stand on the Lounge's shelf; Mine is empty until a page is published (6).
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: new URL(r.request().url()).searchParams.get('tab') === 'mine' ? [] : Object.entries(FIXTURES).map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#36414F', likes: 0 })) } }));
  await ctx.route(BASE + '/slow.png', async (r) => { await new Promise((ok) => setTimeout(ok, 3000)); await r.fulfill({ status: 404, body: '' }).catch(() => undefined); });
  await ctx.route(new RegExp('^' + BASE + '/play/(first|ridge|pour)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    // Each page waits on a picture, as a store's does: its `load` comes 3 s after it has begun to play.
    const html = readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8').replace('<head>', () => `<head><script>${STORE}</script><script>${BRIDGE}</script>`).replace('</body>', `<img src="${BASE}/slow.png" alt="" hidden></body>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  await fixtures(ctx);
  const app = await ctx.newPage();
  const seen = [];
  await app.exposeFunction('__seen', (m) => seen.push(m));
  // What each page says, and whether it is said by a page that is not the one on stage (`away`).
  await app.addInitScript(() => addEventListener('message', (e) => { const inplace = (window.__inplace ??= new WeakSet()); for (const f of document.querySelectorAll('.card-live')) if (f.contentWindow) inplace.add(f.contentWindow); if (e.source && inplace.has(e.source) && document.querySelector('.card-live[data-focus]')?.contentWindow !== e.source) return; if (e.data && e.data.tiffin) window.__seen({ ...e.data, away: document.querySelector('.player-stage iframe[aria-hidden="false"], .card-live[data-focus]')?.contentWindow !== e.source }); }));
  await app.goto(BASE + '/');
  // The home (owner 2026-12-20, final): the Lounge first, every time; the newest not yet read is its first work, the
  // others in rows under it. The pill, and only the pill, turns the cube to Mine.
  const ON = '.player-stage ';
  /** The page in Focus: Focus's own frame, or the card's frame grown into Focus, the same page going on (#907). */
  const FOCUSED = (t) => `.player-stage iframe[title="${t}"], .card-live[data-focus][title="${t}"]`;
  const toFace = async (pg, name, face) => {
    await pg.locator('.header').getByRole('button', { name }).click();
    await pg.waitForFunction((f) => document.querySelector(`.face[data-face="${f}"]`)?.hasAttribute('data-on'), face, { timeout: 4000 }).catch(() => fail(`the pill did not turn to ${name}`));
  };
  await app.locator('.face[data-face="lounge"][data-on] .work:first-child [data-page="first"]').waitFor({ timeout: 8000 }).catch(() => fail('the Lounge does not open on the newest page not yet read'));
  await app.locator('.work:not(:first-child) .card').first().waitFor({ state: 'attached' });
  // M1 (D6, owner 12-21): the card on screen plays its page in place, untouchable; the press stays the card's.
  const live = app.locator('.face[data-face="lounge"] .card-live');
  await live.first().waitFor({ state: 'attached', timeout: 8000 }).catch(() => fail('the Lounge card on screen does not play in place'));
  if (await live.first().evaluate((f) => getComputedStyle(f).pointerEvents) !== 'none') fail('the page in place takes the card\'s touches');
  // The same frame goes on into the whole screen (#907) and may sound there, and starts silent under its name (src/play/sound.ts; what is heard: lounge-sound.e2e.mjs).
  if ((await live.first().getAttribute('name')) !== 'tiffin-app') fail('the page in place does not start silent');
  if (await app.locator('.player-stage iframe').count()) fail('a Focus page plays in the Lounge');
  // The Lounge scrolls up and down, and has no end (magazine.ts). A wheel or a swipe across moves nothing there, and never turns the cube to Mine.
  {
    const STRIP = '.face[data-face="lounge"] .strip', at = () => app.locator(STRIP).evaluate((s) => Math.round(s.scrollTop)), left = () => app.locator(STRIP).evaluate((s) => s.scrollHeight - s.scrollTop - s.clientHeight);
    const b = await app.locator(STRIP).boundingBox(); await app.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await app.mouse.wheel(b.width, 0); await app.waitForTimeout(600);
    if ((await at()) !== 0) fail(`a wheel across moved the Lounge (${await at()})`);
    if (!(await app.evaluate(() => document.querySelector('.face[data-face="lounge"]').hasAttribute('data-on')))) fail('a wheel across turned the cube');
    for (let k = 0; k < 3; k++) { await app.mouse.wheel(0, b.height); await app.waitForTimeout(400); }
    if ((await at()) < b.height * 1.5 || (await left()) < b.height / 2) fail(`the Lounge ended: at ${await at()}, ${await left()} px left`);
    await app.locator(STRIP).evaluate((s) => { s.scrollTop = 0; }); await app.waitForTimeout(1200);
  }
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/0-lounge.png` });
  // A tap opens the reel on the work (Reel.tsx), over the whole screen, with no rail; there (shield.ts) a 120 ms tap calls the work's name,
  // and a finger that rests on it and is let go touches the work, which never moves for it.
  const press = async (pg, sel, ms) => { const b = await pg.locator(sel).boundingBox(); await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pg.mouse.down(); await pg.waitForTimeout(ms); await pg.mouse.up(); };
  const FIRST = '.reel .leaf[data-rel="0"] [data-page="first"]';
  // The work has all of the screen under the row of the app's buttons (rowed.ts), and nothing of theirs lies on it.
  const lies = (pg, q) => pg.evaluate((q) => { const f = [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0), a = document.querySelector('.app').getBoundingClientRect(), row = Math.max(...[...document.querySelectorAll('.focus-exit, .focus-hand, .focus-pause, .focus-more, .focus-sound')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => r.bottom)) + 8; return [[f.x, f.y, f.width, f.height], [a.x, row, a.width, a.bottom - row]].map((r) => r.map(Math.round).join()); }, q);
  const reel = async (pg) => {
    await press(pg, '.lead-play', 60);
    await pg.locator(FIRST).waitFor({ timeout: 3000 }).catch(() => fail('Play did not open the reel on the work'));
    await pg.waitForTimeout(600);
    const [is, want] = await lies(pg, FIRST), at = await pg.evaluate(() => { return { rail: Boolean(document.querySelector('.rail')), focus: document.querySelector('.app').hasAttribute('data-focus') }; });
    if (is !== want || at.rail || at.focus) fail(`the reel opened as ${is} of ${want} ` + JSON.stringify(at));
    await pg.locator('.reel .leaf[data-rel="0"] .card-live[data-drawn]').waitFor({ state: 'attached', timeout: 8000 }).catch(() => fail('the reel\'s work does not play'));
  };
  /** The page itself, as it plays, to every edge that is its own: on the home screen the window is reported shorter than it is. */
  const fills = async (pg, when) => {
    const at = await lies(pg, '.card-live[data-focus], .reel .leaf[data-rel="0"] .card-live');
    if (at[0] !== at[1]) fail(`${when} the page is ${at[0]} on a screen of ${at[1]}`);
  };
  await reel(app);
  {
    const b = await app.locator(FIRST).boundingBox(); await app.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await app.mouse.down();
    await app.waitForTimeout(120); await app.mouse.up();
    if (!await app.evaluate(() => document.querySelector('.focus-hand').hasAttribute('data-calls'))) fail('the hand did not answer a tap on a work that is only watched');
  }
  // The work's name brings up its see-through rail (owner 2026-12-20), not a list; Escape puts it away.
  await app.locator('.reel-name').click();
  await app.locator('.rail').getByRole('button', { name: 'Open' }).waitFor({ timeout: 2000 }).catch(() => fail('a quick tap did not bring up the work\'s rail'));
  if (await app.locator('.more-menu').count()) fail('a quick tap opened a list');
  if (await app.evaluate(() => document.querySelector('.app').hasAttribute('data-focus'))) fail('a quick tap went into Focus');
  await app.keyboard.press('Escape');
  await app.locator('.rail').waitFor({ state: 'detached', timeout: 2000 }).catch(() => fail('Escape did not put the work\'s rail away'));
  // A finger rests on it: the work stays as it stood, no button goes, and the hand is lit with its mark in sight.
  {
    const b = await app.locator(FIRST).boundingBox(), seen = () => app.evaluate((sel) => { const c = document.querySelector(sel).closest('.slot'), r = c.getBoundingClientRect(), h = getComputedStyle(document.querySelector('.focus-hand i')); return { at: [r.x, r.y, r.width, r.height].join(), filter: getComputedStyle(c).filter, on: ['.focus-exit', '.focus-hand', '.focus-pause', '.focus-more'].map((q) => getComputedStyle(document.querySelector(q)).opacity).join(), hand: h.backgroundColor, mark: h.color }; }, FIRST), was = await seen();
    await app.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await app.mouse.down(); await app.waitForTimeout(900);
    // The light comes over a moment, and a slow machine draws that moment late: what is asked is where it comes to, under a finger that still rests.
    let is = await seen(); for (let n = 0; n < 20 && is.hand !== 'rgb(255, 255, 255)'; n++) { await app.waitForTimeout(100); is = await seen(); }
    await app.mouse.up();
    if (is.at !== was.at || is.filter !== was.filter || is.on !== was.on) fail(`a finger that rests on the work moved something ${JSON.stringify([was, is])}`);
    if (is.hand !== 'rgb(255, 255, 255)' || is.mark === is.hand) fail(`the hand is not lit with its mark in sight ${JSON.stringify(is)}`);
  }
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 3000 }).catch(() => fail('a finger that rested on the work and was let go did not touch it'));
  const frame = app.frameLocator(FOCUSED('Low tide, first light'));
  await frame.locator('h1').waitFor();
  if (!new URL(app.url()).search.includes('p=first')) fail('the address does not name the page in Focus: ' + app.url());

  // 1. It plays: the bridge reports time, and the app draws it as a line.
  await app.waitForFunction(() => /scaleX\(0\.[1-9]/.test(document.querySelector('.player-stage .line').style.transform), null, { timeout: 8000 });
  if (!seen.some((m) => !m.away && m.tiffin === 'time' && m.d === 8)) fail('no time from the bridge');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/1-front.png` });

  // 2. A page in the sandbox has no origin and cannot reach the web or move the app.
  const inside = await (await app.locator(FOCUSED('Low tide, first light')).elementHandle()).contentFrame();
  const probe = await inside.evaluate(async () => {
    const out = { origin: String(self.origin) };
    try { await fetch('https://example.com/'); out.fetch = 'reached'; } catch { out.fetch = 'blocked'; }
    try { top.location.href = 'https://example.com/'; out.top = 'tried'; } catch { out.top = 'blocked'; }
    // What it keeps, its sandbox denies it; the store (src/play/store.client.js) keeps it for the visit.
    try { document.cookie = 'a=1'; localStorage.setItem('b', '2'); out.kept = document.cookie + ' ' + localStorage.getItem('b'); } catch (e) { out.kept = String(e); }
    out.idb = await new Promise((ok) => { try { const r = indexedDB.open('e2e', 1); r.onupgradeneeded = () => r.result.createObjectStore('s').put('v', 'k'); r.onsuccess = () => { const g = r.result.transaction('s').objectStore('s').get('k'); g.onsuccess = () => ok(g.result); }; r.onerror = () => ok(String(r.error)); } catch (e) { ok(String(e)); } });
    return out;
  });
  await app.waitForTimeout(300);
  if (probe.origin !== 'null') fail('page has an origin: ' + probe.origin);
  if (probe.fetch !== 'blocked') fail('page reached the web');
  if (probe.kept !== 'a=1 2' || probe.idb !== 'v') fail('the page could not keep things: ' + probe.kept + ' / ' + probe.idb);
  if (!app.url().startsWith(BASE)) fail('page moved the app to ' + app.url());

  // 2a. The page hears its safe box (safe.ts): in its first frame from the address, then by message, and the page is not loaded again.
  const safeBox = () => inside.evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k)).join(' '));
  // Nothing of the app lies over the page: it is told of none, and this device has no insets of its own.
  const told = (await safeBox()).split(' ').map(parseFloat);
  if (told.length !== 4 || told.some((n) => n !== 0)) fail('the page was told of something over it: ' + (await safeBox()));
  await inside.evaluate(() => { window.__same = 1; });
  await app.evaluate(() => document.querySelector('.player-stage iframe[aria-hidden="false"], .card-live[data-focus]').contentWindow.postMessage({ tiffin: 'safe', top: 10, right: 20, bottom: 30, left: 40 }, '*'));
  await app.waitForTimeout(100);
  if ((await safeBox()) !== '10px 20px 30px 40px') fail('the safe box did not change by message: ' + (await safeBox()));
  if (!(await inside.evaluate(() => window.__same === 1))) fail('telling the safe box loaded the page again');
  await app.evaluate(() => document.querySelector('.player-stage iframe[aria-hidden="false"], .card-live[data-focus]').contentWindow.postMessage({ tiffin: 'safe', top: -5, right: 'x', bottom: 30, left: 40 }, '*'));
  await app.waitForTimeout(100);
  if ((await safeBox()) !== '10px 20px 30px 40px') fail('a bad safe box was taken: ' + (await safeBox()));

  // 2b. Nothing but the page in Focus plays: no neighbour waits beside it.
  const behind = Math.max(0, ...seen.filter((m) => m.away && m.tiffin === 'time').map((m) => m.t));
  if (behind > .2) fail(`a page that is not on stage plays (${behind.toFixed(2)} s of it)`);

  // 3. It turns to its back at the end, and its link leaves only through the app: in Focus it opens at once in the in-app
  //    browser, with no sheet before it (owner 12-16).
  await frame.locator('.face.back a').waitFor({ state: 'visible', timeout: 12000 });
  await app.waitForTimeout(700); // the turn's fade
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/2-back.png` });
  const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }), frame.locator('.face.back a').click()]);
  if (await app.locator('.out-link').count()) fail('a sheet stood before the in-app browser');
  if (!seen.some((m) => m.tiffin === 'open' && m.url === 'https://tidesandcurrents.noaa.gov/')) fail('the link did not go through the app');
  if (!(await inside.evaluate(() => location.pathname)).endsWith('/play/first')) fail('the page frame navigated');
  console.log('popup:', popup.url() || '(opening)');

  // 3b. A tap on the page in Focus is the page's and turns nothing. Turn over, under its ⋯, turns it: on the back it comes to the
  //     front and plays again; on the front it turns to the back.
  const turned = () => inside.evaluate(() => document.body.classList.contains('turned'));
  // In the work's hands only the hand button stands: out of them for ⋯, and in again.
  const over = async () => { await app.locator('.focus-hand').click(); await app.locator('.app:not([data-focus])').waitFor({ timeout: 4000 }); await rest(app, 'Turn over'); await app.waitForTimeout(500); await app.locator('.focus-hand').click(); await app.locator('.app[data-focus]').waitFor({ timeout: 4000 }); await app.waitForTimeout(500); };
  await frame.locator('.face.back h2').tap();
  await app.waitForTimeout(500);
  if (!(await turned())) fail('a tap on the page turned it');
  if (await app.locator('.app[data-back]').count()) fail('a tap on the page set it back');
  await over();
  if (await turned()) fail('Turn over on the back did not bring the front');
  const t0 = seen.filter((m) => !m.away && m.tiffin === 'time').length;
  await app.waitForTimeout(800);
  if (seen.filter((m) => !m.away && m.tiffin === 'time').length <= t0 + 3) fail('the front came back held, not playing');
  await frame.locator('.face.front h1').tap();
  await app.waitForTimeout(400);
  if (await turned()) fail('a tap on the front turned it');
  await over();
  if (!(await turned())) fail('Turn over on the front did not turn it to the back');

  // 3c. In the work's hands the edges of the screen are the work's too, and a sweep from one turns nothing; Ctrl with → and ← go to the
  //     next work and back.
  const named = (id) => app.waitForFunction((id) => new URL(location.href).searchParams.get('p') === id, id, { timeout: 4000 });
  if (await app.evaluate((q) => { const f = document.querySelector('.player-stage iframe[aria-hidden="false"], .card-live[data-focus]').getBoundingClientRect(); return [...document.querySelectorAll(q)].some((e) => { const r = e.getBoundingClientRect(); return r.width && r.bottom > f.top + 1; }); }, ON + '.edge')) fail('an edge of the screen is kept from the work in its own hands');
  const sweep = async (x0, x1) => { await app.mouse.move(x0, 420); await app.mouse.down(); for (let i = 1; i <= 8; i++) await app.mouse.move(x0 + ((x1 - x0) * i) / 8, 420); await app.mouse.up(); };
  const stood = app.url(); await sweep(386, 120); await app.waitForTimeout(700); if (app.url() !== stood) fail('a sweep from the right edge took the work out of the hands');
  await app.keyboard.press('Control+ArrowRight');
  await named('ridge').catch(() => fail('Ctrl+→ did not go to the next work: ' + app.url()));
  await app.waitForTimeout(500);
  if (!(await app.evaluate(() => document.querySelector('.app').hasAttribute('data-focus')))) fail('the turn led out of Focus');
  // A mouse that only passes over an edge, nothing pressed, moves nothing (owner 12-23: the work before lay over the game being played and stayed).
  const onScreen = () => app.evaluate(() => document.elementFromPoint(innerWidth / 2, 420)?.getAttribute('title'));
  const playing = await onScreen();
  for (const x of [386, 4]) {
    await app.mouse.move(200, 420); await app.mouse.move(x, 420, { steps: 6 }); await app.mouse.move(x + 2, 424); await app.mouse.move(200, 420);
    await app.waitForTimeout(300);
    if ((await onScreen()) !== playing) fail(`a mouse passing over the edge at ${x} laid ${await onScreen()} over ${playing}`);
    if ((await app.locator('.player-stage iframe').count()) > 1) fail('a mouse passing over an edge loaded another work');
  }
  await app.keyboard.press('Control+ArrowRight');
  await named('pour').catch(() => fail('Ctrl+→ did not go to the next work: ' + app.url()));
  await app.waitForTimeout(500);
  await app.keyboard.press('Control+ArrowLeft');
  await named('ridge').catch(() => fail('Ctrl+← did not go back: ' + app.url()));
  // ⋯ opens what the work is.
  await app.locator('.focus-hand').click(); await app.waitForTimeout(500);
  await app.locator('.focus-more').click();
  await app.locator('.about, .more-menu').first().waitFor({ timeout: 4000 }).catch(() => fail('⋯ did not open what the work is'));
  await app.keyboard.press('Escape');
  await app.waitForTimeout(500);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/3c-next.png` });

  // 4. The hand leads back to the reel, ✕ from there to the grid, and the address is the home's.
  await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus') && !document.querySelector('.player-stage iframe, .card-live[data-focus]'), null, { timeout: 3000 }).catch(() => fail('the hand did not lead out of Focus'));
  if (!(await app.locator('.reel').count())) fail('the hand led past the reel');
  await app.locator('.focus-exit').click();
  await app.locator('.reel').waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail('✕ in the reel did not lead back to the grid'));
  await app.waitForTimeout(300);
  if (new URL(app.url()).searchParams.get('p') !== null) fail('the strip kept a page in its address: ' + app.url());

  // 5. A bundled page (src/page/bundle.ts): published, it is in Mine; it plays with its data from the first frame and
  //    its own picture, keeps what the person did through the bridge and the app, takes their feedback, and takes new
  //    data without being made again.
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const HTML = `<!doctype html><html><head></head><body><h1 id=t></h1><img id=i src="assets/dot.png"><p id=s></p><p id=v></p><script>
    tiffin.live(function (d, said) { document.getElementById('v').textContent = 'live ' + d.lakes + ' ' + window.__INITIAL_DATA__.lakes + ' ' + said.set.lakes; });
    document.getElementById('t').textContent = 'lakes ' + window.__INITIAL_DATA__.lakes;
    (async () => { await tiffin.action({ saved: ['Moraine'] }); const l = await tiffin.load(); const f = await tiffin.feedback('quieter lakes', { at: 1 });
      const im = document.getElementById('i'); await im.decode().catch(() => {});
      document.getElementById('s').textContent = JSON.stringify({ mine: l.mine, f: f.ok, img: im.naturalWidth }); })().catch((e) => { document.getElementById('s').textContent = 'ERR ' + e.message; });
  </script></body></html>`;
  const made = await app.evaluate(async ({ html, png }) => {
    const j = async (p, m = 'GET', b) => { const r = await fetch(p, { method: m, headers: { 'x-tiffin': '1' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => null); };
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    return j('/api/pages', 'POST', { title: 'Banff, this week', html, subject: 'Banff trip', assets: [{ name: 'dot.png', base64: png }], cover: 'dot.png', data: { lakes: 3 } });
  }, { html: HTML, png: PNG });
  if (!made?.id) fail('publish: ' + JSON.stringify(made));
  // Opened by itself, a page is sent to the app.
  const alone = await ctx.newPage();
  await alone.goto(BASE + '/play/' + made.id);
  if (new URL(alone.url()).pathname !== '/') fail('page played on its own at ' + alone.url());
  await alone.close();
  await ctx.unroute(BASE + '/api/feed*'); // the real feed from here: the published page is in it
  // Live (src/page/live.ts, web/src/live.ts): the page said tiffin.live, so on stage the app asks for its moving values and
  // the bridge lays them over its data. The answer stands in for a live pipe's.
  let livesAsked = 0;
  await ctx.route(new RegExp('^' + BASE + '/api/pages/' + made.id + '/live'), (r) => { livesAsked++; return r.fulfill({ json: { set: { lakes: 9 }, every: 30, at: 1 } }); });
  await app.goto(BASE + '/?p=' + made.id);
  const bundle = app.frameLocator(`.player-stage iframe[src^="/play/${made.id}?"]`);
  await bundle.locator('#v').filter({ hasText: 'live 9 9 9' }).waitFor({ timeout: 15000 }).catch(() => fail('live values did not reach the page'));
  if (livesAsked !== 1) fail('live asked ' + livesAsked + ' times at once');
  await ctx.unroute(new RegExp('^' + BASE + '/api/pages/' + made.id + '/live'));
  await bundle.locator('#s').filter({ hasText: 'mine' }).waitFor({ timeout: 15000 });
  if ((await bundle.locator('#t').textContent()) !== 'lakes 3') fail('initial data not in the page');
  const ran = JSON.parse(await bundle.locator('#s').textContent());
  if (JSON.stringify(ran) !== JSON.stringify({ mine: { saved: ['Moraine'] }, f: true, img: 1 })) fail('runtime: ' + JSON.stringify(ran));
  await app.evaluate((id) => fetch(`/api/pages/${id}/data`, { method: 'PATCH', headers: { 'x-tiffin': '1' }, body: JSON.stringify({ lakes: 5 }) }), made.id);
  await app.reload();
  await bundle.locator('#t').filter({ hasText: 'lakes 5' }).waitFor({ timeout: 8000 });
  if (!made.tiffin?.startsWith('tr_')) fail('the page is in no tiffin: ' + JSON.stringify(made));
  // A second chapter in the same tiffin: the rail's Chapters stands only where there is another chapter to go to (P1-5).
  const next = await app.evaluate(async (tr) => (await fetch('/api/pages', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify({ title: 'Banff, next week', html: '<!doctype html><html><body><h1>Next week</h1></body></html>', tiffin: tr }) })).json().catch(() => null), made.tiffin);
  if (!next?.id) fail('second chapter: ' + JSON.stringify(next));
  const kyoto = await app.evaluate(async () => (await fetch('/api/pages', { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify({ title: 'Kyoto, slowly', subject: 'Kyoto', html: '<!doctype html><html><body><h1>Kyoto</h1></body></html>' }) })).json().catch(() => null));
  if (!kyoto?.id) fail('second tiffin: ' + JSON.stringify(kyoto));
  // Out of Focus, Mine holds its tiffin as a cover (MineCovers.tsx), and the rail's Chapters lays its chapters out over the page.
  await app.locator('.focus-exit').click();
  // A chapter leads out to its tiffin laid out, itself marked (leave.ts): the second chapter was made since Mine was last asked, and it is asked again.
  await app.locator('.bundle [aria-current][aria-label$="Banff, this week"]').waitFor({ timeout: 8000 }).catch(() => fail('the chapter did not lead out to its tiffin'));
  await toFace(app, 'Mine', 'profile');
  await app.locator('.mgrid-back').click();
  const cover = app.locator('.face[data-face="profile"] .covers .cover', { hasText: 'Banff trip' }).first();
  await cover.waitFor({ timeout: 4000 }).catch(() => fail('the published page\'s tiffin is not a cover in Mine'));
  // It holds two, so a tap lays them out in Mine's place; a chapter plays, and ✕ comes back to them. One chapter left
  // unseen, it is on Continue (the first was looked at above): the picture would play, the name lays out.
  const all2 = cover.locator('.pile-hand');
  await all2.waitFor({ timeout: 8000 }).catch(() => fail('the tiffin left part way is not on Continue'));
  await all2.click();
  const laid = app.locator('.bundle [data-key]'), inIt = (t) => app.locator(`.bundle [data-key][aria-label$="${t}"]`);
  await laid.nth(1).waitFor({ timeout: 4000 }).catch(() => fail('the tiffin did not lay its chapters out'));
  if ((await laid.count()) !== 2) fail('the tiffin laid out ' + (await laid.count()) + ' chapters, not 2');
  await inIt('Banff, next week').click();
  await app.locator('.view-play').waitFor({ timeout: 4000 }).catch(() => fail('the chapter did not play'));
  await app.locator('.view-back, .beside-back').first().click();
  await inIt('Banff, next week').and(app.locator('[aria-current]')).waitFor({ timeout: 4000 }).catch(() => fail('✕ did not come back to the tiffin, the chapter left marked'));
  await laid.first().click();
  await app.locator('.view-play').waitFor({ timeout: 4000 }).catch(() => fail('the first chapter did not play'));
  await app.locator('.view-play').click(); await app.waitForTimeout(500);
  await rest(app, 'Chapters');
  const all = app.locator('.chapters .bundle [data-key]');
  await all.nth(1).waitFor({ timeout: 4000 }).catch(() => fail('Chapters did not lay the tiffin out'));
  if ((await all.first().getAttribute('aria-label')) !== '1. Banff, this week') fail('the tiffin\'s chapters do not hold the published page');
  if ((await app.locator('.chapters [aria-current]').first().getAttribute('aria-label')) !== '1. Banff, this week') fail('the chapter on stage is not marked');
  await app.keyboard.press('Escape');
  await app.locator('.chapters').waitFor({ state: 'detached', timeout: 2000 }).catch(() => fail('Escape did not close the chapters alone'));
  // Up and down go along the chapters it was opened from: to the second, and back.
  const leaf = (id) => app.locator(`.reel .leaf[data-rel="0"] [data-page="${id}"]`).waitFor({ timeout: 5000 });
  await app.keyboard.press('ArrowDown'); await leaf(next.id).catch(() => fail('↓ did not go to the next chapter')); await app.waitForTimeout(700);
  await app.keyboard.press('ArrowUp'); await leaf(made.id).catch(() => fail('↑ did not go back to the chapter')); await app.waitForTimeout(500);
  await app.locator('.focus-exit').click();

  // 5. The home-screen app on an iPhone drawn under the status bar (as in Campsite, IMG_1834/1873): iOS reports an 874 pt
  //    screen as 812 and cuts position:fixed there. The shell is laid out at the screen's height, the strip reaches the
  //    real bottom edge, and only a flat band in the app's own colour lies under the status bar, whatever plays.
  const SCREEN = 874, REPORTED = 812;
  const home = await browser.newContext({ viewport: { width: 402, height: REPORTED }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await home.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  await fixtures(home);
  const ph = await home.newPage();
  await ph.addInitScript((h) => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(screen, 'height', { get: () => h }); Object.defineProperty(screen, 'width', { get: () => 402 });
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.vp-probe{height:62px!important}.status-strip{height:82px!important}'; document.head.append(s); });
  }, SCREEN);
  await ph.goto(BASE + '/');
  await ph.locator(".work:first-child .card").waitFor(); await ph.waitForTimeout(400);
  const shell = await ph.evaluate(() => ({ mode: document.documentElement.dataset.shell, pos: [document.documentElement, document.body, document.querySelector('.app')].map((e) => getComputedStyle(e).position), h: document.querySelector('.app').getBoundingClientRect().height }));
  if (shell.mode !== 'screen' || shell.pos.includes('fixed')) fail('the home-screen shell is still fixed: ' + JSON.stringify(shell));
  if (Math.abs(shell.h - SCREEN) > 1) fail(`the shell is not the screen's height (${shell.h})`);
  const strip = await ph.locator('.face[data-face="lounge"] .strip').boundingBox();
  if (Math.abs(strip.y + strip.height - SCREEN) > 1) fail(`the strip stops short of the bottom edge (${SCREEN - (strip.y + strip.height)} pt)`);
  if (await ph.evaluate(() => window.scrollY) !== 0) fail('the home-screen page scrolled');
  const band = () => ph.evaluate(() => { const s = document.querySelector('.status-strip'), r = s.getBoundingClientRect(); return { h: r.bottom - 8, w: r.width, theme: document.querySelector('meta[name="theme-color"]').content, bg: getComputedStyle(s).backgroundColor, page: getComputedStyle(document.body).backgroundColor }; });
  // The band ends where the page begins (its last 8 px are for Safari to find, and masked), and is the app's own ground in
  // the Lounge and in Focus, over a page that says it is #36414F: the same for the browser's bar.
  const b0 = await band();
  if (b0.h !== 62 || b0.w !== 402 || b0.bg !== b0.page || b0.bg !== 'rgb(17, 17, 18)' || b0.theme !== b0.bg) fail('on the strip the band is not the app\'s ground: ' + JSON.stringify(b0));
  await reel(ph); await fills(ph, 'on the home screen, in the reel,'); await press(ph, FIRST, 1000);
  await ph.frameLocator(FOCUSED('Low tide, first light')).locator('h1').waitFor(); await ph.waitForTimeout(600);
  await fills(ph, 'on the home screen, in Focus,');
  const b1 = await band();
  const pageTone = await ph.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--tone').trim());
  if (JSON.stringify(b1) !== JSON.stringify(b0)) fail('in Focus the band is not the app\'s ground: ' + JSON.stringify(b1));
  if (!/^(#36414f|rgb\(54, 65, 79\))$/i.test(pageTone)) fail('the ground behind the page is not its colour: ' + pageTone);
  for (const out of ['.focus-hand', '.focus-exit']) { await ph.locator(out).click(); await ph.waitForTimeout(500); }
  await agents(ph); await ph.waitForTimeout(600);
  const b2 = await band();
  if (b2.bg !== 'rgb(28, 28, 30)') fail('under an open curtain the band is not the curtain colour: ' + JSON.stringify(b2));
  if (process.env.SHOTS) await ph.screenshot({ path: `${process.env.SHOTS}/5-home-screen.png` });
  console.log('e2e ok', JSON.stringify(probe));
} catch (e) {
  if (process.env.SHOTS) for (const [i, p] of browser.contexts().flatMap((c) => c.pages()).entries()) await p.screenshot({ path: `${process.env.SHOTS}/failed-${i}.png` }).catch(() => undefined);
  throw e;
} finally {
  await browser.close();
  // npx starts wrangler, which starts workerd: end the whole group, or the run never exits.
  process.kill(-dev.pid, 'SIGTERM');
}
