// The press of the app's buttons as a finger holds them: four pixels in, there within 190 ms, back and never past;
// over a work that is played a spring's, further in and back past its size once. On a phone and at a desk, on the real worker (tests/two.mjs).
//   vite build && node tests/press.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, work } from './two.mjs';

const { BASE, ana, ben, sql, connect, put, done } = await two(8842);
try {
  for (const [p, name] of [[ana, 'phone'], [ben, 'desk']]) {
    const { app } = p; connect(p); const id = await put(p, 'Red kite', work('Red kite', '#C8452E', '#fff')); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`);
    /** Held for 300 ms and let go: how much is off each way, when it is in, when it is back, and whether it was ever larger than it is. */
    const hold = async (what, on, part = on, played = false) => {
      const b = app.locator(on).first(); await b.waitFor({ timeout: 12_000 }); await app.waitForTimeout(900); const r = await b.boundingBox();
      await app.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await app.waitForTimeout(300);
      await app.evaluate((s) => { const e = document.querySelector(s), l = window.__g = { w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, down: 0, up: 0, at: [] }; addEventListener('pointerdown', () => { l.down = performance.now(); }, { once: true, capture: true }); addEventListener('pointerup', () => { l.up = performance.now(); }, { once: true, capture: true }); addEventListener('click', (q) => { q.preventDefault(); q.stopImmediatePropagation(); }, { once: true, capture: true }); const f = () => { const q = e.getBoundingClientRect(); l.at.push([performance.now(), q.width, q.height]); if (!l.up || performance.now() - l.up < 620) requestAnimationFrame(f); }; f(); }, part);
      await app.mouse.down(); await app.waitForTimeout(300); await p.shot(`press-${what}`); await app.mouse.up(); await app.waitForTimeout(700);
      const g = await app.evaluate(() => window.__g), held = g.at.filter((x) => x[0] > g.down + 240 && x[0] < g.up).at(-1), last = g.at.at(-1), into = g.at.find((x) => x[0] > g.down && g.w - x[1] > 3.6)?.[0] - g.down;
      if (played) {
        const most = Math.max(...g.at.filter((x) => x[0] > g.up).map((x) => x[1])), half = g.at.find((x) => x[0] > g.down && g.w - x[1] > g.w * .06)?.[0] - g.down;
        check(held && Math.abs(held[1] / g.w - .88) < .01 && half < 180, `${name}: ${what}, ${Math.round(g.w)} px, goes in to ${held ? (held[1] / g.w).toFixed(3) : '-'} of itself, half of it after ${Math.round(half)} ms`);
        check(most / g.w > 1.01 && most / g.w < 1.045 && Math.abs(last[1] - g.w) < .15, `${name}: ${what}, let go, goes past its size once, to ${(most / g.w).toFixed(3)}, and rests where it was`);
        return;
      }
      check(held && Math.abs(g.w - held[1] - 4) < .35 && Math.abs(g.h - held[2] - 4) < .35, `${name}: ${what}, ${Math.round(g.w)} by ${Math.round(g.h)}, goes in by ${held ? (g.w - held[1]).toFixed(1) : '-'} and ${held ? (g.h - held[2]).toFixed(1) : '-'} px`);
      check(into < 230 && Math.abs(last[1] - g.w) < .1 && Math.max(...g.at.map((x) => x[1])) < g.w + .1, `${name}: ${what} is in after ${Math.round(into)} ms, back in its place, and never larger than it is`);
    };
    await app.goto(BASE + '/'); await hold('places', '.tabs'); await hold('play', '.lead-play'); await hold('like', '.work-counts button[aria-label="Like"]');
    await app.locator('.lead-play').first().click(); await app.locator('.focus-exit').waitFor({ timeout: 12_000 }); await app.mouse.move(200, 400);
    for (const [what, on] of [['back', '.focus-exit'], ['pause', '.focus-pause'], ...(name === 'phone' ? [['full', '.focus-full']] : [])]) await hold(what, on, `${on} i`, true);
    await app.locator('.focus-pause').click(); await hold('paused', '.pause-play', '.pause-play i', true);
    check(p.errors.length === 0, `${name}: no error on the page ${p.errors.join(' | ')}`);
  }
} finally { await done(); }
