// A work that is only watched never keeps a finger: swept up, it goes on to the next, whatever the work itself does with a touch
// (takes every one of them, scrolls inside, draws with it, holds the pointer), and however long the finger rested before it swept.
//   node tests/swipe-on.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8986), { ana, sql } = t;
/** What each does with a finger, if one ever came to it. */
const TAKES = {
  Drags: '<style>html,body{touch-action:none;overscroll-behavior:none}</style><script>for (const k of ["touchstart","touchmove","pointerdown","pointermove"]) addEventListener(k,function(e){window.had=(window.had||0)+1;e.preventDefault();e.stopPropagation()},{passive:false,capture:true})</script>',
  Scrolls: '<style>html,body{height:auto;overflow:auto}.long{position:relative;height:5200px;background:repeating-linear-gradient(#0003 0 80px,#fff2 80px 160px)}</style><div class="long"></div>',
  Inside: '<style>.box{position:fixed;inset:0;overflow-y:scroll;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.box div{height:4000px;background:repeating-linear-gradient(#0003 0 60px,#fff2 60px 120px)}</style><div class="box"><div></div></div>',
  Paints: '<canvas style="position:fixed;inset:0;width:100%;height:100%;touch-action:none"></canvas><script>var c=document.querySelector("canvas");c.addEventListener("pointerdown",function(e){window.had=1;c.setPointerCapture(e.pointerId)})</script>',
  Plain: '',
};
try {
  const now = Date.now(), at = {};
  for (const [i, k] of Object.keys(TAKES).entries()) { const color = ['#c22a1e', '#2f5a3a', '#23405a', '#6a4a7a', '#8a5a1e'][i], id = (await ana.j('/api/pages', 'POST', { title: k, subject: k, color, html: work(k, color, '#fff').replace('</body>', TAKES[k] + '</body>') })).id; at[id] = k; sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`); }
  const names = Object.values(at), WAYS = [['a flick', { ms: 96, by: 180 }], ['a slow drag', { ms: 512, by: 420 }], ['0.3 s of rest first', { rest: 300 }], ['0.6 s of rest first', { rest: 600 }], ['a second of rest first', { rest: 1000 }]];
  const state = await ana.ctx.storageState();
  /** A work watched on a phone of its own. */
  const phone = async () => {
    const ctx = await t.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', storageState: state }); await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
    // The same line every time: what was seen goes further back in the Lounge.
    const fed = new Map(); await ctx.route(t.BASE + '/api/feed*', async (r) => { const u = r.request().url(); if (!fed.has(u)) fed.set(u, await (await r.fetch()).json()); await r.fulfill({ json: fed.get(u) }); });
    const b = await ctx.newPage(), cdp = await ctx.newCDPSession(b), send = (type, points, timestamp = Date.now() / 1000) => cdp.send('Input.dispatchTouchEvent', { type, timestamp, touchPoints: points.map(([x, y]) => ({ x, y })) });
    /** A finger down at a point, at rest for `rest`, then up the screen by `by` in `ms` (down, below nought). By its own clock, as a phone tells it: a machine that is busy does not make it a slower finger. */
    const sweep = async ({ by = 260, ms = 160, rest = 0 }, [x, y] = [195, 560]) => {
      await send('touchStart', [[x, y]]); if (rest) await b.waitForTimeout(rest);
      const t0 = Date.now() / 1000, n = Math.round(ms / 16); for (let i = 1; i <= n; i++) await send('touchMove', [[x + i % 2, y - by * i / n]], t0 + i * .016);
      await send('touchEnd', [], t0 + (n + 1) * .016);
    };
    /** The work that has the stage, once nothing turns. */
    const here = () => b.evaluate(() => { let on = null, most = 0; for (const f of document.querySelectorAll('iframe[src*="/play/pg_"]')) { const r = f.getBoundingClientRect(), seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (seen > most && getComputedStyle(f).visibility !== 'hidden') { most = seen; on = f.src; } } return on; }).then((u) => at[/pg_[a-z0-9]+/.exec(u ?? '')?.[0]]);
    const held = () => b.evaluate(() => document.querySelector('.focus-hand')?.getAttribute('aria-pressed') === 'true');
    const open = async (whole) => { await b.goto(t.BASE + '/'); await until(async () => names.includes(await here()), 'a work plays'); await b.locator('.work .card').first().click({ position: { x: 180, y: 300 } }); await b.locator('.view-play').waitFor(); if (whole) await b.locator('.view-play').click(); await b.waitForTimeout(900); };
    const on = async (how, from, why) => { const was = await here(); await sweep(how, from); await until(async () => { const h = await here(); return h && h !== was; }, why, 2500); await b.waitForTimeout(420); return here(); };
    return { b, send, sweep, here, held, open, on, shot: async (n) => { if (process.env.SHOTS) await b.screenshot({ path: `${process.env.SHOTS}/swipe-${n}.png` }); } };
  };
  await Promise.all([(async () => {
    const p = await phone();
    for (const [name, how] of WAYS) {
      await p.open(true); const went = [await p.here()];
      for (let i = 1; i < names.length; i++) went.push(await p.on(how, undefined, `${name}: ${went.at(-1)} lets the finger go on (${went.join(' > ')})`));
      check(new Set(went).size === names.length && !(await p.held()), `over the whole screen, ${name}: every sweep goes on: ${went.join(' > ')}`);
      const had = await Promise.all(p.b.frames().filter((f) => /\/play\/pg_/.test(f.url())).map((f) => f.evaluate(() => window.had ?? 0).catch(() => 0))); check(had.every((n) => !n), `${name}: no touch comes to the work`);
    }
    await p.shot('whole');
    // The way in stands beside it: the hand, and a finger that rests 0.7 s and is lifted; less than that is a tap.
    const press = async (ms) => { await p.send('touchStart', [[195, 420]]); await p.b.waitForTimeout(ms); await p.send('touchEnd', []); await p.b.waitForTimeout(500); }, hand = p.b.locator('.focus-hand');
    await press(560); check(!(await p.held()), 'a finger lifted after 0.56 s is not in it'); await press(820); check(await p.held(), 'one that rested 0.8 s is');
    await hand.click(); await p.b.waitForTimeout(400); check(!(await p.held()), 'and the hand is the way out'); await hand.click(); await p.b.waitForTimeout(400); check(await p.held(), 'and in');
  })(), (async () => {
    const p = await phone(), UP = { by: 240, ms: 128 }, DOWN = { by: -240, ms: 128 };
    for (const [where, whole, low, high] of [['in its card', false, [[195, 420], [10, 420], [380, 560], [195, 640], [195, 710], [240, 800], [240, 836]], [[195, 40], [30, 40], [195, 150]]],
      ['over the whole screen', true, [[195, 830], [6, 420], [384, 420]], [[195, 40], [30, 40], [300, 40], [195, 12]]]]) {
      await p.open(whole); await p.on(UP, undefined, 'to the second'); const second = await p.here(); await p.shot(where.replaceAll(' ', '-'));
      for (const at of low) { await p.on(UP, at, `${where}: a sweep up from ${at} goes on`); await p.on(DOWN, [195, 300], 'and back'); }
      for (const at of high) { await p.on(DOWN, at, `${where}: a sweep down from ${at} goes back`); await p.on(UP, undefined, 'and on'); }
      check(await p.here() === second && !(await p.held()), `${where}, a sweep turns from wherever it begins: ${[...low, ...high].map((x) => x.join()).join(' | ')}`);
    }
  })()]);
} finally { await t.done(); }
