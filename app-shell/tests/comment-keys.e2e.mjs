// What is said of a work, written on a phone's keys (docs/INTERACTION_SPEC.md §3): the field rests on them and stays there. A Home Screen app
// says the visible area is smaller while its window is still tall, and shrinks the window after, with nothing said of the visible area again:
// the field was left as far over the keys as the keys are high. In a browser tab the window stays, and the page may be carried up.
//   vite build && node tests/comment-keys.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, work } from './two.mjs';

const t = await two(8812), { ana, sql } = t, p = ana.app, W = 390, H = 844, KEYS = 500;
/** The keys a phone would draw, for whoever opens the screens. */
const drawn = (on) => p.evaluate(([on, y]) => { document.getElementById('kb-stand')?.remove(); if (!on) return; const d = document.createElement('div'); d.id = 'kb-stand'; d.style.cssText = `position:fixed;left:0;right:0;top:${y}px;height:400px;background:#4a4a50;z-index:99999`; document.body.appendChild(d); }, [on, KEYS]);
try {
  await p.setViewportSize({ width: W, height: H });
  const { id } = await ana.j('/api/pages', 'POST', { title: 'Harbour', subject: 'Harbour', color: '#22605a', html: work('Harbour', '#22605a', '#fff') });
  sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`);
  await ana.ctx.route(/\/api\/comments/, (r) => r.fulfill({ json: { count: 12, owner: false, items: Array.from({ length: 12 }, (_, i) => ({ id: 'c' + i, name: 'reader' + i, picture: '', text: 'A line about the tide, number ' + i, at: Date.now() - i * 60000, likes: 0, liked: false, disliked: false, mine: false, hearted: false, replies: [] })) } }));
  // The visible area, said as a phone says it: `__area(h, top)` tells of it, and nothing else does.
  await ana.ctx.addInitScript(() => {
    const v = Object.assign(new EventTarget(), { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => v });
    window.__area = (h, top) => { v.height = h; v.offsetTop = top; v.dispatchEvent(new Event('resize')); v.dispatchEvent(new Event('scroll')); };
  });
  const field = () => p.locator('.comments:not([data-falls]) .c-compose input'), seen = () => p.evaluate(() => { const b = document.querySelector('.comments:not([data-falls]) .c-compose').getBoundingClientRect(), s = document.querySelector('.comments:not([data-falls])').getBoundingClientRect(); return { top: Math.round(s.top), field: Math.round(b.top), foot: Math.round(b.bottom) }; });
  const from = {
    Lounge: async () => { await p.goto(t.BASE + '/'); const b = p.locator('.work-counts [aria-label=Comments]').first(); await b.waitFor(); await p.waitForTimeout(1200); await b.click(); },
    'its own screen': async () => { await p.goto(t.BASE + '/'); await p.getByRole('button', { name: /^Harbour/ }).first().click(); await p.locator('.app[data-view]').waitFor(); await p.waitForTimeout(1500); await p.locator('.view-acts').getByRole('button', { name: 'Comments' }).click(); },
  };
  for (const [where, open] of Object.entries(from)) {
    await p.setViewportSize({ width: W, height: H }); await open(); await p.locator('.comments .c-row').first().waitFor(); await p.waitForTimeout(900);
    const calm = await seen(); check(Math.abs(calm.foot - H) <= 1, `${where}: the field is at the foot (${calm.foot})`);

    // The Home Screen app: the area is said first, while the window is tall; the window follows and nobody says so.
    await field().focus(); await p.evaluate((h) => window.__area(h, 0), KEYS); await p.waitForTimeout(60); await p.setViewportSize({ width: W, height: KEYS }); await p.waitForTimeout(1000);
    const keys = await seen(); if (process.env.SHOTS) { await ana.shot(`home-${where.replace(/ /g, '-')}`); }
    check(Math.abs(keys.foot - KEYS) <= 1, `${where}, Home Screen: the field rests on the keys (its foot ${keys.foot}, the keys ${KEYS})`); check(keys.top >= 0 && keys.top < keys.field, `${where}, Home Screen: what was said stands over it (${keys.top})`);
    await field().fill('The light on the water'); await p.waitForTimeout(300); check(Math.abs((await seen()).foot - KEYS) <= 1, `${where}, Home Screen: it stays there while one writes`);
    await p.evaluate(() => document.activeElement.blur()); await p.evaluate((h) => window.__area(h, 0), H); await p.waitForTimeout(60); await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(1000);
    check(Math.abs((await seen()).foot - H) <= 1, `${where}, Home Screen: and goes down with the keys`);

    // A browser tab: the window stays, and the page may be carried up under the visible area.
    for (const pan of [0, 64]) {
      await field().focus(); await p.evaluate(([h, y]) => window.__area(h, y), [KEYS - pan, pan]); await p.waitForTimeout(900); const tab = await seen();
      if (process.env.SHOTS && !pan) { await drawn(true); await ana.shot(`tab-${where.replace(/ /g, '-')}`); await drawn(false); }
      check(Math.abs(tab.foot - KEYS) <= 1 && tab.top >= 0, `${where}, in a tab${pan ? ', carried up' : ''}: the field rests on the keys (${tab.foot})`);
      await p.evaluate(() => document.activeElement.blur()); await p.evaluate((h) => window.__area(h, 0), H); await p.waitForTimeout(900); check(Math.abs((await seen()).foot - H) <= 1, `${where}, in a tab: and goes down with them`);
    }
    await field().fill(''); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  }
  check(!ana.errors.length, `no errors ${ana.errors}`); console.log('comment-keys: all ok');
} finally { await t.done(); }
