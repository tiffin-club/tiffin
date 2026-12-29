// The Lounge as it is used, at four sizes, dark and light: a grid with nothing of the app's over a work and one work playing
// where the person has scrolled to; a tap that opens the reel, the work over the whole screen and the next a swipe up; a slow
// press there that takes that very page into Focus; and the way back, one level at a time, to the grid on the work left.
//   node tests/lounge-feed.e2e.mjs [dist] [--shots=dir]
// It serves the built app (vite build) and light fixture pages from the test itself.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const DIST = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('../dist', import.meta.url)), SHOTS = arg('shots', '');
const BASE = 'https://lounge.test', SLOW_MS = 200;
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const HUES = [205, 28, 150, 330, 262, 90, 0], IDS = HUES.map((_, i) => `pg_feed00000000${i}`);
const cover = (i) => `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="844"><rect width="390" height="844" fill="hsl(${HUES[i]} 55% 34%)"/><circle cx="195" cy="380" r="130" fill="hsl(${HUES[i]} 80% 72%)"/><rect y="640" width="390" height="204" fill="hsl(${HUES[i]} 60% 18%)"/></svg>`;
const page = (i) => `<!doctype html><html><head><script>${BRIDGE}</script><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;overflow:hidden;background:hsl(${HUES[i]} 55% 34%)}canvas{display:block}</style></head><body><canvas></canvas><script>
var c=document.querySelector('canvas'),x=c.getContext('2d'),n=0;function f(){n++;var w=c.width=innerWidth,h=c.height=innerHeight,u=Math.min(w,h);x.fillStyle='hsl(${HUES[i]} 55% 34%)';x.fillRect(0,0,w,h);x.fillStyle='hsl(${HUES[i]} 60% 18%)';x.fillRect(0,h*.76,w,h);
for(var k=0;k<(w>h?5:2);k++){x.fillStyle='hsl(${HUES[i]} 80% '+(72-k*7)+'%)';x.beginPath();x.arc(w*(k+.5)/(w>h?5:2),h*.45+Math.sin(n/40+k)*u*.03,u*.13,0,7);x.fill()}
parent.postMessage({frames:n,page:${i}},'*');requestAnimationFrame(f)}requestAnimationFrame(f);</script></body></html>`;
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const faults = [], browser = await chromium.launch();
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

/** Points of the works in sight, under the header, that something other than the work itself covers. */
const covered = (app) => app.evaluate(() => {
  const out = [], head = Math.max(...[...document.querySelectorAll('.header > :not(.tabs)')].map((e) => e.getBoundingClientRect().bottom));
  let n = 0;
  for (const s of document.querySelectorAll('.slot')) {
    const r = s.getBoundingClientRect(), top = Math.max(r.top, head + 8), low = Math.min(r.bottom, innerHeight);
    for (let y = top + 2; y < low - 2; y += 12) for (let x = r.left + 2; x < r.right - 2; x += 12) {
      // A corner is round: the ground shows there.
      if (Math.min(x - r.left, r.right - x) < 16 && Math.min(y - r.top, r.bottom - y) < 16) continue;
      n++; const e = document.elementFromPoint(x, y);
      // The two places lie over the works at the foot, by design.
      if (e?.closest('.tabs')) continue;
      if (!s.contains(e)) out.push(`${e?.className || e?.tagName} at ${Math.round(x)},${Math.round(y)}`);
    }
  }
  return { n, out: [...new Set(out)].slice(0, 4) };
});

