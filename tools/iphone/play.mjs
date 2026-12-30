// What the app adds to a work's play: the same work with a page to itself and inside the app, in the same browser, under the same hand.
// The first stands for a game on a site of its own. What the two differ by is the app's to give back. With --turns, what going on to the next work costs.
// WebKit is the iPhone's engine on a Mac's processor, and Chromium with --slow a weak one: builds are held against each other by them, and a phone's own
// times are told by the phone (app-shell/src/beat/pace.ts).
//   node tools/iphone/play.mjs [<name>=]<url> … <page id> [<page id> …] [--rounds 3] [--engine webkit|chromium] [--slow 4] [--turns 5]
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { median as middle } from './speed.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const m = middle(a.filter((x) => typeof x === 'number')); return m === null ? null : Math.round(m); };
/** The pauses between one frame and the next: how many a second, the longest, and what is over 50 ms in all. */
export function frames(at) {
  const gaps = at.slice(1).map((t, i) => t - at[i]), all = at.length > 1 ? at[at.length - 1] - at[0] : 0;
  return { fps: all ? Math.round(gaps.length / all * 1000) : 0, worst: Math.round(Math.max(0, ...gaps)), stuck: Math.round(gaps.reduce((s, g) => s + Math.max(0, g - 50), 0)) };
}

/** In every frame, before its own scripts: when it drew first, each frame of its own, and how long a finger waited to be heard. */
const EAR = `(() => {
  const raf = window.requestAnimationFrame.bind(window), b = window.__play = { top: window === parent, drew: null, painted: null, beats: [], own: [], waits: [], born: performance.timeOrigin };
  const now = performance.now.bind(performance);
  const beat = () => { b.beats.push(now()); if (b.beats.length > 9000) b.beats.splice(0, 3000); raf(beat); }; raf(beat);
  let last = 0; window.requestAnimationFrame = (f) => raf((t) => { const n = now(); if (t !== last) { last = t; b.own.push(n); if (b.own.length > 9000) b.own.splice(0, 3000); } f(t); });
  const first = (o, k) => { const was = o && o[k]; if (was) o[k] = function () { if (b.drew === null) b.drew = Date.now(); o[k] = was; return was.apply(this, arguments); }; };
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (C) for (const k of ['drawArrays', 'drawElements']) first(C.prototype, k);
  if (window.CanvasRenderingContext2D) for (const k of ['fillRect', 'drawImage', 'fill']) first(CanvasRenderingContext2D.prototype, k);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') b.painted = performance.timeOrigin + e.startTime; }).observe({ type: 'paint', buffered: true }); } catch {}
  for (const k of ['pointerdown', 'pointermove']) addEventListener(k, (e) => { const at = now(), was = e.timeStamp; raf(() => b.waits.push([k === 'pointerdown' ? 1 : 0, at - was, now() - was])); }, { capture: true, passive: true });
})()`;

