// One work, one frame: from the Lounge's grid to its card, the whole screen, the hands, on its side and back, it is never loaded again, and it is
// seen where it should be at every step.
//   node tests/one-frame.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8869), { ana, sql } = t, who = process.env.DESK ? [ana, t.ben].find((x) => x.app.viewportSize().width >= 700) : [ana, t.ben].find((x) => x.app.viewportSize().width < 700);
try {
  const count = '<script>window.__id=Math.random();window.__n=0;window.__hits=0;setInterval(()=>window.__n++,50);addEventListener("click",()=>window.__hits++)<\/script></body>';
  const make = async (title, color) => (await ana.j('/api/pages', 'POST', { title, subject: title, color, html: work(title, color, '#fff').replace('</body>', count) })).id, now = Date.now();
  const ids = [await make('Harbour', '#c22a1e'), await make('Meadow', '#2f5a3a'), await make('Kiln', '#23405a')]; ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  const b = who.app, W = b.viewportSize().width, H = b.viewportSize().height, c = await b.context().newCDPSession(b), touch = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { at: [r.x, r.y, r.width, r.height].map(Math.round), seen: s.visibility === 'visible' && Number(s.opacity) > .9, by: e.parentElement.className }; };
  /** Every frame of the work that is there now; one on its way out is none. */
  const frames = async () => (await Promise.all(b.frames().filter((f) => f.url().includes(on)).map(async (f) => { try { return { ...(await f.evaluate(() => ({ id: window.__id, n: window.__n, hits: window.__hits, inner: [innerWidth, innerHeight].join() }))), box: await (await f.frameElement()).evaluate(seen) }; } catch { return null; } }))).filter(Boolean);
  await b.goto(t.BASE + '/'); await until(() => b.evaluate(() => document.querySelector('.work .card-live[data-drawn]')), 'it plays in the grid'); await b.waitForTimeout(1500); const on = await b.locator('.work .slot:has(> .card-live[data-drawn]) > .card').first().getAttribute('data-page');
  const first = (await frames())[0]; let was = first.n;
  const same = async (what, box) => { await b.waitForTimeout(700); const all = await frames(), f = all.find((x) => x.id === first.id); await who.shot(what.replace(/\W+/g, '-')); check(all.length === 1 && f && f.n > was + 5 && f.box.seen, `${what}: the same frame, and it goes on ${JSON.stringify(all)}`); was = f.n; if (typeof box === 'function') box = await box(); /* Laid out once, as the whole screen has it, it runs on under the foot of its card, which cuts it. */ if (box) check(f.box.at.every((v, i) => (i === 3 ? v >= box[i] - 1 : Math.abs(v - box[i]) <= 1)), `${what}: it lies where it should ${f.box.at} / ${box}`); return f; };
  const reel = () => b.evaluate(() => { const r = document.querySelector('.reel').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); });
  await b.locator(`.work .card[data-page="${on}"]`).first().click(); await b.waitForTimeout(500); await same('its card', reel);
  await b.locator('.view-play, .beside-play').first().click(); await b.waitForTimeout(500); const ROW = 68; await same('the whole screen', process.env.DESK ? null : [0, ROW, W, H - ROW]);
  if (!process.env.DESK) {
    await touch('touchStart', [[195, 600]]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [[195, 600 - i * 25]]); await b.waitForTimeout(20); } await b.waitForTimeout(100);
    const mid = (await frames())[0].box.at, leaf = await b.evaluate(() => Math.round(document.querySelector('.reel .leaf[data-rel="0"]').getBoundingClientRect().y)); check(Math.abs(mid[1] - leaf) <= 1 && leaf < -50, `half turned, it goes with the finger ${mid} / ${leaf}`); await who.shot('turning');
    for (let i = 5; i >= 0; i--) { await touch('touchMove', [[195, 600 - i * 25]]); await b.waitForTimeout(40); } await touch('touchEnd', []); await b.waitForTimeout(700); await same('turned back', [0, ROW, W, H - ROW]);
    await b.locator('.focus-hand').click(); await b.waitForTimeout(700); await b.touchscreen.tap(200, 300); const h = await same('in the hands', [0, ROW, W, H - ROW]); check(h.hits === 1, 'and a tap is its own'); await b.locator('.focus-hand').click(); await b.waitForTimeout(400); await same('out of the hands', [0, ROW, W, H - ROW]);
    await b.keyboard.press('r'); await b.waitForTimeout(900); const l = await same('on its side', [0, ROW, W, H - ROW]); check(l.inner === `${H - ROW},${W}`, `laid out wide ${l.inner}`); await b.keyboard.press('r'); await b.waitForTimeout(700); await same('stood up', [0, ROW, W, H - ROW]);
  }
  await b.locator('.focus-exit').click(); await b.waitForTimeout(300); await same('back in its card', reel); 
  // Laid out anew it draws itself anew, and holds up the way home: only once it is there.
  let f = null; for (const x of b.frames()) if (await Promise.race([x.evaluate(() => window.__id).catch(() => 0), new Promise((r) => setTimeout(r, 800))]) === first.id) f = x; await f?.evaluate(() => { window.__sized = 0; addEventListener('resize', () => { window.__sized ||= Date.now(); }); });
  const left = Date.now(); await b.locator('.view-back, .beside-back').first().click(); await b.waitForTimeout(900); const sized = f ? await f.evaluate(() => window.__sized) : 0; check(f && (!sized || sized - left > 300), `on its way home it stays laid out as it was: ${sized ? sized - left : 'no'} ms`); await same('back in the grid', first.box.at);
  // On to another, two away: its own frame is let go, and the grid stands on the one left.
  await b.locator(`.work .card[data-page="${on}"]`).first().click(); await b.locator('.view-play, .beside-play').first().click(); await b.waitForTimeout(800); await b.keyboard.press('ArrowDown'); await b.waitForTimeout(900); await b.keyboard.press('ArrowDown'); await b.waitForTimeout(1500); await who.shot('two-on');
  await b.keyboard.press('ArrowUp'); await b.waitForTimeout(900); await b.keyboard.press('ArrowUp'); await until(async () => { const f = (await frames()).filter((x) => x.box.seen); return f.length === 1 && f[0].box.at[0] === (process.env.DESK ? f[0].box.at[0] : 0); }, 'come back to, it plays'); await b.waitForTimeout(900); await who.shot('come-back-to');
  check(!who.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${who.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await who.shot('failed'); await t.done(); process.exit(1); }
