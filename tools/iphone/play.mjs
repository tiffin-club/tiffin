// What the app adds to a work's play: the same work with a page to itself and inside the app, in the same browser, under the same hand.
// The first stands for a game put up on a site of its own. What the two differ by is the app's to give back.
//   node tools/iphone/play.mjs <url> <page id> [<page id> …] [--rounds 3] [--engine webkit|chromium] [--slow 4]
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const median = (a) => { const s = a.filter((x) => typeof x === 'number').sort((x, y) => x - y), n = s.length; return n ? Math.round(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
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
    let bytes = 0, asked = 0, from = Date.now(); const errors = [], files = [], put = [];
    page.on('response', (r) => { const n = Number(r.headers()['content-length'] ?? 0), at = Date.now() - from, u = new URL(r.url()); asked++; bytes += n; const f = { at, kb: Math.round(n / 1024), path: u.pathname.replace(/~v?[\w-]{10,}\//g, '') }; files.push(f); r.finished().then(() => { f.end = Date.now() - from; }).catch(() => undefined); });
    page.on('framenavigated', (f) => { if (f !== page.mainFrame()) put.push({ at: Date.now() - from, url: f.url().replace(url, '').slice(0, 60) }); }); page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 80)));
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
    if (!work) return { how, id, bad: `no work in ${page.frames().length} frames` };
    // The first five seconds from its first picture: what it still makes ready falls on the hand.
    await sleep(5000);
    if (how === 'app') { const hand = page.locator('.focus-hand[aria-pressed="false"]'); if (await hand.count()) await hand.first().click({ timeout: 3000 }).catch(() => undefined); await sleep(900); }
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
    const its = await work.evaluate('({ beats: __play.beats.filter((t) => t >= __play.mark), own: __play.own.filter((t) => t >= __play.mark), waits: __play.waits })');
    const apps = await page.evaluate('({ beats: __play.beats.filter((t) => t >= __play.mark), waits: __play.waits })');
    const downs = its.waits.filter((w) => w[0]).map((w) => w[2]), moved = its.waits.filter((w) => !w[0]).map((w) => w[2]);
    const others = []; for (const f of page.frames()) if (f !== work && f !== page.mainFrame()) others.push(await f.evaluate('__play.own.filter((t) => t >= __play.mark).length').catch(() => -1));
    return { how, id, drew: drew && drew - from, painted: painted && Math.round(painted - from), open: frames(start[0]), own: frames(its.own), page: frames(apps.beats), down: median(downs), downs: downs.length, move: median(moved), late: Math.round(Math.max(0, ...moved, ...downs)), others, put, files: files.filter((f) => f.kb > 60 || /\.js|\/play\/pg_\w+$|^\/$|api/.test(f.path)).map((f) => `${f.at}-${f.end ?? ''} ${f.kb} ${f.path}`), kb: Math.round(bytes / 1024), asked, errors: errors.length, state: how === 'app' ? await page.evaluate(`[document.querySelector('.app')?.hasAttribute('data-focus'), document.querySelector('.focus-hand')?.getAttribute('aria-pressed'), document.querySelectorAll('*').length].join()`) : undefined };
  } finally { await browser.close().catch(() => undefined); }
}

async function main(argv) {
  const opt = (k, or) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : or), url = argv.find((a) => /^https?:/.test(a))?.replace(/\/$/, ''), ids = argv.filter((a) => /^pg_\w+$/.test(a));
  if (!url || !ids.length) { console.log('usage: play.mjs <url> <page id> … [--rounds 3] [--engine webkit|chromium] [--slow 4]'); return 2; }
  const play = createRequire(join(process.cwd(), 'x.js'))('playwright'), engine = opt('--engine', 'webkit'), rows = [];
  for (let i = 0; i < Number(opt('--rounds', 3)); i++) for (const id of ids) for (const how of i % 2 ? ['app', 'alone'] : ['alone', 'app']) {
    const r = await once(play, engine, url, id, how, Number(opt('--slow', 1))).catch((e) => ({ how, id, bad: String(e.message).split('\n')[0].slice(0, 160) }));
    rows.push(r); const { put, files, ...is } = r; console.log(JSON.stringify(is)); if (i === 0) console.log([...(put ?? []).map((f) => `  frame ${f.at} ${f.url}`), ...(files ?? []).map((f) => `  ${f}`)].join('\n'));
  }
  const mid = (id, how, f) => median(rows.filter((r) => r.id === id && r.how === how && !r.bad).map(f)), two = (id, f) => `${mid(id, 'alone', f) ?? '-'} / ${mid(id, 'app', f) ?? '-'}`;
  console.log(`\nWith a page to itself / in the app (${engine})\n\n| work | first picture | frames a second | longest still at play | stuck as it opens | press heard | drag heard | KB |\n|---|---|---|---|---|---|---|---|`);
  for (const id of ids) console.log(`| ${id} | ${[(r) => r.drew ?? r.painted, (r) => r.own.fps, (r) => r.own.worst, (r) => r.open.stuck, (r) => r.down, (r) => r.move, (r) => r.kb].map((f) => two(id, f)).join(' | ')} |`);
  return rows.some((r) => !r.bad) ? 0 : 1;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
