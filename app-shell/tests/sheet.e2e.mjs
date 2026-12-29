// What is said of a work, in a sheet that goes with the finger, in a real browser with real touch on the real worker: a short slow drag comes
// back, one past a quarter of its height closes it, a flick closes it, a sheet on its way is caught, and its list scrolls (docs/INTERACTION_SPEC.md §3).
//   vite build && node tests/sheet.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const t = await two(8806), { ana, sql } = t, p = ana.app;
try {
  await p.setViewportSize({ width: 390, height: 844 });
  const { id } = await ana.j('/api/pages', 'POST', { title: 'Harbour', subject: 'Harbour', color: '#22605a', html: work('Harbour', '#22605a', '#fff') });
  sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`);
  await ana.ctx.route(/\/api\/comments/, (r) => r.fulfill({ json: { count: 30, owner: false, items: Array.from({ length: 30 }, (_, i) => ({ id: 'c' + i, name: 'reader' + i, picture: '', text: 'A line about the tide, number ' + i, at: Date.now() - i * 60000, likes: 0, liked: false, disliked: false, hearted: false, mine: false, maker: false, replies: [] })) } }));
  await p.goto(t.BASE + '/'); const says = p.locator('.work-counts [aria-label=Comments]').first(); await says.waitFor(); await p.waitForTimeout(1500);
  const cdp = await ana.ctx.newCDPSession(p), touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
  const drag = async (from, to, steps, gap) => { await touch('touchStart', from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from + ((to - from) * i) / steps); await p.waitForTimeout(gap); } };
  const sheet = p.locator('.comments'), top = () => sheet.evaluate((e) => Math.round(e.getBoundingClientRect().top)), gone = async (m) => { await until(async () => !(await sheet.count()), m, 3000); check(true, m); };
  const open = async () => { await says.click(); await p.locator('.comments .c-row').first().waitFor(); await p.waitForTimeout(900); return top(); };

  const rest = await open(), h = await sheet.evaluate((e) => e.offsetHeight); await ana.shot('1-up');
  await drag(rest + 12, rest + 92, 8, 40); const mid = await top(); check(Math.abs(mid - rest - 80) <= 8, `under a finger 80 px down it is ${mid - rest} px down`); await p.waitForTimeout(200); await touch('touchEnd');
  await p.waitForTimeout(900); check(await sheet.count() === 1 && Math.abs(await top() - rest) <= 1, 'a short slow drag comes back');
  // Let go and caught again on its way back, it stays under the finger.
  await drag(rest + 12, rest + 112, 8, 40); await p.waitForTimeout(200); await touch('touchEnd'); await p.waitForTimeout(60); await touch('touchStart', rest + 130); const at = await top(); await p.waitForTimeout(300);
  check(at - rest > 10 && Math.abs(await top() - at) <= 1, `caught on its way, it stays (${at - rest})`); await touch('touchEnd'); await p.waitForTimeout(900); check(Math.abs(await top() - rest) <= 1, 'and goes back once it is let go');
  await p.locator('.c-list').evaluate((e) => { e.scrollTop = 400; }); await p.waitForTimeout(300); await drag(rest + 200, rest + 320, 8, 30); await touch('touchEnd'); await p.waitForTimeout(700);
  check(Math.abs(await top() - rest) <= 1 && await p.locator('.c-list').evaluate((e) => e.scrollTop) < 400, 'its list scrolls, and it stays');
  await drag(rest + 12, rest + 12 + Math.round(h * .3), 12, 40); await touch('touchEnd'); await gone('past a quarter of its height it closes');
  await p.waitForTimeout(500); await open(); await drag(rest + 12, rest + 72, 3, 16); await touch('touchEnd'); await gone('a flick closes it');
  check(!ana.errors.length, `no errors ${ana.errors}`); console.log('sheet: all ok');
} finally { await t.done(); }
