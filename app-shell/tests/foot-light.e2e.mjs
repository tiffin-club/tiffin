// What stands at the foot of a work is read over what is under it there (src/play/bridge.client.js footTone, web/src/styles.css
// data-light-foot): a work light above and dark below, the other way round, one light, one drawn on a canvas, one whose words send the marks
// up onto another part of it, and one scrolled from light to dark. Set back, they stand on the app's own ground and not on it. On a phone and at a desk, in a real browser on the real worker (tests/two.mjs).
//   vite build && node tests/foot-light.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until } from './two.mjs';

const { sql, ana, ben, connect, put, done } = await two(8839);
const page = (body, css = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>High water</title><style>html,body{margin:0}h1{position:absolute;left:24px;top:64px;margin:0;font:600 32px/1.1 Georgia,serif}svg,canvas{position:absolute;inset:0;width:100%;height:100%}${css}</style></head><body>${body}<h1>High water</h1></body></html>`;
const sea = (sky, water, ink) => page(`<svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A sea"><rect width="390" height="844" fill="${sky}"/><path d="M0 480Q98 456 195 480T390 480V844H0Z" fill="${water}"/></svg>`, `body{background:${sky};color:${ink}}`);
const WORKS = [
  ['light sky, dark water', sea('#f2dcc2', '#2c6b73', '#3b2a20'), 'light', 'white'],
  ['night sky, pale sand', sea('#10151f', '#ead9bd', '#fff'), 'dark', 'ink'],
  ['light all through', page('', 'body{background:#f4efe6;color:#222;min-height:60vh}'), 'light', 'ink'],
  ['drawn on a canvas, dark below', page('<canvas id="c" width="390" height="844"></canvas><script>var g=c.getContext("2d");g.fillStyle="#f2dcc2";g.fillRect(0,0,390,844);g.fillStyle="#182430";g.fillRect(0,480,390,364)</script>', 'body{background:#f2dcc2;color:#222}'), 'light', 'white'],
  ['its words at the foot, the marks up on the light part', page('<div style="position:fixed;inset:auto 0 0;height:180px;background:#14202b;color:#fff"><p style="margin:0;padding:24px;font:400 18px/28px Georgia">Spring tide at 18:04, and the bar dries at low water. Moor on the north side, keep two lines ashore, and leave before the turn of the tide on the day.</p></div>', 'body{background:#f4efe6;color:#222;min-height:60vh}'), 'light', null],
];
try {
  for (const p of [ana, ben]) {
    connect(p); await p.app.route('**/api/hear', (r) => r.fulfill({ json: { ok: true } })); const at = p.app.viewportSize().width >= 720 ? 'a desk' : 'a phone';
    const ink = () => p.app.evaluate(() => {
      const of = (s) => { const e = document.querySelector(s); if (!e) return null; const [r, g, b] = getComputedStyle(e).color.match(/[\d.]+/g).map(Number); return (r + g + b) / 3 > 150 ? 'white' : 'ink'; }, mid = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return Math.round(b.top + b.height / 2); };
      return { x: of('.focus-exit i'), line: of('.focus-say i'), more: of('.focus-more i'), glass: /brightness/.test(getComputedStyle(document.querySelector('.focus-exit i')).backdropFilter) ? 'white' : 'ink', top: document.documentElement.hasAttribute('data-light-page') ? 'light' : 'dark', at: mid('.focus-exit'), moreAt: mid('.focus-more') };
    });
    const tall = p.app.viewportSize().height;
    for (const [n, html, top, said] of WORKS) {
      const id = await put(p, 'High water', html); sql(`DELETE FROM page_checks WHERE page_id = '${id}';`); await p.play(id);
      // Where its own words send them, the light part or the dark one, the marks are read over that.
      let now = null; const over = (y) => said ?? (y < tall - 180 ? 'ink' : 'white'), right = () => now.top === top && [now.x, now.line, now.glass].every((c) => (c ?? over(now.at)) === over(now.at)) && now.more === over(now.moreAt);
      await until(async () => { now = await ink(); return right(); }, n).catch(() => undefined);
      await p.app.waitForTimeout(600); now = await ink(); check(right(), `${at}, ${n}: ${over(now.at)} marks, the ⋯ ${over(now.moreAt)}, ${top} above; at ${now.at} and ${now.moreAt}`); await p.shot(n.replace(/[^a-z]+/g, '-'));
    }
    await p.back(); check(await p.app.evaluate(() => getComputedStyle(document.querySelector('.focus-exit i')).color === getComputedStyle(document.querySelector('.ask-bar')).color), `${at}: set back, they are the app's own colour, on its ground`); await p.shot('set-back'); await p.whole();
    // Scrolled, what is under them is another part of the page.
    const id = await put(p, 'High water', page('<i></i>', 'body{background:#f4efe6;color:#222}i{display:block;height:200vh;margin-top:100vh;background:#14202b}')); await p.play(id);
    await until(async () => (await ink()).x === 'ink', `${at}: dark marks on its light part`);
    const f = p.app.frames().find((x) => x.url().includes(`/play/${id}`)); await f.evaluate(() => scrollTo(0, innerHeight * 1.5));
    await until(async () => (await ink()).x === 'white', `${at}: white ones once its dark part is under them`); check(true, `${at}: they follow the page as it is scrolled`);
  }
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
