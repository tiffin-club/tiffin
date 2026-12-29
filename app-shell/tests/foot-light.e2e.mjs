// What the app stands over a work is read whatever the work is (web/src/rowed.ts): a work light above and dark below, the other way round, one light, one drawn
// on a canvas, one with its words at the foot. On a phone the marks stand in their row, on the app's own ground, in its dark look and its light one; at a desk, at
// the sides of the work. In a real browser on the real worker (tests/two.mjs).
//   vite build && node tests/foot-light.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two } from './two.mjs';

const { sql, ana, ben, connect, put, done } = await two(8839);
const page = (body, css = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>High water</title><style>html,body{margin:0}h1{position:absolute;left:24px;top:64px;margin:0;font:600 32px/1.1 Georgia,serif}svg,canvas{position:absolute;inset:0;width:100%;height:100%}${css}</style></head><body>${body}<h1>High water</h1></body></html>`;
const sea = (sky, water, ink) => page(`<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A sea"><rect width="390" height="844" fill="${sky}"/><path d="M0 480Q98 456 195 480T390 480V844H0Z" fill="${water}"/></svg>`, `body{background:${sky};color:${ink}}`);
const WORKS = [
  ['light sky, dark water', sea('#f2dcc2', '#2c6b73', '#3b2a20')],
  ['night sky, pale sand', sea('#10151f', '#ead9bd', '#fff')],
  ['light all through', page('', 'body{background:#f4efe6;color:#222;min-height:60vh}')],
  ['drawn on a canvas, dark below', page('<canvas id="c" width="390" height="844"></canvas><script>var g=c.getContext("2d");g.fillStyle="#f2dcc2";g.fillRect(0,0,390,844);g.fillStyle="#182430";g.fillRect(0,480,390,364)</script>', 'body{background:#f2dcc2;color:#222}')],
  ['its words at the foot', page('<div style="position:fixed;inset:auto 0 0;height:180px;background:#14202b;color:#fff"><p style="margin:0;padding:24px;font:400 18px/28px Georgia">Spring tide at 18:04, and the bar dries at low water. Moor on the north side, keep two lines ashore, and leave before the turn of the tide on the day.</p></div>', 'body{background:#f4efe6;color:#222;min-height:60vh}')],
];
try {
  for (const p of [ana, ben]) {
    connect(p); await p.app.route('**/api/hear', (r) => r.fulfill({ json: { ok: true } })); const phone = p.app.viewportSize().width < 720, at = phone ? 'a phone' : 'a desk';
    /** Each mark against its glass as they are on the screen, the brightest and the darkest there: all from one picture, as they came (at a desk they draw down after a while). */
    let seen; const take = async () => { const at = await p.app.evaluate(() => Object.fromEntries(['.focus-exit', '.focus-hand', '.focus-more', '.focus-say'].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, [Math.round(r.x + r.width / 2 - 12), Math.round(r.y + r.height / 2 - 12)]]; }))); seen = { at, shot: (await p.app.screenshot()).toString('base64') }; };
    const reads = (e) => p.app.evaluate(async ([b, [x0, y0]]) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))])), k = i.width / innerWidth, x = new OffscreenCanvas(i.width, i.height).getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(x0 * k, y0 * k, 24 * k, 24 * k).data, l = []; for (let k = 0; k < d.length; k += 4) l.push([.2126, .7152, .0722].reduce((s, w, j) => { const v = d[k + j] / 255; return s + w * (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0)); return (Math.max(...l) + .05) / (Math.min(...l) + .05); }, [seen.shot, seen.at[e]]);
    const inks = () => p.app.evaluate(() => ['.focus-exit', '.focus-hand', '.focus-more', '.focus-say'].map((q) => { const e = document.querySelector(q + ' i'), [r, g, b] = getComputedStyle(e).color.match(/[\d.]+/g).map(Number), on = e.parentElement.getAttribute('aria-pressed') === 'true'; return ((r + g + b) / 3 > 150) !== on ? 'white' : 'ink'; }).join());
    for (const look of phone ? ['dark', 'light'] : ['dark']) {
      await p.app.evaluate((l) => localStorage.setItem('tiffin.look', l), look); const want = Array(4).fill(look === 'dark' ? 'white' : 'ink').join();
      for (const [n, html] of WORKS) {
        const id = await put(p, 'High water', html); sql(`DELETE FROM page_checks WHERE page_id = '${id}';`); await p.play(id); await p.app.waitForTimeout(1200); await take();
        check(await p.app.evaluate(() => document.documentElement.dataset.look) === look, `${at}: the ${look} look`);
        const got = await inks(); if (phone) check(got === want, `${at}, ${look}, ${n}: every mark is ${want.split(',')[0]} on the app's own ground ${got}`);
        for (const e of ['.focus-exit', '.focus-hand', '.focus-more', '.focus-say']) { const c = await reads(e); check(c >= 4.5, `${at}, ${look}, ${n}: ${e} reads on its glass, ${c.toFixed(1)} to 1`); }
        await p.shot(`${look}-${n.replace(/[^a-z]+/g, '-')}`);
      }
    }
  }
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
