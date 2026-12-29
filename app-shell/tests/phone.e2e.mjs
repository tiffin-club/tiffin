// What of the phone a page may have, in a real browser: build the app, run the worker (wrangler dev), drive it with Playwright and real touch.
//   node tests/phone.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// A frame with no origin is given none of it, so the app holds it for the page played in Focus (web/src/phone.ts). The screen
// lock and the clipboard are Chromium's own; what a pulse feels like is not seen here. How a real iPhone behaves is not seen here.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8812, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors " + BASE;
const GRID = '.face[data-face="lounge"][data-on] .work[data-plays] .card-live[data-drawn]', LIVE = ':is(.reel .leaf[data-rel="0"] .card-live:not(.card-hole), .card-live[data-lent="0"])', TAKEN = '.card-live[data-focus]', OWN = '.player-stage iframe[aria-hidden="false"]';
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

async function phone(sheet = 'sent') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, permissions: ['screen-wake-lock', 'clipboard-read', 'clipboard-write', 'geolocation', 'camera', 'microphone'], geolocation: { latitude: 37.77493, longitude: -122.41942, accuracy: 6 }, colorScheme: 'dark' });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  // This browser has no share sheet: a stand-in for it, which wants a tap and a picture as the real one does, and answers `sheet`.
  await ctx.addInitScript((sheet) => {
    window.__shared = []; window.__felt = [];
    Navigator.prototype.vibrate = (p) => { window.__felt.push(p); return true; };
    navigator.canShare = () => window === top;
    navigator.share = async (w) => {
      if (window !== top || !navigator.userActivation.isActive) throw new DOMException('no tap', 'NotAllowedError');
      window.__shared.push({ ...w, files: await Promise.all((w.files ?? []).map(async (f) => [f.name, f.type, (await createImageBitmap(f)).width])) });
      if (sheet === 'closed') throw new DOMException('closed', 'AbortError');
    };
  }, sheet);
  // Every lock the app's own window takes, as the browser gives it.
  await ctx.addInitScript(() => {
    if (window !== top) return;
    // Every camera and microphone it was given.
    const media = navigator.mediaDevices, gives = media.getUserMedia.bind(media); window.__tracks = [];
    media.getUserMedia = async (what) => { const s = await gives(what); window.__tracks.push(...s.getTracks()); return s; };
    // And every watch of where the person is that it holds.
    const g = navigator.geolocation, watch = g.watchPosition.bind(g), clear = g.clearWatch.bind(g); window.__watches = new Set();
    g.watchPosition = (...a) => { const id = watch(...a); window.__watches.add(id); return id; }; g.clearWatch = (id) => { window.__watches.delete(id); clear(id); };
    const ask = navigator.wakeLock.request.bind(navigator.wakeLock); window.__locks = [];
    navigator.wakeLock.request = async (t) => { const l = await ask(t); window.__locks.push(l); return l; };
  });
  let quiet = false;
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: [['pg_dev', 'What the phone has'], ['pg_none', 'Asks for nothing']].map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#14261F', likes: 0, changed: 1798175970607 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/pg_(dev|none)(\\?.*)?$'), (r) => r.fulfill({
    body: readFileSync(new URL('./fixtures/pages/phone.html', import.meta.url), 'utf8').replace('<head>', () => `<head><script>${BRIDGE}</script>`).replace("if (tiffin.supports('wakeLock'))", (m) => (quiet ? 'if (false)' : m)),
    headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX },
  }));
  const app = await ctx.newPage(), cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const hold = async (x, y, ms) => { await touch('touchStart', x, y); await app.waitForTimeout(ms); await touch('touchEnd'); };
  const frame = async (q) => { await app.locator(q).first().waitFor({ timeout: 10000 }); return (await app.locator(q).first().elementHandle()).contentFrame(); };
  return {
    ctx, app, tap: (x, y) => hold(x, y, 60),
    /** A finger on one of the page's or the app's own buttons. */
    async press(f, q) { const b = await (await f.locator(q).elementHandle()).boundingBox(); await hold(b.x + b.width / 2, b.y + b.height / 2, 60); await app.waitForTimeout(350); },
    /** From its next load on, the page asks for no lock. */
    quiet() { quiet = true; },
    /** From the Lounge's reel, by the slow press: Focus takes the work's own frame. */
    async card() {
      await app.goto(BASE + '/'); await app.locator(GRID).waitFor({ timeout: 10000 }); await app.locator('.lead-play').click(); await app.waitForTimeout(600); await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 10000 });
      const f = await frame(LIVE); if (await on(app)) fail('a page in its card kept the screen on');
      await hold(195, 422, 1000); await app.locator(TAKEN).waitFor({ timeout: 3000 }).catch(() => fail('Focus did not take the card\'s frame'));
      await app.waitForTimeout(700); return f;
    },
    /** By its link: Focus's own frame. */
    async link(id) { await app.goto(`${BASE}/?p=${id}`); const f = await frame(OWN); await f.locator('#lamp').waitFor(); await app.waitForTimeout(1200); return f; },
  };
}
/** How many screen locks the app holds now, by the browser's own word. */
const on = (app) => app.evaluate(() => window.__locks.filter((l) => !l.released).length);
const shot = async (app, name) => { if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

try {
  await up();
  const held = async () => {
  for (const way of ['card', 'link']) {
    const p = await phone(), f = await p[way]('pg_dev'), is = async (n, when) => { const got = await on(p.app); if (got !== n) fail(`${way}: ${got} screen locks ${when}, not ${n}`); };
    // 1. The page is told what is there; the lock it asked for before Focus is real in it.
    const has = await f.evaluate(() => window.__has);
    if (!has.wakeLock || !has.sensors || !has.share || !has.clipboard || !has.geolocation || !has.camera || !has.microphone || has.bluetooth) fail(`${way}: the page was told ${JSON.stringify(has)}`);
    await is(1, 'in Focus'); await shot(p.app, `${way}-1-kept-on`);
    // 2. Under the pause menu there is none, and it comes back by itself. In the reel the work's hands have no menu: one press leaves them.
    if (way === 'link') {
      await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await is(0, 'under the pause menu');
      await p.app.keyboard.press('Enter'); await p.app.locator('.pause').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(400); await is(1, 'after the pause');
      if (await f.evaluate(() => window.__lock.released)) fail(`${way}: the page's own lock did not outlive a pause`);
    }
    // 3. The phone lets it go: the page hears so, and may ask again.
    await p.app.evaluate(() => window.__locks.at(-1).release()); await p.app.waitForTimeout(100);
    if (!(await f.evaluate(() => window.__lock.released))) fail(`${way}: the page was not told its lock was let go`);
    await f.evaluate(() => navigator.wakeLock.request('screen')); await p.app.waitForTimeout(200); await is(1, 'asked for again');
    // 4. Restart is a new document: one lock, its own.
    if (way === 'link') {
      await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await p.app.locator('.pause-again').click();
      await p.app.waitForTimeout(1800); await is(1, 'after a restart');
    }
    // 5. Left, none.
    await p.app.keyboard.press('Escape'); if (way === 'link') { await p.app.locator('.pause').waitFor({ timeout: 2000 }); await p.app.locator('.pause-leave').click(); }
    await p.app.locator('.app:not([data-focus])').waitFor({ timeout: 3000 }); await p.app.waitForTimeout(600); await is(0, 'after leaving');
    await p.ctx.close();
  }
  };
  const anew = async () => {
  // 6. A page that loads itself again without asking keeps nothing on, and a link's sheet over it takes the lock till it is closed.
  {
    const p = await phone(), f = await p.link('pg_dev');
    await p.app.evaluate(() => { window.open = () => null; });   // as a phone that lets nothing open by itself
    await f.evaluate(() => parent.postMessage({ tiffin: 'open', url: 'https://example.com/' }, '*')); await p.app.locator('.out').waitFor({ timeout: 3000 }).catch(() => fail('no link sheet'));
    await p.app.waitForTimeout(200); if (await on(p.app) !== 0) fail('a lock was held under the link\'s sheet');
    await p.app.keyboard.press('Escape'); await p.app.locator('.out').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(300); if (await on(p.app) !== 1) fail('no lock after the link\'s sheet');
    p.quiet(); await f.evaluate(() => { location.reload(); }).catch(() => {}); await p.app.waitForTimeout(1500); if (await on(p.app) !== 0) fail('a page loaded again kept the lock of the one before');
    await p.ctx.close();
  }
  };
  const felt = async () => {
  // 7. A buzz is the app's to play, held short, and it stops as the menu opens; the frame's own never sounds.
  {
    const p = await phone(), f = await p.link('pg_dev'); await p.app.evaluate(() => { window.__felt.length = 0; });
    if (await f.evaluate(() => navigator.vibrate([900, 900, 50])) !== true) fail('the page was told it could not vibrate');
    await p.app.waitForTimeout(100); await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await f.evaluate(() => navigator.vibrate(50)); await p.app.waitForTimeout(100);
    const felt = JSON.stringify([await p.app.evaluate(() => window.__felt), await f.evaluate(() => window.__felt)]);
    if (felt !== '[[[200,900,50],[0]],[]]') fail(`the hand felt ${felt}`);
    await p.ctx.close();
  }
  };
  const given = async () => {
  // 8. A score card drawn in the tap goes to the share sheet as a picture with the page's own link; a copy reaches the clipboard; a closed sheet is said.
  for (const [sheet, answer] of [['sent', 'share done'], ['closed', 'share AbortError']]) {
    const p = await phone(sheet), f = await p.link('pg_dev');
    const press = async (id) => { const b = await (await f.locator(id).elementHandle()).boundingBox(); await p.tap(b.x + b.width / 2, b.y + b.height / 2); await p.app.waitForTimeout(500); return f.evaluate(() => window.__said); };
    if (await press('#share') !== answer) fail(`share, ${sheet}: the page heard ${await f.evaluate(() => window.__said)}`);
    const got = JSON.stringify(await p.app.evaluate(() => window.__shared)), want = JSON.stringify([{ title: 'Score', text: '42', url: `${BASE}/?p=pg_dev`, files: [['score.png', 'image/png', 1080]] }]);
    if (got !== want) fail(`the share sheet was given ${got}`);
    if (sheet === 'sent') {
      if (await press('#copy') !== 'copy done' || await p.app.evaluate(() => navigator.clipboard.readText()) !== '42 points') fail(`copy: the page heard ${await f.evaluate(() => window.__said)}`);
      await shot(p.app, 'link-2-shared');
      // Without a tap the page gets neither. (Playwright's own evaluate counts as a tap for 5 s, so the page asks after them.)
      await f.evaluate(() => setTimeout(() => Promise.all([navigator.share({ text: 'x' }), navigator.clipboard.writeText('x')].map((q) => q.then(() => 'done', (e) => e.name))).then((r) => { window.__no = r; }), 5300));
      await p.app.waitForTimeout(5700); const no = await f.evaluate(() => window.__no);
      if (String(no) !== 'NotAllowedError,NotAllowedError') fail(`with no tap the page heard ${no}`);
    }
    await p.ctx.close();
  }
  };
  // 9. Where the person is: asked by the app for this page, lit while it has it, gone under a menu, taken back by a tap.
  const where = async () => {
    const p = await phone(), at = (f) => f.evaluate(() => window.__at), watches = () => p.app.evaluate(() => window.__watches.size), ask = p.app.locator('.phone-ask'), lit = p.app.locator('.phone-lit button');
    let f = await p.link('pg_dev'); if (await ask.count()) fail('the page was asked for before it asked');
    await p.press(f, '#near'); await ask.waitFor({ timeout: 2000 }); await shot(p.app, 'where-1-asked');
    if (await watches()) fail('the phone was asked where it is before the person');
    // A finger still playing the page is no yes.
    await p.app.reload(); f = await p.link('pg_dev'); await f.evaluate(() => document.getElementById('near').click()); await ask.waitFor({ timeout: 2000 }); await p.app.waitForTimeout(100);
    await p.app.evaluate(() => { for (let i = 0; i < 10; i++) document.querySelector(i % 2 ? '.phone-ask .pf-cancel' : '.phone-ask .pf-yes').click(); }); if (!(await ask.count()) || await watches()) fail('a press as the ask came up answered it');
    const words = (await ask.innerText()).replace(/\s+/g, ' ').trim(); if (words !== 'What the phone has wants to know roughly where you are Within about a kilometer. Not now Allow') fail(`the ask says "${words}"`);
    await p.app.waitForTimeout(700); await p.press(p.app, '.phone-ask .pf-yes'); await p.app.waitForTimeout(400);
    if (await ask.count() || await watches() !== 1 || JSON.stringify(await at(f)) !== '[[37.77,-122.42,1000]]') fail(`after a yes the page has ${JSON.stringify(await at(f))}`);
    if (await lit.count() !== 1) fail('nothing says that the page knows where the person is'); await shot(p.app, 'where-2-lit');
    await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); if (await watches() || await lit.count()) fail('the phone was still asked under the pause menu');
    if (await p.app.locator('.phone-ask').count()) fail('the ask is still there');
    await p.app.keyboard.press('Enter'); await p.app.locator('.pause').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(400); if (await watches() !== 1) fail('it did not go on after the pause');
    // The very spot is asked for on its own, and one Escape is a no to it and to nothing else.
    await p.press(f, '#exact'); await ask.waitFor({ timeout: 2000 }); await p.app.waitForTimeout(700); await shot(p.app, 'where-3-exact'); await p.app.keyboard.press('Escape'); await ask.waitFor({ state: 'detached', timeout: 2000 }); await p.app.waitForTimeout(200);
    if ((await at(f)).at(-1) !== 1 || await p.app.locator('.pause').count() || await watches() !== 1) fail('Escape did not say no to the ask alone');
    // The yes is kept for this page on this device; taken back, it is asked again.
    f = await p.link('pg_dev'); await p.press(f, '#near'); if (await ask.count() || await watches() !== 1) fail('a yes was not kept');
    await p.press(p.app, '.phone-lit button'); if (await watches() || (await at(f)).at(-1) !== 1 || await p.app.locator('.phone-lit button[data-no]').count() !== 1) fail('a tap on the mark did not take it back, and strike it through'); await shot(p.app, 'where-6-off');
    await p.press(p.app, '.phone-lit button'); await ask.waitFor({ timeout: 2000 }).catch(() => fail('the mark struck through did not ask again')); await p.app.waitForTimeout(700); await p.press(p.app, '.phone-ask .pf-cancel');
    f = await p.link('pg_dev'); await p.press(f, '#near'); await ask.waitFor({ timeout: 2000 }).catch(() => fail('what was taken back was not asked again'));
    f = await p.link('pg_none'); if (await ask.count()) fail('the ask outlived its page');
    // As it looks by day, and with the app's marks called up beside it.
    if (process.env.SHOTS) {
      await p.app.evaluate(() => localStorage.setItem('tiffin.look', 'light')); f = await p.link('pg_dev'); await p.press(f, '#near'); await ask.waitFor(); await p.app.waitForTimeout(700); await shot(p.app, 'where-4-light');
      await p.press(p.app, '.phone-ask .pf-yes'); await p.app.locator('.focus-more').click({ force: true }); await p.app.waitForTimeout(500); await shot(p.app, 'where-5-beside');
    }
    await p.ctx.close();
  };
  // 10. The camera and the microphone: each asked for, lit while on, off under a menu and as the page is left; the frame has neither itself.
  const sensed = async () => {
    const p = await phone(), ask = p.app.locator('.phone-ask'), lit = p.app.locator('.phone-lit button'), f = await p.link('pg_dev');
    const live = () => p.app.evaluate(() => window.__tracks.filter((t) => t.readyState === 'live').map((t) => t.kind).sort().join()), is = async (want, when) => { const got = await live(); if (got !== want) fail(`${when}: "${got}" is on, not "${want}"`); };
    /** The page's own video draws something, and something else a moment later. */
    const moves = () => f.evaluate(async () => { const v = document.getElementById('seen'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 64; c.height = 48; const take = () => { x.drawImage(v, 0, 0, 64, 48); return x.getImageData(0, 0, 64, 48).data.join(); }; const a = take(); await new Promise((r) => setTimeout(r, 700)); return v.videoWidth + (a === take() ? ' still' : ' moves'); });
    const own = await f.evaluate(() => MediaDevices.prototype.getUserMedia.call(navigator.mediaDevices, { video: true, audio: true }).then(() => 'given', (e) => e.name)); if (own === 'given') fail('the frame has the camera itself');
    await p.press(f, '#see'); await ask.waitFor({ timeout: 2000 }); await is('', 'before the person said so'); await p.app.waitForTimeout(700); await shot(p.app, 'sense-1-camera');
    await p.press(p.app, '.phone-ask .pf-yes'); await p.app.waitForTimeout(700); await is('video', 'after a yes to the camera'); if (await moves() !== '640 moves') fail(`the page sees: ${await moves()}`);
    await p.press(f, '#hear'); await ask.waitFor({ timeout: 2000 }); await p.app.waitForTimeout(700); await shot(p.app, 'sense-2-mic'); await is('video', 'while the microphone is asked for');
    await p.press(p.app, '.phone-ask .pf-yes'); await p.app.waitForTimeout(1800); await is('audio,video', 'after a yes to the microphone');
    const heard = await f.evaluate(() => [Object.keys(window.__heard).sort().join(), window.__heard.bands.length, window.__loud]); if (heard[0] !== 'bands,level' || heard[1] !== 32 || !(heard[2] > 0)) fail(`the page hears ${JSON.stringify(heard)}`);
    if (await lit.count() !== 2) fail('two are on and the app does not say so'); await shot(p.app, 'sense-3-lit');
    await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await is('', 'under the pause menu');
    await p.app.keyboard.press('Enter'); await p.app.locator('.pause').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(900); await is('audio,video', 'after the pause'); if (await moves() !== '640 moves') fail('the page\'s own stream did not go on after the pause');
    await p.press(p.app, '.phone-lit button[aria-label="Stop camera"]'); await is('audio', 'after a tap on the camera\'s mark'); if (await f.evaluate(() => window.__track.readyState) !== 'ended') fail('the page was not told its camera was taken back');
    await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await p.app.locator('.pause-leave').click(); await p.app.waitForTimeout(600); await is('', 'after leaving');
    await p.ctx.close();
  };
  // Each on a phone of its own, three at a time.
  await Promise.all([held(), where(), given().then(felt).then(anew).then(sensed)]);
  console.log('phone e2e ok');
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
