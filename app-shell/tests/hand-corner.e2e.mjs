// The hand's place (owner 12-29, 12-30): bottom left of a work on its own screen, and over the whole one in the middle of the row on a phone, beside Back on a wide screen, off the work, in the hands and paused too. One press takes
// the work in hand, the next leads back to where it was pressed, and a paused work goes on from where it stood, never from its start.
//   node tests/hand-corner.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8875), { ana, ben, sql } = t;
try {
  const count = '<script>window.__id=Math.random();window.__n=0;setInterval(()=>window.__n++,50)<\/script></body>', now = Date.now(), ids = [];
  for (const [n, c] of [['Harbour', '#23405a'], ['Meadow', '#2f5a3a'], ['Kiln', '#6a3322']]) ids.push((await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff').replace('</body>', count) })).id);
  ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  const PHONE = { hand: '99,12,48,48', pause: '147,12,48,48', small: '147,12,48,48', play: '12,760,64,64', again: '88,764,56,56', card: '28,584,64,64', cardPlay: '104,584,128,64' };
  const DESK = { hand: '108,28,56,56', pause: '40,812,60,60', small: '32,828,28,28', play: '38,810,64,64', again: '116,812,60,60', card: '40,812,60,60', cardPlay: '112,812,128,60' };
  for (const [who, p, w] of [['a phone', ana, PHONE], ['a desk', ben, DESK]]) {
    const b = p.app, desk = w === DESK, onCard = desk ? '.beside-hand' : '.view-hand', cardPlay = desk ? '.beside-play' : '.view-play', id = ids[0];
    const at = (e) => b.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? [r.x, r.y, r.width, r.height].map(Math.round).join() : null; }, e);
    /** It lies there, whole and plain, and a finger there reaches it. */
    const plain = (e) => b.evaluate((q) => { const x = document.querySelector(q), r = x.getBoundingClientRect(), s = getComputedStyle(x); return s.visibility === 'visible' && Number(s.opacity) === 1 && r.width >= 44 && r.height >= 44 && x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, e);
    const stands = async (e, want, what) => { let got; try { await until(async () => (got = await at(e)) === want, what, 3000); } catch { /* said below */ } check(got === want, `${who}, ${what}: ${e} at ${got}, meant ${want}`); };
    const is = () => b.evaluate(() => { const a = document.querySelector('.app'); return { hands: a.hasAttribute('data-focus'), framed: Boolean(document.querySelector('.view-play, .beside-play')) && !a.hasAttribute('data-focus'), pressed: document.querySelector('.focus-hand')?.getAttribute('aria-pressed') ?? null, paused: Boolean(document.querySelector('.pause')) }; });
    /** The work's own clock, in its frame: the address of the app names the work too. */
    const clock = async () => { const f = b.frames().find((x) => x !== b.mainFrame() && x.url().includes(id)), c = await f?.evaluate(() => ({ id: window.__id, n: window.__n })); check(c?.id && c.n > 0, `${who}: its clock can be read ${JSON.stringify(c)}`); return c; };
    const home = async (what) => { await b.waitForTimeout(900); const s = await is(); check(s.framed && !s.hands, `${who}, ${what}: its own screen again ${JSON.stringify(s)}`); };
    await b.goto(t.BASE + '/'); await b.locator(`.work .card[data-page="${id}"]`).first().click(); await b.locator(cardPlay).waitFor(); await b.waitForTimeout(1500);
    await stands(onCard, w.card, 'on its card'); await stands(cardPlay, w.cardPlay, 'on its card'); check(await plain(onCard), `${who}: it can be pressed there`); await p.shot('card'); const first = await clock();
    await b.locator(onCard).click(); await b.waitForTimeout(900); let s = await is(); check(s.hands && s.pressed === 'true', `${who}: one press on the card and the work is in the hands ${JSON.stringify(s)}`); await stands('.focus-hand', w.hand, 'in the hands'); await p.shot('hands');
    check((await clock()).id === first.id, `${who}: the same frame, never loaded again`);
    await b.locator('.focus-hand').click(); await home('the hand again'); await b.locator(onCard).click(); await b.waitForTimeout(900); await b.locator('.focus-exit').click(); await home('Back out of the hands');
    await b.locator(cardPlay).click(); await b.waitForTimeout(900); if (await b.evaluate(() => document.querySelector('.app').hasAttribute('data-small'))) await (desk ? b.mouse.move(700, 400) : b.touchscreen.tap(195, 300));
    await stands('.focus-hand', w.hand, 'over the whole screen'); await stands('.focus-pause', w.pause, 'over the whole screen'); await p.shot('whole');
    if (desk) await b.mouse.move(700, 405); await (desk ? until(() => b.evaluate(() => document.querySelector('.app').hasAttribute('data-small')), 'the rest drawn down', 9000) : b.waitForTimeout(4200)); check(desk || !await b.evaluate(() => document.querySelector('.app').hasAttribute('data-small')), `${who}: in the row nothing has to draw down`); await stands('.focus-pause', w.small, 'at rest'); await stands('.focus-hand', w.hand, 'at rest'); check(await plain('.focus-hand'), `${who}: it is whole and plain at rest`); await p.shot('rest');
    // Paused: it does not leave its place, and what starts the work over is nowhere near it.
    await b.locator('.focus-pause').click(); await b.locator('.pause').waitFor(); await b.waitForTimeout(500);
    await stands('.focus-hand', w.hand, 'paused'); check(await plain('.focus-hand'), `${who}: paused, a finger there reaches the hand`); await stands('.pause-play', w.play, 'paused'); await stands('.pause-again', w.again, 'paused'); check((await is()).pressed === 'false', `${who}: paused, it is in nobody's hands`); await p.shot('paused');
    const stood = await clock(); await b.locator('.focus-hand').click(); await b.waitForTimeout(900); s = await is(); const on = await clock();
    check(s.hands && !s.paused && s.pressed === 'true', `${who}: a press there goes on, in the hands ${JSON.stringify(s)}`); check(on.id === first.id && on.n > stood.n, `${who}: from where it stood, not from its start ${JSON.stringify([stood, on])}`); await p.shot('goes-on');
    // Paused out of the hands themselves, it goes on in them.
    await b.keyboard.press('Escape'); await b.waitForTimeout(700); if ((await is()).paused) { await b.locator('.focus-hand').click(); await b.waitForTimeout(600); s = await is(); check(s.hands && !s.paused, `${who}: paused in the hands, it goes on in them ${JSON.stringify(s)}`); }
  }
  check(![ana, ben].flatMap((x) => x.errors).filter((e) => !/sandboxed/.test(e)).length, 'no error in the app'); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await ben.shot('failed'); await t.done(); process.exit(1); }
