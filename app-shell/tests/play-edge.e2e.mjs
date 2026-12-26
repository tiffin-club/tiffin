// Over a game ✕ and ⋯ stand in the bottom corners, up their side clear of its stick and buttons, and never on its top; while it is in the hands
// nothing of the app's is there (docs/INTERACTION_SPEC.md §0.4; owner 12-26: they lay on a stick). In a real browser with real touches, on the real worker: a person's own game on the sizes of common phones, upright and on its side.
//   vite build && node tests/play-edge.e2e.mjs        (SHOTS=<dir> to keep screenshots; PART=1/4 to 4/4 for a quarter each, at the same time)
import { readFileSync } from 'node:fs';
import { check, two, until } from './two.mjs';

const SIZES = [[412, 830], [360, 640], [390, 844], [430, 932], [844, 390], [800, 360], [667, 375]];
const GAME = readFileSync(new URL('./fixtures/pages/stick.html', import.meta.url), 'utf8');
const WORKS = {
  game: GAME,
  snow: GAME.replace('#C4623F; color: #fff', '#F4F5F2; color: #1c1c1e').replace('Six barrels', 'Six barrels in snow'),
  // Words from side to side along the top.
  full: GAME.replace('<b>ARENA</b>', '<b style="white-space:nowrap;overflow:hidden">ARENA OF THE SIX BARRELS AND ALL THE LONG WAY ROUND TO THE SEVENTH AND EIGHTH AND BACK</b>').replace('top: 28px', 'top: 8px').replace('Six barrels', 'Six barrels, a full row'),
  // One that does not say it is a game: ✕ stands clear of a stick with no words, and the line waits behind the ⋯.
  // Two rows of its own buttons at the foot, and no game: the line would lie on them.
  rows: '<!doctype html><html><head><meta name="viewport" content="width=device-width,viewport-fit=cover"><title>Which boat</title><style>body{margin:0;height:100dvh;background:#0b0f16;color:#eef2f7;font:500 18px/1.6 system-ui}p{position:absolute;left:24px;right:24px;bottom:150px;margin:0}div{position:absolute;left:72px;right:72px;bottom:22px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}button{height:42px;border:0;border-radius:21px;background:#26303f;color:inherit;font:inherit}</style></head><body><p>Three boats leave the harbour at dawn, and one of them comes back with the tide. Say which.</p><div><button>First</button><button>Back</button><button>Next</button><button>Keep</button><button>Look</button><button>Pass</button></div><script>window.__presses=[];document.querySelectorAll("button").forEach(b=>b.onclick=()=>window.__presses.push(b.textContent))</script></body></html>',
  quiet: GAME.replace(/<meta name="tiffin-mode"[^>]*>/, '').replace('Six barrels', 'Six barrels untold'),
};
/** Which of the screens this run looks at: all, or every n-th. */
const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number); let nth = 0;
const mine = () => nth++ % parts === part - 1;
const { ana, put, done } = await two(8841 + part);
const said = [];
try {
  const { app, ctx } = ana, cdp = await ctx.newCDPSession(app);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const tap = async (x, y) => { await touch('touchStart', [x, y]); await app.waitForTimeout(60); await touch('touchEnd'); };
  const wait = (ms) => app.waitForTimeout(ms);
  const attr = (k) => app.evaluate((k) => document.querySelector('.app').hasAttribute(k), k);
  /** What of the app's shows over the page now, and what of it takes a press. */
  const marks = () => app.evaluate(() => ['.focus-exit', '.focus-more', '.focus-pause', '.focus-ask > *', '.focus-say', '.rail', '.place'].flatMap((q) => {
    const e = document.querySelector(q); if (!e) return [];
    const c = getComputedStyle(e), r = e.getBoundingClientRect(), on = r.width > 0 && c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > .05;
    return on ? [{ q, x: r.x, y: r.y, w: r.width, h: r.height, live: c.pointerEvents !== 'none' }] : [];
  }));
  const frame = async () => { for (const f of app.frames()) if (/\/play\/pg_/.test(f.url()) && await f.evaluate(() => Boolean(document.getElementById('ring'))).catch(() => false)) return f; throw new Error('no page on the stage'); };
  const own = async () => (await frame()).evaluate(() => Object.fromEntries(['#ring', '#up', '#down', '#told', '#top b', '#top button:nth-of-type(1)', '#top button:nth-of-type(2)', '#top button:nth-of-type(3)'].map((q) => { const e = document.querySelector(q), n = document.createRange(); n.selectNodeContents(e); const r = (q === '#top b' ? n : e).getBoundingClientRect(); return [q, { x: r.x, y: r.y, w: Math.min(r.width, e.getBoundingClientRect().width), h: r.height }]; })));
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const clear = async (says) => { const ms = await marks(), its = await own(); for (const m of ms) for (const [k, r] of Object.entries(its)) if (hits(m, r)) throw new Error(`${says}: ${m.q} ${JSON.stringify(m)} lies on the game's ${k} ${JSON.stringify(r)}`); return ms; };
  const presses = async () => (await frame()).evaluate(() => window.__presses);
  const ids = {}; for (const [k, html] of Object.entries(WORKS)) ids[k] = await put(ana, html.match(/<title>(.*?)<\/title>/)[1] + ' ' + k, html);
  /** On a screen of this size, once what stands there has settled: a list that a turned screen closes gives its history entry back, and would call off a load begun with it (opener.ts). */
  const open = async (k, width, height) => { await app.setViewportSize({ width, height }); await wait(800); await app.goto(`${ana.app.url().split('/').slice(0, 3).join('/')}/?p=${ids[k]}`); await until(() => attr('data-focus'), 'Focus'); await until(() => frame().catch(() => null), 'the game'); await wait(2600); };

  for (const [w, h] of SIZES) for (const k of ['game', 'snow', 'full']) {
    if ((k !== 'game' && ![412, 844].includes(w)) || !mine()) continue;
    const at = `${w}x${h} ${k}`;
    await open(k, w, h);
    check(await attr('data-game'), `${at}: known for a game`);
    // Hands off it: ✕ and ⋯ alone, clear of all it has, each at its own side below the top, each a press of 44.
    const rest = await clear(at + ', at rest');
    check(rest.length === 2 && rest.every((m) => m.live && m.w >= 44 && m.h >= 44 && m.y >= 112) && rest[0].x + 44 < w / 4 && rest[1].x > w * 3 / 4, `${at}: ✕ and ⋯, 44 each, clear of its words and controls: ${rest.map((m) => `${m.q} ${Math.round(m.x)},${Math.round(m.y)}`).join(' ')}`);
    said.push(`${at}: ${rest.map((m) => `${m.q} ${Math.round(m.x)},${Math.round(m.y)}`).join(' ')}`);
    await ana.shot(`${at}-1-rest`.replaceAll(' ', '-'));
    // Every other point of the screen is the game's, but for the sweep's 16 px at each side.
    const strays = await app.evaluate(() => { const out = []; for (let y = 2; y < innerHeight; y += 14) for (let x = 18; x < innerWidth - 17; x += 14) { const e = document.elementFromPoint(x, y); if (e?.tagName !== 'IFRAME' && !e?.closest('.focus-exit, .focus-more')) out.push(`${x},${y} ${e?.className}`); } return out; });
    check(!strays.length, `${at}: the rest of the screen is the game's ${strays.slice(0, 3)}`);
    // The stick held: they are gone, and a second finger just where ✕ stood is the game's.
    const ring = (await own())['#ring'], stick = [ring.x + ring.w / 2, ring.y + ring.h / 2], x = [rest[0].x + 22, rest[0].y + 22], before = (await presses()).length;
    await touch('touchStart', stick); await touch('touchMove', [stick[0] + 20, stick[1] - 10]); await wait(60);
    await touch('touchStart', [stick[0] + 20, stick[1] - 10], x); await wait(80); await touch('touchMove', [stick[0] + 21, stick[1] - 10]); await wait(400);
    check(await attr('data-focus') && (await presses()).length === before + 2, `${at}: with the stick held, a press where ✕ stood is the game's`);
    check((await marks()).length === 0, `${at}: nothing of the app's shows while it is played`); await ana.shot(`${at}-2-held`.replaceAll(' ', '-'));
    await wait(2200); check((await marks()).length === 0, `${at}: nor however long it is held`);
    await touch('touchEnd'); await wait(2600);
    check((await clear(at + ', let go')).length === 2, `${at}: let go, the way out is back`);
    // Called: the game stands back whole, with the rail, the pause, its place and the line around it, on the screen, off each other and off it; a press on it, and it has the screen again.
    const [, more] = await marks(); await tap(more.x + 22, more.y + 22); await wait(600);
    const up = await marks(), rail = up.find((m) => m.q === '.rail'), place = up.find((m) => m.q === '.place');
    check(rail?.live && place && up.some((m) => m.q === '.focus-pause') && up.some((m) => m.q === '.focus-ask > *') && !up.some((m) => m.q === '.focus-more'), `${at}: ⋯ brings the rail, the pause, the work's place and the line`);
    const stood = await app.evaluate(() => { const r = document.querySelector('.stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    check(stood.x >= 8 && stood.y >= 8 && stood.w / w >= .5 && Math.abs(stood.w / w - stood.h / h) < .01, `${at}: the game is whole, ${Math.round(stood.w / w * 100)}% of the screen`);
    for (const m of up) if (hits(m, stood)) throw new Error(`${at}: ${m.q} ${JSON.stringify(m)} lies on the game set back ${JSON.stringify(stood)}`);
    for (const m of up) { if (m.x < 0 || m.y < 0 || m.x + m.w > w + .5 || m.y + m.h > h + .5) throw new Error(`${at}: ${m.q} is off the screen ${JSON.stringify(m)}`); for (const o of up) if (o !== m && hits(m, o)) throw new Error(`${at}: ${m.q} ${JSON.stringify(m)} lies on ${o.q} ${JSON.stringify(o)}`); }
    check(Boolean(await ana.way()), `${at}: what may be said to the work is in the line`); await ana.shot(`${at}-3-called`.replaceAll(' ', '-'));
    const n = (await presses()).length; await tap(stood.x + stood.w / 2, stood.y + stood.h / 2); await wait(600);
    check((await presses()).length === n && !(await attr('data-back')) && await attr('data-focus'), `${at}: a press on the game set back gives it the screen, and is not one in it`);
    await tap(...stick); await wait(400);
    check((await presses()).length === n + 1 && (await marks()).length === 0 && await attr('data-focus'), `${at}: a press on the stick is the game's, and they go`);
    // The way out, in one press.
    await wait(2600); const [exit] = await marks(); await tap(exit.x + 22, exit.y + 22);
    await until(async () => !(await attr('data-focus')), 'out by ✕', 4000); check(true, `${at}: ✕ leads out`);
  }
  // A page that does not say it is a game.
  for (const [w, h] of [[412, 830], [390, 844]]) {
    if (!mine()) continue;
    await open('quiet', w, h); await wait(3000);
    const ms = await clear(`${w}x${h} untold`);
    check(ms.map((m) => m.q).join() === '.focus-exit,.focus-more', `${w}x${h} untold: ✕ stands clear of a stick with no words, and the line is not over it`); await ana.shot(`${w}x${h}-untold`);
    said.push(`${w}x${h} untold: ✕ y ${Math.round(ms[0].y)}`);
  }
  // Its own buttons at the foot: ✕ and ⋯ alone, off all of them, each of the page's a press of its own; what is said waits behind the ⋯.
  for (const [w, h] of [[402, 874], [390, 844], [360, 640]]) {
    if (!mine()) continue;
    const at = `${w}x${h} rows`; await app.setViewportSize({ width: w, height: h }); await wait(500); await app.goto(`${ana.app.url().split('/').slice(0, 3).join('/')}/?p=${ids.rows}`); await until(() => attr('data-focus'), 'Focus'); await wait(4200);
    const page = await (async () => { for (const f of app.frames()) if (/\/play\/pg_/.test(f.url()) && await f.evaluate(() => Boolean(window.__presses)).catch(() => false)) return f; })();
    const its = await page.evaluate(() => [...document.querySelectorAll('button, p')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, is: e.textContent.slice(0, 9) }; })), ms = await marks();
    check(ms.map((m) => m.q).join() === '.focus-exit,.focus-more', `${at}: ✕ and ⋯ alone are over it: ${ms.map((m) => m.q)}`);
    for (const m of ms) for (const r of its) if (hits(m, r)) throw new Error(`${at}: ${m.q} ${JSON.stringify(m)} lies on ${JSON.stringify(r)}`);
    for (const r of its.slice(1)) await tap(r.x + r.w / 2, r.y + r.h / 2);
    check((await page.evaluate(() => window.__presses.length)) === 6 && !(await attr('data-back')), `${at}: each of its buttons is pressed, and it stays whole`); await ana.shot(`${at}-1-rest`.replaceAll(' ', '-'));
    await app.locator('.focus-more').click(); await wait(600); check(Boolean(await ana.way()), `${at}: the line is there once it is set back`); await ana.shot(`${at}-2-called`.replaceAll(' ', '-')); await ana.whole();
  }
  check(!ana.errors.length, 'nothing thrown ' + ana.errors.slice(0, 2));
  console.log('play edge e2e ok\n' + said.join('\n'));
} finally { await done(); }
