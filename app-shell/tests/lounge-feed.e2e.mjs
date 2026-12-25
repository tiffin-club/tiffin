// The Lounge as it is used, at four sizes, dark and light: nothing of the app's over a work, one work playing where the person
// has scrolled to, and a slow press that takes that very page into Focus and back to where it was.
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
  const out = [], head = Math.max(...[...document.querySelectorAll('.header > *')].map((e) => e.getBoundingClientRect().bottom));
  let n = 0;
  for (const s of document.querySelectorAll('.slot')) {
    const r = s.getBoundingClientRect(), top = Math.max(r.top, head + 8), low = Math.min(r.bottom, innerHeight);
    for (let y = top + 2; y < low - 2; y += 12) for (let x = r.left + 2; x < r.right - 2; x += 12) {
      // A corner is round: the ground shows there.
      if (Math.min(x - r.left, r.right - x) < 16 && Math.min(y - r.top, r.bottom - y) < 16) continue;
      n++; const e = document.elementFromPoint(x, y);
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
  await app.goto(BASE + '/'); await live('opened');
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

  // A slow press takes that page into Focus as it stands, over the whole screen, and the way out leads to where it was.
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const loads = asked.length, was = await app.evaluateHandle((q) => document.querySelector(q), LIVE);
  await touch('touchStart', mid.x, mid.y); await sleep(950); await touch('touchEnd');
  await app.waitForFunction(() => { const r = document.querySelector('.card-live[data-focus]')?.getBoundingClientRect(); return r && r.x === 0 && r.width === innerWidth; }, null, { timeout: 2500 }).catch(() => {});
  const full = await app.evaluate(([f]) => { const on = document.querySelector('.card-live[data-focus]'), r = on?.getBoundingClientRect(); return { same: on === f, box: r ? [r.x, r.y, r.width, r.height].map(Math.round).join() : 'none', top: document.elementFromPoint(innerWidth / 2, innerHeight / 3) === on }; }, [was]);
  if (!full.same || !full.top || full.box !== `0,0,${W},${H}`) fail(`Focus did not go on with the card's page over the screen: ${JSON.stringify(full)}`);
  if (asked.slice(loads).includes(mid.id)) fail('Focus loaded the page again');
  await shot('3-focus');
  await app.keyboard.press('Escape'); await app.getByRole('button', { name: 'Leave' }).click(); await sleep(900);
  const back = await plays(), kept = await app.evaluate(([f]) => f.isConnected && !f.hasAttribute('data-focus'), [was]);
  if (back.at !== mid.at || back.id !== mid.id || !kept) fail(`out of Focus the Lounge stands at ${back.at} on ${back.id}, not ${mid.at} on ${mid.id}${kept ? '' : ', with another frame'}`);
  await clear('back from Focus'); await shot('4-back');

  // A key nobody has scrolls it; Home leads to the first.
  await app.evaluate(() => document.activeElement?.blur()); await app.keyboard.press('PageDown'); await sleep(900);
  if ((await plays()).at <= back.at) fail('Page Down did not scroll the Lounge');
  await app.keyboard.press('Home'); await sleep(1400);
  if ((await plays()).at !== 0) fail('Home did not lead to the first work');

  // The dots by a name bring up that work's rail, at its picture's edge and on the screen whole; the same again puts it away.
  const dots = app.locator('.work-more').nth(1), size = await dots.boundingBox();
  if (size.width < 44 || size.height < 44) fail(`the dots are ${size.width} by ${size.height}`);
  await dots.scrollIntoViewIfNeeded(); await sleep(300); await dots.click(); await sleep(500); await shot('5-rail');
  const rail = await app.evaluate(() => { const r = document.querySelector('.rail')?.getBoundingClientRect(), s = document.querySelectorAll('.slot')[1].getBoundingClientRect(); return r && { in: r.top >= 56 && r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0, by: Math.round(s.right - r.right), first: getComputedStyle(document.querySelector('.work')).opacity }; });
  if (!rail || !rail.in || Math.abs(rail.by) > 16 || rail.first === '1') fail(`the rail of the second work: ${JSON.stringify(rail)}`);
  await dots.click(); await sleep(500);
  if (await app.locator('.rail').count()) fail('the dots again did not put the rail away');
  await ctx.close();
}

const SIZES = [[390, 844], [669, 951], [834, 1112], [1440, 900]], LOOK = arg('look', '');
for (const look of LOOK ? [LOOK] : ['dark', 'light']) await Promise.all(SIZES.map(([w, h]) => run(w, h, look).catch((e) => faults.push(`${w}x${h} ${look}: ${String(e).slice(0, 300)}`))));
await browser.close();
if (faults.length) { console.error([...new Set(faults)].join('\n')); process.exit(1); }
console.log('the Lounge: 4 sizes, dark and light, whole');
