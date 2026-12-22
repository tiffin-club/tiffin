// One page loaded at rest, a drag put back when the finger is taken away, no selection on the stage (#570), in a real browser.
//   node tests/single-mount.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// Held where pages stand now (docs/INTERACTION_SPEC.md §1): on the Lounge, the card on screen plays and the next tiffin down waits held
// (web/src/inplace.ts), every other card is a picture; in Focus, one page, and a second only while a sweep from the edge turns.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8800, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
/** A fault of the app's own, found by a check here and reported, that a change to a script cannot mend. Its check is asked whole each time
 * and said aloud; once the app is mended the script fails here, until the check is a plain `fail` again and its line is gone. */
const KNOWN = {
  LOUNGE_CANCEL: 'the Lounge takes a cancelled finger for one let go (Leaves.tsx onPointerCancel={up})',
  KEYS_LEFT: 'the card\'s page keeps the keyboard after Focus turns away from it, and what it hands up is dropped (Pages.tsx, e.source !== win()): Ctrl+arrows and Escape are dead',
  STAGE_MARK: 'a page back in its card is never told it left Focus (Pages.tsx giveBack), so it plays on as if in Focus, held or not',
};
const knownFault = (id, broke, m) => { if (!broke) fail(`${id} is mended: make its check a plain one and take it off KNOWN`); console.log(`KNOWN FAULT ${id}: ${m}. ${KNOWN[id]}`); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const WORDS = '<p>The tide goes out twice a day, and the ferry waits for it, a long line a finger can press and drag across.</p>'.repeat(12);
const PAGES = {
  heavy: ['Its own loop', '<body style="margin:0;background:#3a1d1d;height:100vh"><script>window.__frames=0;(function l(){window.__frames++;requestAnimationFrame(l)})();</script></body>'],
  words: ['A long read', `<body style="margin:0;padding:80px 24px;background:#f4efe6;color:#222;font:18px/1.5 Georgia">${WORDS}</body>`],
  plain: ['Plain', '<body style="margin:0;background:#26304a;height:100vh"></body>'],
};
/** The Lounge's card on screen and the page playing in it; the page in Focus, the card's own frame grown into it or Focus's own; all that Focus has loaded. */
const LEAF = '.face[data-face="lounge"][data-on] .leaves[data-way="down"] > .leaf[data-rel="0"] .leaves[data-way="across"] > .leaf[data-rel="0"] ';
const LIVE = LEAF + '.card-live', FOCUSED = '.player-stage iframe[aria-hidden="false"], .card-live[data-focus]', LOADED = '.player-stage iframe, .card-live[data-focus]';
const browser = await chromium.launch();
/** How long a page has to be back at rest: a slide its 360 ms, paper as slow as its way is long, at most 900 (fold.ts settleMs). */
const BACK = { push: 450, paper: 1000 };
const told = {};
try {
  await up();
  for (const turn of ['push', 'paper']) {
    const at = `${turn}: `, bad = (m) => fail(at + m);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
    await ctx.addInitScript((t) => localStorage.setItem('tiffin.turn', t), turn);
    await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(PAGES).map(([id, [title]]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
    await ctx.route(new RegExp('^' + BASE + '/play/(heavy|words|plain)(\\?.*)?$'), (r) => {
      const id = new URL(r.request().url()).pathname.slice(6);
      return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
    });
    const app = await ctx.newPage();
    await app.goto(BASE + '/');
    await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 10000 }).catch(() => bad('the Lounge does not open on a card playing its page in place'));
    await app.waitForTimeout(1500);
    const cdp = await ctx.newCDPSession(app);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] });
    /** A finger down and moved, still held. */
    const pull = async (from, to) => { await touch('touchStart', ...from); for (let i = 1; i <= 8; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await app.waitForTimeout(16); } };
    const shot = (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${turn}-${n}.png` });
    const inFocus = () => new URL(app.url()).searchParams.get('p');
    const loaded = () => app.evaluate((q) => [...document.querySelectorAll(q)].map((f) => f.title), LOADED);
    const one = (when) => app.waitForFunction((q) => document.querySelectorAll(q).length === 1, LOADED, { timeout: 2000 }).catch(async () => bad(`${when} these stay loaded: ${await loaded()}`));
    /** Where the page in Focus stands: slid (its transform), or folded (what of its leaf still lies flat). */
    const pose = () => app.evaluate((q) => { const c = getComputedStyle(document.querySelector(q)); return `${c.transform} ${c.clipPath}`; }, FOCUSED);
    const cards = () => app.evaluate(() => [...document.querySelectorAll('.card-live')].map((f) => { const leaf = f.closest('.leaf'), row = leaf.parentElement.closest('.leaf'); return `${new URL(f.src).pathname.slice(6)} ${row.dataset.rel},${leaf.dataset.rel}`; }).sort());
    const cardOn = () => app.evaluate((q) => document.querySelector(q)?.dataset.page, LEAF + '.card');
    const enter = async (id) => {
      await touch('touchStart', 195, 422); await app.waitForTimeout(700); await touch('touchEnd');
      await app.waitForFunction((id) => document.querySelector('.app').hasAttribute('data-focus') && new URL(location.href).searchParams.get('p') === id, id, { timeout: 2000 }).catch(() => bad(`a slow press on its card did not play ${id} in Focus: ${app.url()}`));
      await app.waitForTimeout(600);
    };
    const leave = async () => { await app.keyboard.press('Escape'); await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => bad('Escape did not lead out of Focus')); await app.waitForTimeout(500); };
    /** How many frames of its own loop a page got in half a second. */
    const runs = async (f) => { const a = await f.evaluate(() => window.__frames); await app.waitForTimeout(500); return (await f.evaluate(() => window.__frames)) - a; };

    // 1. At rest on the Lounge two pages are loaded, the card's on screen and the next tiffin's down, and only the first runs.
    const rest0 = await cards();
    if (rest0.join() !== 'heavy 0,0,heavy 1,0') bad('at rest on the Lounge these are loaded: ' + rest0.join(' | '));
    if ((await loaded()).length) bad('a page is loaded in Focus\'s place, out of Focus: ' + (await loaded()));
    const waiting = await (await app.locator('.leaves[data-way="down"] > .leaf[data-rel="1"] .card-live').elementHandle()).contentFrame();
    const playing = await (await app.locator(LIVE).elementHandle()).contentFrame();
    const [ran, waited] = await Promise.all([runs(playing), runs(waiting)]);
    if (ran < 10) bad(`the page on screen does not play (${ran} frames)`);
    if (waited) bad(`the page waiting its turn plays (${waited} frames)`);
    await shot('1-lounge-at-rest');
    // In Focus one page is loaded; a sweep from the edge loads the next under the finger; once the turn has settled, one again.
    await enter('heavy');
    if ((await loaded()).join() !== 'Its own loop') bad('at rest in Focus these are loaded: ' + (await loaded()));
    if (await runs(waiting)) bad('a page of the Lounge plays behind Focus');
    const rest = await pose();
    // The page is tapped, as a page played is: it has the keys now.
    await touch('touchStart', 195, 300); await app.waitForTimeout(60); await touch('touchEnd'); await app.waitForTimeout(300);
    if (!(await app.evaluate((q) => document.activeElement === document.querySelector(q), FOCUSED))) bad('the page tapped did not take the keys (the test is wrong)');
    await pull([386, 420], [186, 420]);
    await app.waitForTimeout(200);
    const held = await loaded();
    await shot('2-mount-during-turn');
    if (held.length !== 2 || !held.includes('A long read')) bad('mid-drag these are loaded: ' + held);
    if ((await pose()) === rest) bad('the page does not follow the finger from the edge');
    await touch('touchEnd');
    await app.waitForFunction(() => new URL(location.href).searchParams.get('p') === 'words', null, { timeout: 2000 }).catch(() => bad('the sweep from the edge did not turn the page: ' + app.url()));
    await one('after the turn');
    if ((await loaded()).join() !== 'A long read') bad('after the turn this is loaded: ' + (await loaded()));
    await app.waitForTimeout(BACK[turn]);

    // 2. A finger taken away mid-drag (touchcancel) is put back, never turned, whichever way it went.
    const still = await pose();
    for (const [from, to] of [[4, 244], [386, 146]]) {
      await pull([from, 420], [to, 420]);
      const away = await loaded();
      await touch('touchCancel');
      if (away.length !== 2) bad(`the drag from ${from} never took the page (the test is wrong)`);
      await app.waitForTimeout(BACK[turn]);
      if (inFocus() !== 'words') bad('a cancelled drag turned the page: ' + app.url());
      if ((await pose()) !== still) bad(`${BACK[turn]} ms after the cancel the page still stands at ${await pose()}, not ${still}`);
      await one('after the cancel');
    }
    await shot('3-after-cancel');

    // 3. The page in Focus says a drag, as a page before Focus's rule would, and never a release: the app does not move for it.
    const frame = async () => (await app.locator(FOCUSED).elementHandle()).contentFrame();
    await (await frame()).evaluate(() => { parent.postMessage({ tiffin: 'drag', dy: -260 }, '*'); parent.postMessage({ tiffin: 'drag', dx: -260 }, '*'); });
    for (const ms of [120, 850]) {
      await app.waitForTimeout(ms);
      if ((await pose()) !== still || inFocus() !== 'words' || (await loaded()).length !== 1) bad(`a drag the page only said moved the app: ${await pose()} on ${app.url()}, loaded ${await loaded()}`);
    }

    // 4. A key turns too: the page it goes to is loaded, and after the turn one page is. First with the keys where the person's last tap
    //    left them, in a page turned away from since; then from the app's own window.
    await app.keyboard.press('Control+ArrowRight');
    await app.waitForTimeout(1500);
    knownFault('KEYS_LEFT', inFocus() === 'words', `${at}Ctrl+→ after a turn away from a page that had been tapped stays on ${inFocus()}`);
    await app.evaluate(() => document.activeElement?.blur?.());
    await app.keyboard.press('Control+ArrowRight');
    await app.waitForFunction(() => new URL(location.href).searchParams.get('p') === 'plain', null, { timeout: 2000 }).catch(() => bad('the key did not turn: ' + app.url()));
    await one('after the key');
    if ((await loaded()).join() !== 'Plain') bad('after the key this is loaded: ' + (await loaded()));
    await leave();

    // 5. The words on the stage are not selected by a press and drag, on their card or in Focus; the mark of the stage goes in Focus and is back out of it.
    if ((await cardOn()) !== 'heavy') bad('Focus closed on the card of ' + (await cardOn()));
    await pull([320, 422], [80, 422]); await touch('touchEnd');
    await app.waitForFunction((q) => document.querySelector(q)?.dataset.page === 'words', LEAF + '.card', { timeout: 4000 }).catch(() => bad('a swipe did not bring the long read\'s card'));
    await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 5000 });
    await app.waitForTimeout(600);
    const words = await (await app.locator(LIVE).elementHandle()).contentFrame();
    // A press and drag across the words, and back to where it began before it is let go: it turns nothing.
    const drag = async () => {
      await app.mouse.move(40, 160); await app.mouse.down(); await app.mouse.move(300, 300, { steps: 8 });
      const far = await words.evaluate(() => getSelection().toString()) + await app.evaluate(() => getSelection().toString());
      await app.mouse.move(40, 160, { steps: 8 }); await app.waitForTimeout(100); await app.mouse.move(41, 160); await app.mouse.move(40, 160); await app.mouse.move(41, 160); await app.mouse.up();
      return far + await words.evaluate(() => getSelection().toString()) + await app.evaluate(() => getSelection().toString());
    };
    const marked = () => words.evaluate(() => document.documentElement.hasAttribute('data-tf-stage'));
    const picked = await drag();
    await shot('4-selection-gesture');
    if (picked) bad('the stage selected: ' + picked.slice(0, 30));
    if (!(await marked())) bad('the page is not marked as on the stage');
    await app.waitForTimeout(BACK[turn]);
    if ((await cardOn()) !== 'words') bad('the press and drag turned the Lounge (the test is wrong)');
    await enter('words');
    if (await marked()) bad('in Focus the page is still marked as on the stage');
    const heard = await words.evaluate(() => { window.__m = 0; addEventListener('mousemove', () => { window.__m++; }, true); return true; });
    const inside = await drag();
    await shot('5-focus-selection');
    if (heard && !(await words.evaluate(() => window.__m))) bad('the drag in Focus never reached the page (the test is wrong)');
    if (inside) bad('in Focus the words were selected: ' + inside.slice(0, 30));
    await leave();
    if (await words.evaluate(() => getSelection().toString())) bad('out of Focus the selection stays');
    knownFault('STAGE_MARK', !(await marked()), at + 'out of Focus the page is not on the stage again');

    // 6. A finger taken away mid-drag on the Lounge is put back too, never turned.
    await pull([320, 422], [80, 422]);
    await touch('touchCancel');
    await app.waitForTimeout(1200);
    knownFault('LOUNGE_CANCEL', (await cardOn()) !== 'words', `${at}a cancelled drag turned the Lounge to ${await cardOn()}`);
    told[turn] = { held, picked, inFocus: inside };
    await ctx.close();
  }
  console.log('single-mount e2e ok', JSON.stringify(told));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
