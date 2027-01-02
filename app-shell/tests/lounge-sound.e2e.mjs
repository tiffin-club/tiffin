// What is heard in the app (web/src/sound/heard.ts, src/play/sound.ts), in a real browser that lets nothing sound before a touch: silent until
// the first touch anywhere, then the work on the screen and no other, from its card in the Lounge into the whole screen and back
// without a break; gone soon after it is left; one switch for all, and one volume, kept.
//   node tests/lounge-sound.e2e.mjs        (SHOTS=<dir> to keep screenshots; DESK=1: at a desk)
import { check, two, until, work } from './two.mjs';
const t = await two(process.env.DESK ? 8878 : 8877), { ana, sql } = t, who = [ana, t.ben].find((x) => (x.app.viewportSize().width >= 700) === Boolean(process.env.DESK));
const tone = (() => { const n = 16000, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); for (let i = 0; i < n; i++) b[44 + i] = 128 + 90 * Math.sin(2 * Math.PI * 440 * i / 8000); return 'data:audio/wav;base64,' + b.toString('base64'); })();
/** Laid under every script of a page, tiffin's too: what reaches a context's end and what of its media is heard, every 10 ms, by the day's clock. */
const EAR = () => {
  if (window === top) { window.__ear = {}; addEventListener('message', (e) => { if (e.data?.ear) (window.__ear[e.data.ear[0]] ??= []).push([e.data.ear[1], e.data.ear[2]]); }); return; }
  if (!window.AudioNode) return;
  const join = AudioNode.prototype.connect, ends = new Map(), media = new Set(), play = HTMLMediaElement.prototype.play, get = (k) => Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, k).get, muted = get('muted'), volume = get('volume'), every = setInterval;
  AudioNode.prototype.connect = function (to) { if (to instanceof AudioDestinationNode) { if (!ends.has(to.context)) { const a = to.context.createAnalyser(); a.fftSize = 256; ends.set(to.context, a); } join.call(this, ends.get(to.context)); } return join.apply(this, arguments); };
  HTMLMediaElement.prototype.play = function () { media.add(this); return play.apply(this, arguments); };
  window.__id = Math.random(); window.__log = [];
  const level = () => { document.querySelectorAll('audio,video').forEach((m) => media.add(m)); let l = 0;
    for (const [c, a] of ends) if (c.state === 'running') { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); l = Math.max(l, ...d.map(Math.abs)); }
    for (const m of media) if (!/^data:audio\/wav;base64,UklGRnQAAABXQVZF/.test(m.src) && !m.paused && !muted.call(m)) l = Math.max(l, volume.call(m));
    return l; };
  every.call(window, () => { const l = level(); window.__log.push([Date.now(), Math.round(l * 1000) / 1000]); if (window.__log.length > 1500) window.__log.shift(); if (l > .002) top.postMessage({ ear: [location.pathname, Date.now(), l] }, '*'); }, 10);
};
try {
  const by = { 'Web Audio': '<script>window.c=new AudioContext();var o=c.createOscillator(),g=c.createGain();g.gain.value=.4;o.connect(g);g.connect(c.destination);o.start();</script>', audio: `<audio autoplay loop src="${tone}"></audio>`, script: `<script>var a=new Audio("${tone}");a.loop=true;a.play().catch(function(){});</script>`, nothing: '' }, now = Date.now(), at = {}, kinds = Object.keys(by).reverse();
  for (const [i, k] of kinds.entries()) { const color = ['#c22a1e', '#2f5a3a', '#23405a', '#6a4a7a'][i], id = (await ana.j('/api/pages', 'POST', { title: k, subject: k, color, html: work(k, color, '#fff').replace('</body>', by[k] + '</body>') })).id; at[id] = k; sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`); }
  await who.ctx.addInitScript(EAR);
  const b = who.app, W = b.viewportSize().width, H = b.viewportSize().height;
  /** Of each work loaded: whether it is heard now, and what of the last `ms` was heard. */
  const ears = async (ms = 250) => (await Promise.all(b.frames().filter((f) => /\/play\/pg_/.test(f.url())).map(async (f) => { try { return await f.evaluate(([ms]) => { const n = Date.now(), l = window.__log.filter(([t]) => t > n - ms); return { url: location.pathname, id: window.__id, on: l.length > 3 && l.slice(-4).some(([, v]) => v > .02), gaps: l.filter(([, v]) => v <= .02).length, of: l.length, ctx: window.c?.state, clock: window.c?.currentTime }; }, [ms]); } catch { return null; } }))).filter(Boolean).map((x) => ({ ...x, is: at[/pg_[a-z0-9]+/.exec(x.url)[0]] }));
  const heard = async () => (await ears()).filter((x) => x.on).map((x) => x.is), one = (k, why) => until(async () => { const h = await heard(); if (h.length > 1) throw new Error(`${why}: two at once, ${h}`); return h[0] === k; }, `${why}: ${k} is heard`, 8000).then(() => check(true, `${why}: ${k} is heard, alone`));
  const on = () => b.evaluate(() => { const s = [...document.querySelectorAll('.sound')].filter((e) => { const r = e.getBoundingClientRect(), o = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width && e.contains(o); }); return s.map((e) => [e.getAttribute('aria-pressed'), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)].join()); });
  const card = (k) => b.locator(`.work .card[data-page="${Object.keys(at).find((i) => at[i] === k)}"]`).first(), wide = () => b.locator('.view-play, .beside-play').first();
  await b.goto(t.BASE + '/'); await until(() => b.evaluate(() => document.querySelector('.work .card-live[data-drawn]')), 'a work plays in the Lounge'); await b.waitForTimeout(1500);
  check(!(await heard()).length, 'before any touch it is silent'); await who.shot('1-lounge-silent'); check((await on()).length === 1 && /^false/.test((await on())[0]), `the switch says so ${JSON.stringify(await on())}`);
  // The first touch, on nothing in particular.
  await b.mouse.click(W / 2, 20); await one('Web Audio', 'one touch, in the Lounge'); check(/^true/.test((await on())[0]), 'and the switch is on'); await who.shot('2-lounge-heard');
  const a = (await ears()).find((x) => x.on);
  // Into its card, the whole screen, and back: never a break.
  await card(a.is).click(); await b.waitForTimeout(900); await who.shot('3-card'); await wide().click(); await b.waitForTimeout(1100); let e = (await ears(2000)).find((x) => x.id === a.id);
  check(e && !e.gaps, `into the whole screen it goes on, the same, with no gap ${JSON.stringify(e)}`); check((await heard()).length === 1, 'alone'); await who.shot('4-whole'); check((await on()).length === 1, `one switch there ${JSON.stringify(await on())}`);
  await b.waitForTimeout(3300); await who.shot('5-whole-small');
  if (!process.env.DESK) { await b.locator('.focus-hand').click(); await b.waitForTimeout(500); await b.touchscreen.tap(200, 700); await b.waitForTimeout(700); e = (await ears(1200)).find((x) => x.id === a.id); check(e && !e.gaps, `in the hands it goes on ${JSON.stringify(e)}`); await b.locator('.focus-hand').click(); await b.waitForTimeout(500); }
  await b.locator('.focus-exit').click(); await b.waitForTimeout(900); await b.locator('.view-back, .beside-back').first().click(); await b.waitForTimeout(900); e = (await ears(1800)).find((x) => x.id === a.id);
  check(e && !e.gaps, `back in the Lounge it goes on ${JSON.stringify(e)}`);
  // From one to the next: one is gone before long, the other comes by itself.
  await card(a.is).click(); await wide().click(); await b.waitForTimeout(700); const order = [a.is]; let gone = 0;
  for (let i = 0; i < 3; i++) {
    const left = (await ears()).find((x) => x.on), pressed = Date.now(); await b.keyboard.press('ArrowDown'); await b.waitForTimeout(1600);
    const h = await heard(); check(h.length <= 1, `turned on, one at the most is heard: ${h}`); if (h[0]) { const u = (await ears()).find((x) => x.on).url, all = await b.evaluate((u) => window.__ear[u].map(([, v]) => v), u), full = Math.max(...all), up = all.slice(0, all.findIndex((v) => v > full * .95)).map((v) => v / full); check(up.filter((v) => v < .9).length >= 2, `${h[0]} comes in over a moment: ${up.slice(-14).map((v) => v.toFixed(2)).join(' ')}`); } order.push(h[0] ?? 'silence');
    if (left) { const all = await b.evaluate((u) => window.__ear[u].slice(-14), left.url); gone = Math.max(gone, all.at(-1)[0] - pressed); const full = Math.max(...all.map(([, v]) => v)), falls = all.map(([, v]) => v / full); check(falls.at(-1) < .45 && falls.filter((v) => v > .05 && v < .95).length >= 2, `${left.is} goes out, it is not cut: ${falls.map((v) => v.toFixed(2)).join(' ')}`); }
  }
  check(new Set(order).size === 4, `each in its turn: ${order}`); check(gone < 900, `what is left is silent ${gone} ms after the press, the turn itself in it`);
  // The switch: off here is off everywhere, and after a reload; on again, at once.
  await until(async () => { await b.keyboard.press('ArrowDown'); await b.waitForTimeout(1300); return (await heard()).length === 1; }, 'one that sounds');
  if (process.env.DESK) {
    // At rest, small, each button answers where it is seen, and where it stood whole: the width's lies under the switch.
    const whole = await b.evaluate(() => { const at = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }; return { turn: at('.focus-turn'), sound: at('.focus-sound'), more: at('.focus-more') }; });
    await until(() => b.evaluate(() => document.querySelector('.app').hasAttribute('data-small') && document.querySelector('.focus-sound').getBoundingClientRect().width < 30), 'they rest, small');
    const hits = await b.evaluate((whole) => ['turn', 'sound', 'more'].flatMap((k) => { const r = document.querySelector(`.focus-${k}`).getBoundingClientRect(); return [[r.x + r.width / 2, r.y + r.height / 2], ...(k !== 'more' ? [[whole[k][0] - 14, whole[k][1]]] : [])].map(([x, y]) => `${k}: ${document.elementFromPoint(x, y)?.closest('button')?.className.split(' ')[0]}`); }), whole);
    check(hits.every((h) => h.split(': ')[1] === `focus-${h.split(':')[0]}`), `each answers for itself: ${hits}`);
  }
  const small = await b.locator('.focus-sound').boundingBox(); await b.mouse.click(small.x + small.width / 2, small.y + small.height / 2); await b.waitForTimeout(400);
  // Pressed, it opens how loud it is, and nothing of what is heard has changed; a finger that stays on it and moves has it so, one to one.
  const loud = async () => Math.max(...(await Promise.all(b.frames().filter((f) => /\/play\/pg_/.test(f.url())).map((f) => f.evaluate(() => Math.max(0, ...window.__log.slice(-12).map(([, v]) => v))).catch(() => 0))))), glass = b.getByRole('slider', { name: 'Volume' }), reads = async () => Number(await glass.getAttribute('aria-valuenow')), full = await loud(), q = await glass.boundingBox(), up = q.height > q.width, long = up ? q.height : q.width;
  const s = await b.locator('.focus-sound').boundingBox(), x = s.x + s.width / 2, y = s.y + s.height / 2, pull = async (by) => { await b.mouse.move(x, y); await b.mouse.down(); await b.mouse.move(x - Math.sign(by) * 5, y); await b.mouse.move(x - Math.sign(by) * 5 - by, y, { steps: 8 }); };
  check((await heard()).length === 1 && await reads() === 100 && !up, `one press, and how loud it is stands open ${JSON.stringify(q)}`); await who.shot('6-whole-volume');
  await pull(long / 2); await b.waitForTimeout(400); const half = await loud(); check(await reads() === 50 && Math.abs(half / full - .25) < .03, `a finger that moves half of it has it half as loud, and that is what is heard: ${full} ${half}`); await who.shot('6-whole-half'); await b.mouse.up();
  await pull(long); await b.waitForTimeout(400); check(await reads() === 0 && !(await heard()).length, 'pulled to its end it is silent'); await b.mouse.up(); await b.mouse.click(x, y); await b.waitForTimeout(500); check(await reads() === 50 && Math.abs(await loud() - half) < .02, 'pressed then, it is as loud as it was');
  await until(async () => !(await b.locator('.focus-level[data-open]').count()), 'left alone it closes'); check((await on()).length === 1 && Math.abs(await loud() - half) < .02, 'and stays as loud'); await b.mouse.click(x, y); await b.waitForTimeout(200); await b.mouse.click(x, y); await b.waitForTimeout(400);
  check(!(await heard()).length && /^false/.test((await on())[0]), 'pressed twice, it is silent'); await who.shot('6-whole-off'); await b.keyboard.press('ArrowDown'); await b.waitForTimeout(1500); check(!(await heard()).length, 'so is the next'); await b.locator('.focus-exit').click(); await b.waitForTimeout(700); await b.locator('.view-back, .beside-back').first().click(); await b.waitForTimeout(700); check(!(await heard()).length, 'and the Lounge');
  await b.goto(t.BASE + '/'); await b.waitForTimeout(3000); await b.mouse.click(W / 2, 20); await b.waitForTimeout(900); check(!(await heard()).length, 'and the next visit');
  await until(async () => (await on()).length === 1, 'the switch in the Lounge'); await b.locator('.card-sound').click(); await until(async () => (await heard()).length === 1, 'on again, heard'); const then = (await heard())[0], again = await loud(), whole = then === 'Web Audio' ? .4 : 1; check(/^true/.test((await on())[0]) && Math.abs(again / whole - .25) < .03, `and on again, as loud as they had it: ${then} ${again}`);
  // On a phone its details lie over the Lounge and it goes on under them; the other face of the Lounge is silent.
  if (!process.env.DESK) { await b.locator('.work-more').first().click(); await b.waitForTimeout(600); check((await heard()).length === 1, 'under its details it goes on'); await b.keyboard.press('Escape'); await until(async () => (await heard()).length === 1, 'and after them'); }
  await b.getByRole('button', { name: 'Mine', exact: true }).or(b.getByRole('tab', { name: 'Mine', exact: true })).first().click(); await b.waitForTimeout(900); check(!(await heard()).length, 'in Mine it is silent');
  check(!who.errors.filter((x) => !/sandboxed/.test(x)).length, `no error in the app ${who.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await who.shot('failed'); await t.done(); process.exit(1); }