async function once(play, engine, url, id, how, slow) {
  const browser = await play[engine].launch(engine === 'chromium' ? { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } : {});
  try {
    const { defaultBrowserType: _, ...phone } = play.devices['iPhone 15 Pro'], ctx = await browser.newContext({ ...phone, viewport: { width: 390, height: 844 }, hasTouch: false }), page = await ctx.newPage(); page.setDefaultTimeout(45000);
    await ctx.addInitScript(EAR); await ctx.addInitScript(`try { localStorage.setItem('tiffin.greeted', '1'); } catch {}`);
    if (slow > 1 && engine === 'chromium') { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: slow }); }
    let bytes = 0, asked = 0, from = Date.now(); const errors = [];
    page.on('requestfinished', (r) => { asked++; void r.sizes().then((z) => { bytes += z.responseBodySize; }, () => undefined); }); page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 80)));
    const isWork = (f) => f.url().includes(`/play/${id}`) && f !== page.mainFrame();
    from = Date.now();
    if (how === 'alone') {
      await page.route(`${url}/__alone`, (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%;display:block}</style><iframe sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" src="/play/${id}"></iframe>` }));
      await page.goto(`${url}/__alone`, { waitUntil: 'commit' });
    } else await page.goto(`${url}/?p=${id}`, { waitUntil: 'commit' });
    let work = null, drew = null, painted = null;
    while (Date.now() - from < 40000) {
      // Of the frames that hold it, the one that drew: the app may hold more than one.
      for (const f of page.frames().filter(isWork)) { const w = await f.evaluate('[__play.drew, __play.painted]').catch(() => null); if (!w) continue; work ??= f; if (w[0] || w[1]) { work = f; [drew, painted] = w; } if (w[0]) break; }
      if (drew || (painted && Date.now() - painted > 6000)) break;
      await sleep(100);
    }
    if (!work) return { bad: `no work in ${page.frames().length} frames` };
    // The first five seconds from its first picture: what it still makes ready falls on the hand.
    await sleep(5000);
    if (how !== 'alone') { const hand = page.locator('.focus-hand[aria-pressed="false"]'); if (await hand.count()) await hand.first().click({ timeout: 3000 }).catch(() => undefined); await sleep(900); }
    // The one a hand is on: it draws the most.
    if (page.frames().filter(isWork).length > 1) { let most = -1; for (const f of page.frames().filter(isWork)) { const n = await f.evaluate('__play.own.length').catch(() => -1); if (n > most) { most = n; work = f; } } }
    const cut = async () => { for (const f of page.frames()) await f.evaluate('__play.mark = performance.now(); __play.waits.length = 0').catch(() => undefined); };
    const start = await page.evaluate('[__play.beats.slice()]'); await cut();
    // A hand that plays: presses, and draws the finger about, for six seconds.
    for (let k = 0; k < 8; k++) {
      const x = 195 + 90 * Math.cos(k), y = 430 + 110 * Math.sin(k * 1.7);
      await page.mouse.move(x, y); await page.mouse.down();
      for (let s = 1; s <= 12; s++) { await page.mouse.move(x + 6 * s * (k % 2 ? -1 : 1), y + 3 * s); await sleep(35); }
      await page.mouse.up(); await sleep(220);
    }
    const its = await work.evaluate('({ own: __play.own.filter((t) => t >= __play.mark), waits: __play.waits })');
    const apps = await page.evaluate('({ beats: __play.beats.filter((t) => t >= __play.mark) })');
    const downs = its.waits.filter((w) => w[0]).map((w) => w[2]), moved = its.waits.filter((w) => !w[0]).map((w) => w[2]);
    return { drew: drew && drew - from, painted: painted && Math.round(painted - from), open: frames(start[0]), own: frames(its.own), page: frames(apps.beats), down: median(downs), move: median(moved), kb: Math.round(bytes / 1024), asked, errors };
  } finally { await browser.close().catch(() => undefined); }
}

/** The Lounge's first work with the whole screen, and a finger that goes on to the next ones: what each turn costs. */
async function turned(play, engine, url, many, slow) {
  const browser = await play[engine].launch();
  try {
    const { defaultBrowserType: _, ...phone } = play.devices['iPhone 15 Pro'], ctx = await browser.newContext({ ...phone, viewport: { width: 390, height: 844 }, hasTouch: false }), page = await ctx.newPage(); page.setDefaultTimeout(45000);
    await ctx.addInitScript(EAR); await ctx.addInitScript(`try { localStorage.setItem('tiffin.greeted', '1'); } catch {}`);
    if (slow > 1 && engine === 'chromium') { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: slow }); }
    const from = Date.now(), out = []; await page.goto(`${url}/?at=lounge`, { waitUntil: 'commit' });
    await page.locator('.work[data-plays] .card-live[data-drawn]').first().waitFor({ timeout: 40000 }); const first = Date.now() - from;
    await sleep(2500); await page.locator('.lead-play, .view-play').first().click(); await sleep(2500);
    const cut = () => page.evaluate('__play.mark = performance.now()'), since = () => page.evaluate('__play.beats.filter((t) => t >= __play.mark)');
    // Which work has the screen, and whether it shows itself yet.
    const on = () => page.evaluate(() => { const l = document.querySelector('.reel .leaf[data-rel="0"]'), f = l && (l.querySelector('iframe.card-live') ?? (l.querySelector('.card-hole') ? document.querySelector('.work[data-lends] iframe.card-live') : null)), id = l?.querySelector('[data-page]')?.dataset.page ?? (f?.src.match(/pg_\w+/) ?? [''])[0]; return [id, Boolean(f?.hasAttribute('data-drawn'))]; });
    for (let k = 0; k < many; k++) {
      const [was] = await on(); await cut(); const at = Date.now();
      await page.mouse.move(195, 640); await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(195, 640 - i * 50); await sleep(16); } await page.mouse.up();
      let shown = null, id = ''; while (Date.now() - at < 9000) { const [now, drawn] = await on(); if (now && now !== was && drawn) { shown = Date.now() - at; id = now; break; } await sleep(50); }
      await sleep(Math.max(0, 4000 - (Date.now() - at))); out.push({ id, shown, ...frames(await since()), held: page.frames().length - 1 });
    }
    return { first, out };
  } finally { await browser.close().catch(() => undefined); }
}