async function run(W, H, look) {
  const name = `${W}x${H} ${look}`, fail = (m) => { faults.push(`${name}: ${m}`); }, asked = [];
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: W < 1200, colorScheme: look });
  await ctx.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== BASE) return r.abort();
    const m = /^\/play\/(pg_\w+)(\/assets\/.*)?$/.exec(u.pathname), i = m ? IDS.indexOf(m[1]) : -1;
    if (m && m[2]) return r.fulfill({ body: cover(i), contentType: 'image/svg+xml' });
    if (m) { asked.push(m[1]); await sleep(SLOW_MS); return r.fulfill({ body: page(i), headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'", 'cache-control': 'no-store' } }).catch(() => undefined); }
    if (u.pathname === '/api/feed') return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? [] : IDS.map((id, k) => ({ id, title: `Work ${k + 1}`, tiffin: `Tiffin ${k + 1}`, tr: `tr_${k}`, made: 1e12 - k, changed: 1e12 - k, color: '#1d2a33', likes: 0, cover: `/play/${id}/assets/front.svg` })) } });
    if (u.pathname === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (u.pathname === '/api/me') return r.fulfill({ json: { person: null, google: true } });
    if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/auth/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    const f = join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
  });
  await ctx.addInitScript((l) => { try { localStorage.setItem('tiffin.look', l); localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }, look);
  const app = await ctx.newPage(), cdp = await ctx.newCDPSession(app);
  app.on('pageerror', (e) => fail(String(e.stack ?? e).slice(0, 300)));
  const shot = (n) => SHOTS && app.screenshot({ path: join(SHOTS, `${W}-${look}-${n}.png`) });
  /** The work that plays: its page, how much of it is in sight, where the Lounge has been scrolled to. */
  const plays = () => app.evaluate(() => {
    const on = [...document.querySelectorAll('.work[data-plays] .slot')], r = on[0]?.getBoundingClientRect();
    return { n: on.length, id: on[0]?.querySelector('.card').dataset.page, seen: r ? Math.round((Math.min(innerHeight, r.bottom) - Math.max(56, r.top)) / Math.min(r.height, innerHeight - 56) * 100) / 100 : 0, x: r ? r.left + r.width / 2 : 0, y: r ? (Math.max(60, r.top) + Math.min(innerHeight, r.bottom)) / 2 : 0, at: Math.round(document.querySelector('.strip').scrollTop) };
  });
  const LIVE = '.work[data-plays] .card-live[data-drawn]', live = (when) => app.waitForSelector(LIVE, { state: 'attached', timeout: 9000 }).catch(() => fail(`${when}, the work in sight does not play`));
  const clear = async (when) => { const c = await covered(app); if (!c.n || c.out.length) fail(`${when}, over the works: ${c.out.join('; ') || 'no work in sight'}`); };
  // Signed out, and in the Lounge: `/` would show the sign-in first.
  await app.goto(BASE + '/?at=lounge'); await live('opened');
  await sleep(500);

  await clear('at the top'); await shot('1-top');
  const top = await plays();
  if (top.n !== 1 || top.id !== IDS[0]) fail(`at the top ${top.n} play, ${top.id} first`);
  const next = await app.evaluate(() => innerHeight - document.querySelectorAll('.slot')[1].getBoundingClientRect().top);
  if (next < 80) fail(`the next work shows ${Math.round(next)} px on the first screen`);
  const wide = await app.evaluate(() => document.querySelector('.strip').scrollWidth - document.querySelector('.strip').clientWidth);
  if (wide > 0) fail(`the Lounge is ${wide} px wider than the screen`);

  // Scrolled: another plays, in sight, and one alone.
  await app.evaluate(() => { const s = document.querySelector('.strip'); s.scrollTop = s.clientHeight * 1.3; }); await sleep(500); await live('scrolled'); await sleep(400);
  await clear('scrolled'); await shot('2-scrolled');
  const mid = await plays();
  if (mid.n !== 1 || mid.id === undefined || mid.at < 100) fail(`scrolled, ${mid.n} play at ${mid.at}`);
  if (mid.seen < .55) fail(`the work that plays is ${mid.seen} in sight`);

  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tap = async (x, y, ms = 60) => { await touch('touchStart', x, y); await sleep(ms); await touch('touchEnd'); };
  const sweep = async (y0, y1, x = W / 2) => { await touch('touchStart', x, y0); for (let k = 1; k <= 8; k++) { await touch('touchMove', x, y0 + (y1 - y0) * k / 8); await sleep(16); } await touch('touchEnd'); };
  // A wide screen has a work upright in its middle, four fifths of the height wide; every other screen is all its.
  const whole = () => (W >= 900 && H >= 600 && W >= H ? `${Math.round(W / 2 - H * .4)},0,${Math.round(H * .8)},${H}` : `0,68,${W},${H - 68}`); // under the app's row (rowed.ts)
  const IN = '.reel .leaf[data-rel="0"] ', reel = () => app.evaluate((q) => { const c = document.querySelector(q + '.card'), r = c?.getBoundingClientRect(); return c && { id: c.dataset.page, box: [r.x, r.y, r.width, r.height].map(Math.round).join(), rail: Boolean(document.querySelector('.rail')), header: getComputedStyle(document.querySelector('.header')).visibility, focus: document.querySelector('.app').hasAttribute('data-focus'), grid: document.querySelectorAll('.work .card-live').length }; }, IN);
  const playsIn = (when) => app.waitForSelector(IN + '.card-live[data-drawn]', { state: 'attached', timeout: 9000 }).catch(() => fail(`${when}, the reel's work does not play`));

  // A finger that scrolls the grid opens nothing, nor does one that rests on a work: no rail, no Focus.
  await sweep(H * .7, H * .5); await sleep(700);
  if (await reel()) fail('a scroll opened the reel');
  await app.evaluate((y) => { document.querySelector('.strip').scrollTop = y; }, mid.at); await sleep(600);

  // A tap opens the reel on that work, over the whole screen, with nothing of the app's over it but the way out.
  await tap(mid.x, mid.y); await sleep(900);
  if (!(await app.locator('.view, .beside').count())) fail(`a tap on ${mid.id} does not open its own screen`);
  if (await app.locator('.beside').count()) { // Lying down, the work plays beside its words: they meet at one line, and the words end above the buttons at the foot.
    const b = await app.evaluate(() => { const r = (q) => document.querySelector(q)?.getBoundingClientRect(); return { work: r('.reel'), words: r('.beside-words'), acts: r('.beside-acts'), play: r('.beside-play') }; });
    if (Math.abs(b.work.right + 8 - b.acts.left) > 1 || b.words.bottom > b.acts.top + 1 || Math.abs(b.play.top - b.acts.top) > 1) fail(`the work and its words do not stand side by side: ${JSON.stringify(b)}`);
  }
  await app.locator('.view-play, .beside-play').click(); await sleep(900); await playsIn('opened by Play');
  const opened = await reel();
  if (!opened || opened.id !== mid.id || opened.box !== whole() || opened.rail || opened.focus || opened.header !== 'hidden' || opened.grid) fail(`a tap on ${mid.id} opened ${JSON.stringify(opened)}`);
  await shot('3-reel');

  // A swipe up is the next work, down the one before, and a rested finger that swipes only turns.
  await sweep(H * .75, H * .25); await sleep(700); const second = await reel();
  if (!second || second.id === mid.id || second.focus || second.rail) fail(`a swipe up came to ${JSON.stringify(second)}`);
  await playsIn('turned'); await shot('4-next');
  await touch('touchStart', W / 2, H * .3); await sleep(900); for (let k = 1; k <= 8; k++) { await touch('touchMove', W / 2, H * (.3 + .06 * k)); await sleep(16); } await touch('touchEnd'); await sleep(700);
  if ((await reel())?.id !== mid.id || (await reel())?.focus) fail(`a swipe down after a rest came to ${JSON.stringify(await reel())}`);
  await app.keyboard.press('ArrowDown'); await sleep(700);
  if ((await reel())?.id !== second?.id) fail('the down key did not turn to the next work');
  await playsIn('back on the second');

  // The work's name, shown again by a quick tap, brings its rail at the screen's edge, and its place, whose ways turn too and keep the rail; Escape puts them away alone.
  await tap(W / 2, H * .4); await sleep(200); await app.locator('.reel-name').click(); await sleep(500); await shot('5-rail');
  const rail = await app.evaluate(() => { const r = document.querySelector('.rail')?.getBoundingClientRect(), p = document.querySelector('.place')?.getBoundingClientRect(); return r && { in: r.top >= 0 && r.bottom <= innerHeight, edge: Math.round(innerWidth - r.right), place: Boolean(p), apart: !p || p.right <= r.left || p.bottom <= r.top || p.top >= r.bottom }; });
  if (!rail || !rail.in || rail.edge > 20 || !rail.place || !rail.apart) fail(`the reel's rail: ${JSON.stringify(rail)}`);
  // The work stands back for them, and none of them lies on it.
  await app.waitForFunction(() => document.querySelector('.stage').getAnimations().length === 0, null, { timeout: 4000 });
  const apart = await app.evaluate(() => { const g = document.querySelector('.stage'), s = g.getBoundingClientRect(), row = parseFloat(/^inset\(([\d.]+)px/.exec(getComputedStyle(g).clipPath)?.[1] ?? 0); return s.left >= 8 && s.top + row * s.width / g.offsetWidth >= 8 && [...document.querySelectorAll('.rail, .place')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= s.right || r.top >= s.bottom; }); });
  if (!apart) fail('what is the app\'s lies on the work in the reel');
  await app.locator('.place-way[data-step="1"]').click(); await sleep(700);
  if ((await reel())?.id === second?.id || !(await reel())?.rail) fail(`the way on led to ${JSON.stringify(await reel())}`);
  await app.locator('.place-way[data-step="-1"]').click(); await sleep(700);
  await app.keyboard.press('Escape'); await sleep(500);
  if ((await reel())?.rail || (await reel())?.id !== second?.id) fail(`Escape over the rail left ${JSON.stringify(await reel())}`);

  // A slow press breaks through into Focus on that very page, and the way out leads to the reel, then to the grid on that work.
  await playsIn('before the press');
  const loads = asked.length, was = await app.evaluateHandle((q) => document.querySelector(q), IN + '.card-live');
  await tap(W / 2, H * .5, 950); await sleep(900);
  const full = await app.evaluate(([f]) => { const on = document.querySelector('.card-live[data-focus]'), r = on?.getBoundingClientRect(); return { same: on === f, box: r ? [r.x, r.y, r.width, r.height].map(Math.round).join() : 'none', top: document.elementFromPoint(innerWidth / 2, innerHeight / 3) === on }; }, [was]);
  if (!full.same || !full.top || full.box !== whole()) fail(`Focus did not go on with the reel's page over the screen: ${JSON.stringify(full)}`);
  if (asked.slice(loads).includes(second?.id)) fail('Focus loaded the page again');
  await shot('6-focus');
  await app.evaluate(() => history.back()); await sleep(600);
  const out = await reel(), kept = await app.evaluate(([f]) => f.isConnected && !f.hasAttribute('data-focus'), [was]);
  if (!out || out.focus || out.id !== second?.id || !kept) fail(`out of Focus the reel stands on ${JSON.stringify(out)}${kept ? '' : ', with another frame'}`);
  // Entered from a work's screen, Back leads there first, on the work the reel stood on; its Back leads to the grid.
  await app.locator('.focus-exit').click(); await sleep(900);
  if (!(await app.locator('.view, .beside').count())) fail('out of a reel entered by Play, Back does not return to the work\'s screen');
  await app.locator('.view-back, .beside-back').click(); await sleep(900); await live('back in the grid');
  const back = await plays(), there = await app.evaluate((id) => [...document.querySelectorAll('.work .card')].filter((c) => c.dataset.page === id).some((c) => { const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }), second?.id);
  if (await reel() || !there || await app.locator('.rail').count()) fail(`out of the reel the grid does not have ${second?.id} in sight`);
  await clear('back from the reel'); await shot('7-back');

  // Each way out is one step of the history, given back: the system's back leads out of the reel and leaves the app where it is.
  const steps = await app.evaluate(() => document.querySelector('.lead-play').click()); void steps; await sleep(500);
  if (!(await reel())) fail('a click did not open the reel');
  await app.evaluate(() => history.back()); await sleep(700);
  if (await reel()) fail('the system\'s back did not lead out of the reel');
  await app.evaluate((y) => { document.querySelector('.strip').scrollTop = y; }, back.at); await sleep(500);

  // A key nobody has scrolls it; Home leads to the first.
  await app.evaluate(() => document.activeElement?.blur()); await app.keyboard.press('PageDown'); await sleep(900);
  if ((await plays()).at <= back.at) fail('Page Down did not scroll the Lounge');
  await app.keyboard.press('Home'); await sleep(1400);
  if ((await plays()).at !== 0) fail('Home did not lead to the first work');

  // Index: every work by its picture, narrowed by what is typed; Back leads to the grid again.
  await app.locator('.menu').click(); await sleep(500); await app.locator('.drawer-find').click(); await sleep(500);
  const all = await app.locator('.index-grid li').count();
  if (!all) fail('Index shows no work');
  await app.locator('.index-find input').fill('zzz-no-such-work'); if (await app.locator('.index-grid li').count()) fail('Find did not narrow the index');
  await app.locator('.index-find input').fill('');
  await app.locator('.index-pic').first().click(); await sleep(1200);
  await app.locator('.view-back, .beside-back').click(); await sleep(700);
  if (!(await app.locator('.index:not([data-hidden])').count())) fail('Back from a work opened in the index did not return to the index');
  await app.locator('.index-back').click(); await sleep(500);
  if (await app.locator('.index').count()) fail('Back did not close the index');

  // On a phone the dots by a name open what that work is; nothing stands over a work.
  if (!(await app.evaluate(() => matchMedia('(min-width: 700px) and (min-aspect-ratio: 1001/1000)').matches))) {
    // What is opened over a work's screen and put away leaves what stands at its foot.
    const foot = () => app.evaluate(() => [...document.querySelectorAll('.view-acts button, .focus-say')].map((b) => b.ariaLabel).join());
    await app.locator('.work .card').first().click({ position: { x: 60, y: 100 } }); await app.locator('.view-acts [aria-label="Comments"]').waitFor({ timeout: 5000 }); await sleep(600); const had = await foot();
    await app.locator('.view-more').click(); await app.locator('.about').waitFor(); await app.keyboard.press('Escape'); await app.locator('.about').waitFor({ state: 'detached' }); await sleep(500);
    if (await foot() !== had) fail(`⋯ put away left ${await foot()} of ${had}`);
    await app.locator('.view-back').click(); await app.locator('.view').waitFor({ state: 'detached' }); await sleep(500);
  const dots = app.locator('.work-more').nth(1), size = await dots.boundingBox();
  if (size.width < 44 || size.height < 44) fail(`the dots are ${size.width} by ${size.height}`);
  await dots.click(); await sleep(500); await shot('8-menu');
  const rows = await app.evaluate(() => [...document.querySelectorAll('.about-four button')].map((r) => r.ariaLabel));
  if (await app.locator('.rail').count() || rows.join() !== 'Like,Save,Share,Report') fail(`what the second work offers: ${rows.join(', ')}`);
  await app.keyboard.press('Escape'); await sleep(400);
  if (await app.locator('.about').count()) fail('Escape did not close what the work is');
  // Signed out, its Like asks for one sign-in at that work, and its Comments open; each is left by one Escape, to the grid.
  for (const [row, up] of [['.about [aria-label="Like"]', '.reach'], ['.about-foot button:has-text("Comments")', '.comments']]) {
    await dots.click(); await sleep(400); await app.locator(row).click(); await sleep(800);
    const over = await app.evaluate((q) => ({ up: Boolean(document.querySelector(q)), menu: Boolean(document.querySelector('.about')) }), up);
    if (!over.up || over.menu) fail(`${row} in the menu led to ${JSON.stringify(over)}`);
    await app.keyboard.press('Escape'); await app.locator(up).waitFor({ state: 'detached', timeout: 2000 }).catch(() => fail(`Escape did not close ${up}`));
    if (await reel() || !(await app.locator('.header .tabs').isVisible())) fail(`Escape over ${up} did not lead to the grid`);
  }
  }
  await ctx.close();
}

const SIZES = [[390, 844], [669, 951], [834, 1112], [1440, 900]], LOOK = arg('look', '');
for (const look of LOOK ? [LOOK] : ['dark', 'light']) await Promise.all(SIZES.map(([w, h]) => run(w, h, look).catch((e) => faults.push(`${w}x${h} ${look}: ${String(e).slice(0, 300)}`))));
await browser.close();
if (faults.length) { console.error([...new Set(faults)].join('\n')); process.exit(1); }
console.log('the Lounge: 4 sizes, dark and light, whole');
