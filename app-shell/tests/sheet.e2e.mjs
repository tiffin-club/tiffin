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
  // A flick says when each of its touches was, 16 ms apart: how fast it is must not hang on how fast the machine sends them.
  const flick = async (from, to, steps) => { const t0 = Date.now() / 1000; for (let i = 0; i <= steps + 1; i++) await cdp.send('Input.dispatchTouchEvent', { type: i === 0 ? 'touchStart' : i > steps ? 'touchEnd' : 'touchMove', touchPoints: i > steps ? [] : [{ x: 195, y: from + ((to - from) * i) / steps }], timestamp: t0 + i * .016 }); };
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
  await p.waitForTimeout(500); await open(); await flick(rest + 12, rest + 72, 3); await gone('a flick closes it');
  // As far and slow, it is no flick.
  await p.waitForTimeout(500); await open(); await drag(rest + 12, rest + 72, 8, 60); await p.waitForTimeout(200); await touch('touchEnd'); await p.waitForTimeout(900); check(await sheet.count() === 1, 'as far and slow, it stays'); await p.keyboard.press('Escape'); await gone('and goes by Escape');
  // Closed any other way it goes down too, and what is under it answers meanwhile.
  const falls = async (press, m) => {
    await p.evaluate(() => { window.tops = []; const t0 = performance.now(); (function f() { const e = document.querySelector('[data-falls].comments, [data-falls].share'); if (e) window.tops.push(Math.round(e.getBoundingClientRect().top)); if (performance.now() - t0 < 1400) requestAnimationFrame(f); })(); });
    await press(); await p.waitForTimeout(1500); const tops = await p.evaluate(() => window.tops);
    check(tops.length > 5 && tops.every((y, i) => !i || y >= tops[i - 1]) && tops.at(-1) - tops[0] > 200 && await p.locator('[data-falls]').count() === 0, `${m}: it goes down (${tops[0]} to ${tops.at(-1)}, ${tops.length} frames) and is gone`);
  };
  await p.waitForTimeout(900); await open(); await falls(() => p.touchscreen.tap(195, 60), 'pressed outside'); await open(); await falls(() => p.keyboard.press('Escape'), 'by Escape'); await open(); await falls(() => p.goBack(), 'by Back');
  // Under the work in its frame it has two places: its handle goes up with the finger, and no sooner.
  await p.locator('.strip [data-card], .strip .lead').first().waitFor({ timeout: 2000 }).catch(() => undefined); await p.getByRole('button', { name: /^Harbour/ }).first().click(); await p.locator('.app[data-view]').waitFor(); await p.waitForTimeout(1500);
  await p.locator('.app[data-view]').getByRole('button', { name: 'Comments' }).first().click(); await p.locator('.comments[data-under]').waitFor(); await p.waitForTimeout(1000); await ana.shot('2-under');
  const foot = () => p.locator('.comments .c-compose').evaluate((e) => Math.round(e.getBoundingClientRect().bottom)), low = await top(), sat = await foot(); await drag(low + 16, low - 44, 6, 40); const rises = low - await top(); check(Math.abs(rises - 60) <= 8 && Math.abs(await foot() - sat) <= 1, `60 px up under the finger it is ${rises} px up, its line where it was`); await p.waitForTimeout(200); await ana.shot('3-raised');
  await touch('touchEnd'); await p.waitForTimeout(900); check(Math.abs(await top() - low) <= 1, 'let go near its low place, it goes back there');
  await drag(low + 16, low - 184, 10, 30); await p.waitForTimeout(200); await touch('touchEnd'); await p.waitForTimeout(900); const high = await top(); check(high < low - 200 && Math.abs(await foot() - sat) <= 1, `past the middle it goes up (${high}), its line at the foot still`);
  await p.getByRole('button', { name: 'Comments, lower' }).click(); await p.waitForTimeout(900); check(Math.abs(await top() - low) <= 1, 'a press on the handle takes it down again'); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
  // The sheet to share by goes with the finger as well.
  await p.goto(`${t.BASE}/?p=${id}`); await p.locator('.focus-more').waitFor(); await p.waitForTimeout(2500); const share = p.locator('.share:not([data-falls])'), toShare = async () => { if (!(await p.locator('.about').count())) await p.locator('.focus-more').click(); await p.locator('.about').getByRole('button', { name: 'Share' }).click(); await share.waitFor(); await p.waitForTimeout(900); return share.evaluate((e) => Math.round(e.getBoundingClientRect().top)); };
  const stood = await toShare(); await drag(stood + 12, stood + 92, 8, 40); const went = await share.evaluate((e) => Math.round(e.getBoundingClientRect().top)) - stood; check(Math.abs(went - 80) <= 8, `under a finger 80 px down, the sheet to share by is ${went} px down`); await p.waitForTimeout(200); await touch('touchEnd'); await p.waitForTimeout(900);
  await drag(stood + 12, stood + 180, 6, 20); await touch('touchEnd'); await until(async () => !(await share.count()), 'let go lower, it closes', 3000); await p.waitForTimeout(600);
  await toShare(); await falls(() => p.touchscreen.tap(195, 40), 'pressed outside, to share');
  check(!ana.errors.length, `no errors ${ana.errors}`); console.log('sheet: all ok');
} finally { await t.done(); }
