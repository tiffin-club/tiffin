// The app plays a page in a real browser: build the app, run the worker (wrangler dev) and drive it with Playwright.
//   npm run e2e            (SHOTS=<dir> to keep screenshots)
// Checks what the unit tests cannot: the bridge runs inside the sandbox, reports time, holds and turns the page,
// and a link the page shows leaves only through the app.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
// Playwright as the machine has it (a project may also add it as a dependency).
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8799, BASE = `http://localhost:${PORT}`;
// The page runtime keeps pages in local D1/R2 and needs a signed-in person: the staging test sign-in (STAGING_PASS).
execSync('npx wrangler d1 migrations apply DB --local', { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
// The bridge is checked on fixed pages (tests/fixtures/pages), handed to the app in place of its feed: the app's own
// first page is the live weather, which a test cannot hold still.
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const FIXTURES = { first: 'Low tide, first light', ridge: 'Ridge line, last light', pour: 'The pour-over, slowly' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const fixtures = async (ctx) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(FIXTURES).map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#36414F', likes: 0 })) } }));
  await ctx.route(BASE + '/slow.png', async (r) => { await new Promise((ok) => setTimeout(ok, 3000)); await r.fulfill({ status: 404, body: '' }).catch(() => undefined); });
  await ctx.route(new RegExp('^' + BASE + '/play/(first|ridge|pour)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    // Each page waits on a picture, as a store's does: its `load` comes 3 s after it has begun to play.
    const html = readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8').replace('<head>', `<head><script>${BRIDGE}</script>`).replace('</body>', `<img src="${BASE}/slow.png" alt="" hidden></body>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await fixtures(ctx);
  const app = await ctx.newPage();
  const seen = [];
  await app.exposeFunction('__seen', (m) => seen.push(m));
  // What each page says, and whether it is said by a page that is not the one on stage (`away`): one on the face turned
  // away, or a neighbour waiting beside the page on stage.
  await app.addInitScript(() => addEventListener('message', (e) => { if (e.data && e.data.tiffin) window.__seen({ ...e.data, away: document.querySelector('.face[data-on] iframe[aria-hidden="false"]')?.contentWindow !== e.source }); }));
  await app.goto(BASE + '/');
  // Mine opens on its gallery (reader.ts): a tap on a card opens that page as a reader, which is where a page plays.
  const openCard = async (page, n = 0) => {
    const card = page.locator('.face[data-on] .gallery .card').nth(n);
    await card.waitFor();
    // The talk leans in at the start and the page is out of reach until it folds: a tap is made again till the reader is open.
    for (let i = 0; i < 12; i++) {
      if (await page.locator('.face[data-on] .reader[data-open]').count()) return;
      const b = await card.boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(500);
    }
    fail('a card did not open its page');
  };
  await openCard(app);
  // Lounge and Mine are two faces of one cube, and each keeps its own pages: the page played is the one on the face in front.
  const ON = '.face[data-on] ', OFF = '.face:not([data-on]) ';
  const frame = app.frameLocator(ON + 'iframe[title="Low tide, first light"]');
  await frame.locator('h1').waitFor();

  // 1. It plays: the bridge reports time, and the app draws it as a line.
  await app.waitForFunction(() => /scaleX\(0\.[1-9]/.test(document.querySelector('.face[data-on] .line').style.transform), null, { timeout: 8000 });
  if (!seen.some((m) => !m.away && m.tiffin === 'time' && m.d === 8)) fail('no time from the bridge');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/1-front.png` });

  // 2. A page in the sandbox has no origin and cannot reach the web or move the app.
  const inside = await (await app.locator(ON + 'iframe[title="Low tide, first light"]').elementHandle()).contentFrame();
  const probe = await inside.evaluate(async () => {
    const out = { origin: String(self.origin) };
    try { await fetch('https://example.com/'); out.fetch = 'reached'; } catch { out.fetch = 'blocked'; }
    try { top.location.href = 'https://example.com/'; out.top = 'tried'; } catch { out.top = 'blocked'; }
    return out;
  });
  await app.waitForTimeout(300);
  if (probe.origin !== 'null') fail('page has an origin: ' + probe.origin);
  if (probe.fetch !== 'blocked') fail('page reached the web');
  if (!app.url().startsWith(BASE)) fail('page moved the app to ' + app.url());

  // 2b. The face turned away holds its pages (cube.ts), here the same page as the front's: it is loaded, so the turn shows
  //     it, but it does not play behind the cube, and it is not the page told as shown. Nor does a neighbour play. None of
  //     them has loaded yet (the picture): a page is held when it begins, not when its pictures are in.
  const away = await app.locator(OFF + 'iframe[title="Low tide, first light"]').evaluate((f) => ({ hidden: f.getAttribute('aria-hidden'), tab: f.tabIndex, line: f.closest('.face').querySelector('.line').style.transform }));
  // It may run a frame or two before it hears the hold; the front's is past 0.8 s by now.
  const behind = Math.max(0, ...seen.filter((m) => m.away && m.tiffin === 'time').map((m) => m.t));
  if (behind > .2 || !(Number(/scaleX\(([\d.e-]+)\)/.exec(away.line)?.[1]) < .05)) fail(`a page that is not on stage plays (${behind.toFixed(2)} s of it, line ${away.line})`);
  if (away.hidden !== 'true' || away.tab !== -1) fail('the page on the face turned away is told as shown: ' + JSON.stringify(away));

  // 3. It turns to its back at the end, and its link leaves only through the app.
  await frame.locator('.face.back a').waitFor({ state: 'visible', timeout: 12000 });
  await app.waitForTimeout(700); // the turn's fade
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/2-back.png` });
  const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }), frame.locator('.face.back a').click()]);
  if (!seen.some((m) => m.tiffin === 'open' && m.url === 'https://tidesandcurrents.noaa.gov/')) fail('the link did not go through the app');
  if (!(await inside.evaluate(() => location.pathname)).endsWith('/play/first')) fail('the page frame navigated');
  console.log('popup:', popup.url() || '(opening)');

  // 3b. A tap turns the page (owner 12-09: "터치되어야해"): on the back it comes to the front and plays again; on the
  //     front it turns to the back.
  const turned = () => inside.evaluate(() => document.body.classList.contains('turned'));
  await frame.locator('.face.back h2').tap();
  await app.waitForTimeout(400);
  if (await turned()) fail('a tap on the back did not bring the front');
  const t0 = seen.filter((m) => !m.away && m.tiffin === 'time').length;
  await app.waitForTimeout(800);
  if (seen.filter((m) => !m.away && m.tiffin === 'time').length <= t0 + 3) fail('the front came back held, not playing');
  await frame.locator('.face.front h1').tap();
  await app.waitForTimeout(400);
  if (!(await turned())) fail('a tap on the front did not turn it to the back');

  // 4. The app opens on Mine, whose page turns over like a leaf (swipe.ts): an upward drag on the page turns it, and the
  //    next page starts from its front.
  const box = await app.locator(ON + 'iframe[title="Low tide, first light"]').boundingBox();
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sweep = async (from, to) => { await touch('touchStart', ...from); for (let i = 1; i <= 6; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6); await app.waitForTimeout(16); } await touch('touchEnd'); };
  const titled = (t) => app.waitForFunction((t) => document.querySelector('.face[data-on] .info .title')?.textContent === t, t, { timeout: 4000 });
  const mid = [box.x + box.width / 2, box.y + box.height / 2];
  await sweep([mid[0], mid[1] + 200], [mid[0], mid[1] - 200]);
  await titled('Ridge line, last light').catch(() => fail('an upward drag did not turn the page'));
  await app.waitForTimeout(500);
  const ridge = await (await app.locator(ON + 'iframe[title="Ridge line, last light"]').elementHandle()).contentFrame();
  if (await ridge.evaluate(() => document.body.classList.contains('turned'))) fail('the next page came on stage already turned');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/3-turned.png` });

  // 4b. A sweep along the screen turns the cube to the Lounge (reach.ts): the page its face held goes on from its start,
  //     and the page on the face now turned away holds.
  const slot = () => app.evaluate(() => [...document.querySelectorAll('.face')].findIndex((f) => f.hasAttribute('data-on')));
  const was = await slot();
  // In the reader a sideways sweep only folds it back into the gallery: it stays on Mine (reader.ts). The sweep along the line is the gallery's.
  await sweep([mid[0] - 120, mid[1]], [mid[0] + 120, mid[1]]);
  await app.waitForFunction(() => !document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'), null, { timeout: 4000 }).catch(() => fail('a sideways sweep in the reader did not fold it back'));
  if ((await slot()) !== was) fail('a sideways sweep in the reader left Mine');
  await app.waitForTimeout(600);
  await sweep([mid[0] - 120, mid[1]], [mid[0] + 120, mid[1]]);
  await app.waitForFunction((was) => [...document.querySelectorAll('.face')].findIndex((f) => f.hasAttribute('data-on')) !== was, was, { timeout: 4000 }).catch(() => fail('a sweep along the screen did not turn the cube'));
  await titled('Low tide, first light');
  await app.waitForFunction(() => /scaleX\(0\.[1-9]/.test(document.querySelector('.face[data-on] .line').style.transform), null, { timeout: 8000 }).catch(() => fail('the page on the face that came to the front did not go on'));
  const heldAt = () => Math.max(0, ...seen.filter((m) => m.away && m.tiffin === 'time').map((m) => m.t));
  const h0 = heldAt();
  await app.waitForTimeout(600);
  if (heldAt() > h0 + .2) fail(`the page on the face turned away went on playing (${h0.toFixed(2)} s to ${heldAt().toFixed(2)} s)`);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/3b-lounge.png` });

  // 5. Opened by itself, a page is sent to the app.
  const alone = await ctx.newPage();
  await alone.goto(BASE + '/play/weather');
  if (new URL(alone.url()).pathname !== '/') fail('page played on its own at ' + alone.url());
  // 6. A bundled page (src/page/bundle.ts): published, it is in Mine; it plays with its data from the first frame and
  //    its own picture, keeps what the person did through the bridge and the app, takes their feedback, and takes new
  //    data without being made again.
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const HTML = `<!doctype html><html><head></head><body><h1 id=t></h1><img id=i src="assets/dot.png"><p id=s></p><script>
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
  await ctx.unroute(BASE + '/api/feed*'); // the real feed from here: the published page is in it
  await app.goto(BASE + '/?p=' + made.id);
  const bundle = app.frameLocator(ON + `.reader iframe[src^="/play/${made.id}?"]`);
  await bundle.locator('#s').filter({ hasText: 'mine' }).waitFor({ timeout: 15000 });
  if ((await bundle.locator('#t').textContent()) !== 'lakes 3') fail('initial data not in the page');
  const ran = JSON.parse(await bundle.locator('#s').textContent());
  if (JSON.stringify(ran) !== JSON.stringify({ mine: { saved: ['Moraine'] }, f: true, img: 1 })) fail('runtime: ' + JSON.stringify(ran));
  await app.evaluate((id) => fetch(`/api/pages/${id}/data`, { method: 'PATCH', headers: { 'x-tiffin': '1' }, body: JSON.stringify({ lakes: 5 }) }), made.id);
  await app.reload();
  await bundle.locator('#t').filter({ hasText: 'lakes 5' }).waitFor({ timeout: 8000 });
  if (!made.tiffin?.startsWith('tr_')) fail('the page is in no tiffin: ' + JSON.stringify(made));

  // 7. Alignment: a question the curator left on the tiffin (as align does over MCP) is what the agent leans in with;
  //    the person answers in the curtain, and the answer joins that tiffin's alignment.
  const ASK = 'One page that keeps up, or a new page each morning?';
  // The page above sends its feedback each time it plays (checked there), and a person's line after the question answers it:
  // from here the page's feedback is kept out, or the reload races the question (it was gone in 2 runs of 3).
  await ctx.route(new RegExp('^' + BASE + '/api/pages/[^/]+/feedback$'), (r) => r.fulfill({ json: { ok: true } }));
  execSync(`npx wrangler d1 execute DB --local --command "INSERT INTO alignment (track_id, who, text, made_at) VALUES ('${made.tiffin}', 'curator', '${ASK}', 0)"`, { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
  await app.reload();
  await app.waitForFunction((ask) => document.querySelector('.curtain')?.dataset.state === 'peek' && document.querySelector('.curtain').textContent.includes(ask), ASK, { timeout: 12000 })
    .catch(() => fail('the curator did not lean in with its question'));
  await app.locator('.peek-hit').click();
  await app.locator('input[placeholder="Answer"]').fill('One page that keeps up');
  await app.locator('input[placeholder="Answer"]').press('Enter');
  let answered = false;
  for (let i = 0; i < 40 && !answered; i++) {
    const a = await app.evaluate(async (id) => (await fetch(`/api/tiffins/${id}/align`)).json(), made.tiffin);
    answered = a.lines?.some((l) => l.who === 'person' && l.text === 'One page that keeps up');
    if (!answered) await app.waitForTimeout(200);
  }
  if (!answered) fail('the answer did not join the tiffin\'s alignment');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/4-aligned.png` });

  // 5. The home-screen app on an iPhone drawn under the status bar (as in Campsite, IMG_1834/1873): iOS reports an 874 pt
  //    screen as 812 and cuts position:fixed there. The shell is laid out at the screen's height, the rail sits on the real
  //    bottom edge, and only a flat band in the colour of what is on top lies under the status bar.
  const SCREEN = 874, REPORTED = 812;
  const home = await browser.newContext({ viewport: { width: 402, height: REPORTED }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await fixtures(home);
  const ph = await home.newPage();
  await ph.addInitScript((h) => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(screen, 'height', { get: () => h }); Object.defineProperty(screen, 'width', { get: () => 402 });
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.vp-probe{height:62px!important}.status-strip{height:62px!important}'; document.head.append(s); });
  }, SCREEN);
  await ph.goto(BASE + '/');
  await ph.locator(ON + '.gallery .card').first().waitFor(); await ph.waitForTimeout(400);
  // The gallery stands on the deep ground, not a page's colour; the band under the status bar follows what is on top.
  const floor = await ph.evaluate(() => ({ h: document.querySelector('.status-strip').getBoundingClientRect().height, bg: getComputedStyle(document.querySelector('.status-strip')).backgroundColor, page: getComputedStyle(document.body).backgroundColor }));
  if (floor.bg !== floor.page) fail('the band under the status bar is not the gallery ground: ' + JSON.stringify(floor));
  await openCard(ph); await ph.locator(ON + '.reader[data-open] .rail').waitFor(); await ph.waitForTimeout(600);
  const shell = await ph.evaluate(() => ({ mode: document.documentElement.dataset.shell, pos: [document.documentElement, document.body, document.querySelector('.app')].map((e) => getComputedStyle(e).position), h: document.querySelector('.app').getBoundingClientRect().height }));
  if (shell.mode !== 'screen' || shell.pos.includes('fixed')) fail('the home-screen shell is still fixed: ' + JSON.stringify(shell));
  if (Math.abs(shell.h - SCREEN) > 1) fail(`the shell is not the screen's height (${shell.h})`);
  // The app opens on Mine's gallery, where the tiffins' rail sits on the bottom edge; the page opened over it fills the screen.
  const foot = await ph.locator(ON + '.tiffins').boundingBox(), full = await ph.locator(ON + '.reader').boundingBox();
  if (SCREEN - (foot.y + foot.height) > 40) fail(`an empty band under the tiffins' rail (${SCREEN - (foot.y + foot.height)} pt)`);
  if (Math.abs(full.height - SCREEN) > 1) fail(`the reader is not the screen's height (${full.height})`);
  if (await ph.evaluate(() => window.scrollY) !== 0) fail('the home-screen page scrolled');
  const band = () => ph.evaluate(() => { const s = document.querySelector('.status-strip'), r = s.getBoundingClientRect(); return { h: r.height, w: r.width, bg: getComputedStyle(s).backgroundColor, page: getComputedStyle(document.body).backgroundColor }; });
  // The page's own colour (the fixtures' #36414F), which the band takes from the page on the face in front.
  const b1 = await band();
  if (b1.h !== 62 || b1.w !== 402 || b1.bg !== b1.page || b1.bg !== 'rgb(54, 65, 79)') fail('no flat band in the page colour under the status bar: ' + JSON.stringify(b1));
  await ph.getByRole('button', { name: 'Talk to your tiffin agent' }).click(); await ph.waitForTimeout(600);
  const b2 = await band();
  if (b2.bg !== 'rgb(25, 25, 27)') fail('under an open curtain the band is not the curtain colour: ' + JSON.stringify(b2));
  if (process.env.SHOTS) await ph.screenshot({ path: `${process.env.SHOTS}/5-home-screen.png` });
  console.log('e2e ok', JSON.stringify(probe));
} finally {
  await browser.close();
  // npx starts wrangler, which starts workerd: end the whole group, or the run never exits.
  process.kill(-dev.pid, 'SIGTERM');
}