/** Each work in a line, and in each cell every way it was opened, the middle of its rounds. */
export function table(rows, ids, names) {
  const told = { 'first picture': (r) => r.drew ?? r.painted, 'frames a second': (r) => r.own.fps, 'longest still at play': (r) => r.own.worst, 'stuck as it opens': (r) => r.open.stuck, 'press heard': (r) => r.down, 'drag heard': (r) => r.move, KB: (r) => r.kb };
  const cell = (id, f) => names.map((n) => median(rows.filter((r) => r.id === id && r.how === n && !r.bad).map(f)) ?? '-').join(' / ');
  return [names.join(' / '), '', `| work | ${Object.keys(told).join(' | ')} |`, `|---|${Object.keys(told).map(() => '---|').join('')}`, ...ids.map((id) => `| ${id} | ${Object.values(told).map((f) => cell(id, f)).join(' | ')} |`)].join('\n');
}

async function main(argv) {
  const opt = (k, or) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : or), ids = argv.filter((a) => /^pg_\w+$/.test(a));
  const builds = argv.filter((a) => /^([\w-]+=)?https?:/.test(a)).map((a) => (/^https?:/.test(a) ? ['app', a] : [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)])).map(([n, u]) => [n, u.replace(/\/$/, '')]);
  if (!builds.length) { console.log('usage: play.mjs [<name>=]<url> … <page id> … [--rounds 3] [--engine webkit|chromium] [--slow 4] [--turns 5]'); return 2; }
  const play = createRequire(join(process.cwd(), 'x.js'))('playwright'), engine = opt('--engine', 'webkit'), rows = [], slow = Number(opt('--slow', 1)), turns = Number(opt('--turns', 0)), rounds = Number(opt('--rounds', 3));
  const ways = [['alone', builds[0][1]], ...builds], tolds = [];
  for (let i = 0; i < rounds; i++) {
    for (const id of ids) for (const [how, url] of i % 2 ? [...ways].reverse() : ways) {
      const r = await once(play, engine, url, id, how, slow).catch((e) => ({ bad: String(e.message).split('\n')[0].slice(0, 160) }));
      rows.push({ how, id, ...r }); console.log(JSON.stringify(rows.at(-1)));
    }
    if (turns) for (const [how, url] of i % 2 ? [...builds].reverse() : builds) { const t = await turned(play, engine, url, turns, slow).catch((e) => ({ bad: String(e.message).split('\n')[0].slice(0, 160) })); tolds.push({ how, ...t }); console.log(JSON.stringify({ how, turns: t })); }
  }
  if (ids.length) console.log(`\n${engine}; the middle of ${rounds}\n\n${table(rows, ids, ways.map(([n]) => n))}`);
  if (turns) { console.log('\n| turns | first work | next shown | longest still | stuck |\n|---|---|---|---|---|'); for (const [n] of builds) { const of = tolds.filter((t) => t.how === n && t.out), o = of.flatMap((t) => t.out); console.log(`| ${n} | ${median(of.map((t) => t.first))} | ${median(o.map((x) => x.shown ?? 9000))} | ${median(o.map((x) => x.worst))} (most ${Math.max(...o.map((x) => x.worst))}) | ${median(o.map((x) => x.stuck))} |`); } }
  return rows.some((r) => !r.bad) || tolds.some((t) => t.out) ? 0 : 1;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
