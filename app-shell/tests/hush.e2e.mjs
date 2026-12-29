// What plays is the work looked at, and nothing else: its songs in the document and out of it, its Web Audio, its beat and its drawing
// stand as it is left, every way it can be left, and go on from there; under a sheet of its own it goes on.
//   node tests/hush.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until } from './two.mjs';
const t = await two(8884), { ana, sql } = t, who = [ana, t.ben].find((x) => x.app.viewportSize().width < 700);
const WAV = `(()=>{const n=8000,b=new Uint8Array(44+n),d=new DataView(b.buffer),w=(o,s)=>[...s].forEach((c,i)=>b[o+i]=c.charCodeAt(0));w(0,'RIFF');d.setUint32(4,36+n,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,'data');d.setUint32(40,n,true);for(let i=0;i<n;i++)b[44+i]=128+20*Math.sin(i/6);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))})()`;
const song = (name, ground) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:${ground};color:#fff;font:600 40px system-ui"><h1>${name}</h1><canvas id="c" width="40" height="40"></canvas><script>
const u=${WAV},n=window.__n={draws:0,beats:0},a=document.createElement('audio'),o=new Audio(u);a.src=u;a.loop=o.loop=true;document.body.append(a);
const x=new AudioContext(),s=x.createOscillator();s.connect(x.destination);s.start();
const go=()=>{a.play().catch(()=>{});o.play().catch(()=>{});x.resume()};go();setInterval(()=>{n.beats++;if(o.paused||a.paused)go()},100);
const c=document.getElementById('c').getContext('2d');(function d(){n.draws++;c.fillRect(n.draws%40,0,1,40);requestAnimationFrame(d)})();
window.__at=()=>({draws:n.draws,beats:n.beats,a:!a.paused,o:!o.paused,x:x.state==='running'});<\/script></body></html>`;
try {
  const make = async (title, color) => (await ana.j('/api/pages', 'POST', { title, subject: title, color, html: song(title, color) })).id, now = Date.now(), ids = [];
  for (const [n, c] of [['Harbour', '#23405a'], ['Meadow', '#2f5a3a'], ['Kiln', '#6a3322'], ['Dune', '#7a6a3a']]) ids.push(await make(n, c)); ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  const b = who.app, c = await b.context().newCDPSession(b);
  const drag = async (x0, y0, x1, y1) => { const s = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); await s('touchStart', [{ x: x0, y: y0 }]); for (let i = 1; i <= 8; i++) { await s('touchMove', [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }]); await b.waitForTimeout(16); } await s('touchEnd', []); };
  /** Every work that sounds, beats or draws now, looked at for half a second. */
  const lives = async () => { const read = async () => Promise.all(b.frames().filter((f) => /\/play\/pg_/.test(f.url())).map(async (f) => ({ f, id: /pg_[a-z0-9]+/.exec(f.url())[0], ...(await f.evaluate(() => window.__at?.()).catch(() => null)) }))); const one = await read(); await b.waitForTimeout(500); const two = await read();
    return two.map((w) => { const was = one.find((o) => o.f === w.f); return { id: ids.indexOf(w.id), sounds: [w.a && 'song', w.o && 'loose', w.x && 'audio'].filter(Boolean).join('+'), beats: w.beats - (was?.beats ?? 0), draws: w.draws - (was?.draws ?? 0) }; }).filter((w) => w.sounds || w.beats > 1 || w.draws > 2); };
  const enter = async () => { await b.goto(t.BASE + '/'); await b.locator(`.work .card[data-page="${ids[0]}"]`).first().click(); await b.locator('.view-play').waitFor(); await b.waitForTimeout(2500); await b.locator('.view-play').click(); await b.waitForTimeout(1500); };
  const alone = async (n, m) => { await b.waitForTimeout(900); await until(async () => (await lives()).length <= 1, m, 9000).catch(() => {}); const l = await lives(), on = await b.evaluate(() => document.querySelector('.reel .leaf[data-rel="0"] [data-page]')?.getAttribute('data-page')); check(l.length <= 1 && l.every((w) => !n || ids[w.id] === on), `${m}: ${JSON.stringify(l)}`); return l; };
  // On one thread with the app, as on a phone, a work that takes 80 ms a frame: Back is still at once.
  if (process.env.ONE_THREAD) {
    sql(`UPDATE pages SET title = 'Heavy' WHERE id = '${ids[0]}'`); await enter();
    const busy = async () => { for (const f of b.frames().filter((x) => x.url().includes('/play/' + ids[0]))) await f.evaluate((H) => { if (window.__heavy) return; window.__heavy = 1; (function d() { const e = Date.now() + H; while (Date.now() < e); requestAnimationFrame(d); })(); }, Number(process.env.HEAVY ?? 80)).catch(() => {}); };
    await busy(); await b.evaluate(() => { const a = document.querySelector('.app'); window.__was = []; new MutationObserver(() => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => window.__was.push(Date.now()); c.port2.postMessage(0); })).observe(a, { attributes: true, attributeFilter: ['data-view', 'data-reel'] }); addEventListener('pointerdown', (e) => { window.__down = performance.timeOrigin + e.timeStamp; }, true); });
    // Four times in a row, to the frame in which the person sees it: the button pressed, and the way back taken.
    const press = async (at) => { await b.waitForTimeout(900); const r = await b.locator(at).boundingBox(), n = await b.evaluate((e) => { window.__seen = window.__held = 0; const x = document.querySelector(e); x.addEventListener('pointerdown', () => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => { window.__held = performance.now() + performance.timeOrigin; }; c.port2.postMessage(0); }), { once: true }); return window.__was.length; }, at), p = [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }], t0 = Date.now(); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p }); await b.waitForTimeout(60); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await until(() => b.evaluate((k) => window.__was.length > k, n), 'Back'); return b.evaluate(([k, t]) => [Math.round(window.__held - t), Math.round(window.__was[k] - t)], [n, t0]); };
    const all = []; for (let i = 0; i < 4; i++) { all.push(await press('.focus-exit')); if (i < 3) { await b.waitForTimeout(700); await b.locator('.view-play').click(); await b.waitForTimeout(1200); } } all.push(await press('.view-back'));
    check(all.every(([held, back]) => held < 200 && back < 300), `Back over a work of ${process.env.HEAVY ?? 80} ms a frame, pressed to seen: ${all.map((x) => x.join('→')).join(', ')} ms`);
  } else {
  await enter(); check((await alone(true, 'in full'))[0]?.sounds === 'song+loose+audio', 'and it sounds');
  await b.locator('.focus-more').click(); await b.waitForTimeout(700); const under = await lives(); check(under.length === 1 && under[0].id === 0 && under[0].draws > 15 && under[0].sounds === 'song+loose+audio', `under its own sheet it goes on: ${JSON.stringify(under)}`); await who.shot('under');
  await b.keyboard.press('Escape'); await b.waitForTimeout(700);
  await drag(195, 600, 195, 250); await alone(true, 'turned to the next'); await drag(195, 600, 195, 250); await alone(true, 'and the next'); await drag(195, 250, 195, 600); const again = await alone(true, 'and back'); check(again[0]?.sounds === 'song+loose+audio', 'the one come back to goes on');
  await b.locator('.focus-exit').click(); await alone(true, 'back to its card'); await b.locator('.view-back').click(); await alone(null, 'back to the Lounge');
  await enter(); await b.locator('.focus-more').click(); await b.waitForTimeout(700); await b.keyboard.press('Escape'); await b.waitForTimeout(500); await b.keyboard.press('Escape'); await b.waitForTimeout(700); await b.keyboard.press('Escape'); await alone(null, 'the Lounge by way of its sheet');
  await b.locator('.tabs button', { hasText: 'Mine' }).click(); check((await alone(null, 'Mine')).length === 0, 'and nothing behind it'); await b.locator('.tabs button', { hasText: 'Lounge' }).click(); await alone(null, 'the Lounge again');
  await b.locator('.menu').click(); await b.locator('.drawer-find').click(); check((await alone(null, 'the Index')).length === 0, 'and nothing under it');
  }
  check(!who.errors.length, 'no error in the app ' + who.errors.join(' | '));
} finally { await t.done(); }
