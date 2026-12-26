// The craft recipes played: the two demo pages, and two benches for the code neither uses, in Chromium at a phone's size and a
// desktop's, on the three.js tiffin serves. No page may throw, scroll or ask the network for anything.
// Run: npm run craft && node tests/craft-recipes.e2e.mjs [folder for the pictures]
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { demo } from '../scripts/build-craft.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? 'out/craft', dir = new URL('../web/public/assets/three/', import.meta.url), three = readdirSync(dir)[0];
mkdirSync(out, { recursive: true });
const code = (n) => readFileSync(new URL(`../craft/code/${n}.js`, import.meta.url), 'utf8');
const BENCH = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden;background:#d8d2c2}#g{display:grid;grid-template:1fr 1fr/1fr 1fr;height:100%}#g>*{width:100%;height:100%;min-height:0;min-width:0;display:block}#box{width:80px;height:80px;background:#9a4b2f}</style>
<div id="g"><canvas id="cel"></canvas><div id="drag"></div><canvas id="wipe" style="background:#9a4b2f"></canvas><canvas id="mark"></canvas></div><div id="box" style="position:absolute;left:0;top:0"></div>
<script type="importmap">{"imports":{"three":"/three/three.module.min.js"}}</script>
<script>${['eco-stage', 'touch-effects', 'motion-tokens', 'cel-ink'].map(code).join('\n')}
window.seen = []; dragProgress(document.querySelector('#drag'), (v) => { window.at = v; seen.push(v); }, { steps: 4 });
window.wipe = wipeReveal(document.querySelector('#wipe'), (g, w, h) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h); });
const c = document.querySelector('#mark'); c.width = c.clientWidth; c.height = c.clientHeight; window.mark = pointMark((g, w, h) => { g.font = '600 ' + w / 3 + 'px sans-serif'; g.textAlign = 'center'; g.fillText('88', w / 2, h / 2); }, c.width, c.height);
window.drawMark = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#1b2a25'; for (let i = 0; i < mark.count; i++) g.fillRect(mark.x[i], mark.y[i], 3, 3); }; drawMark();
</script>
<script type="module">import * as THREE from 'three'; const el = document.querySelector('#cel'), r = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: false, preserveDrawingBuffer: true });
r.setPixelRatio(2); r.setSize(el.clientWidth, el.clientHeight, false); const cel = createCelInk(THREE, r), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, el.clientWidth / el.clientHeight, 0.1, 50); cam.position.set(4, 3.4, 6); cam.lookAt(0, 0.5, 0);
const put = (geo, lit, shade, x, y, z) => { const m = new THREE.Mesh(geo, cel.material(lit, shade)); m.position.set(x, y, z); s.add(m); }; put(new THREE.BoxGeometry(3, 0.6, 3), '#7f9a55', '#45613f', 0, -0.3, 0); put(new THREE.SphereGeometry(0.8, 32, 24), '#e8a03c', '#a2563b', -0.4, 0.8, 0.2); put(new THREE.ConeGeometry(0.5, 1.4, 6), '#4f8a6b', '#2b5560', 0.9, 0.7, -0.5);
cel.render(s, cam); window.three = THREE.REVISION; window.celError = r.getContext().getError();</script>`;
// The roll and the keys on one recorded piano, a clip of four notes.
const KEYS = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden;background:#c9d6cc}#roll{width:100%;height:60%;display:block}#keys{height:40%}.key{background:#fbfaf3;border:1px solid #16241f}.key.black{z-index:1;background:#16241f}.key[data-on]{background:#c23a24}</style>
<canvas id="roll"></canvas><div id="keys"></div><script>${['sound-instrument', 'sound-transport', 'piano-roll', 'piano-keys'].map(code).join('\n')}
const clip = { beats: 4, notes: [60, 64, 67, 72].map((pitch, i) => ({ id: 'n' + i, pitch, velocity: 70, startBeat: i, durationBeats: 0.9 })) }; window.taps = [];
const roll = mountRoll(document.querySelector('#roll'), { clip, layout: { low: 57, high: 77 }, ink: '#0002', head: '#16241f', color: () => '#c23a24', onScrub() {}, onTap: (at) => taps.push(at) });
window.ready = (async () => { const ctx = new AudioContext(), piano = await createInstrument(ctx, await Promise.all([58, 62, 66, 70, 74].map(async (pitch) => ({ pitch, bytes: await (await fetch('piano/' + pitch + '.m4a')).arrayBuffer() }))), { out: createRoom(ctx) });
  window.transport = createTransport({ context: ctx, instrument: piano, bpm: 120 }); transport.setClip(clip); mountKeys(document.querySelector('#keys'), { min: 60, max: 76, on: (p, v) => transport.wake().then(() => transport.noteOn(p, v)), off: (p) => transport.noteOff(p) }); (function f() { roll.draw(transport.beat); requestAnimationFrame(f); })(); })();
</script>`;
const pages = { '/clair-de-lune': demo('clair-de-lune'), '/keys': KEYS, '/storm-count': demo('storm-count'), '/bench': BENCH };
const server = createServer((q, a) => {
  if (q.url.startsWith('/three/')) return a.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(new URL(`${three}/${q.url.slice(7)}`, dir)));
  if (/^\/(piano|storm)\/\w+\.m4a$/.test(q.url)) return a.writeHead(200, { 'content-type': 'audio/mp4' }).end(readFileSync(new URL('../craft' + q.url, import.meta.url)));
  const p = pages[q.url]; a.writeHead(p ? 200 : 404, { 'content-type': 'text/html' }).end(p ?? '');
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const origin = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const ok = (name, yes, saw = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${saw === '' ? '' : ` (${saw})`}`); };

const acts = {
  '/clair-de-lune': async (p, at, tap, shot, { w, h, said }) => {
    const first = await p.evaluate(() => shown); await p.waitForTimeout(1200); ok(`${at} the water moves before the first touch, and is silent`, await p.evaluate((f) => shown > f && mode === 'waits', first)); await shot('opens');
    for (let i = 0; i < 6; i++) { await tap(w * (0.3 + 0.08 * i), h * 0.6); await p.waitForTimeout(420); }
    const hand = await p.evaluate(() => ({ mode, at: ledAt.beat, sixth: moments.filter((m) => m.sings)[5].beat, ringing: soft.length, state: ctx.state }));
    ok(`${at} six touches play the first six notes of the tune, the left hand with them`, hand.mode === 'led' && hand.at === hand.sixth && hand.ringing > 1 && hand.state === 'running', JSON.stringify(hand)); await shot('led');
    await p.click('.go'); await p.waitForFunction(() => transport.playing); await p.evaluate(() => transport.seek(piece.at(22.5 * BAR))); await p.waitForTimeout(2400); await shot('plays');
    const a = await p.evaluate(() => [transport.beat, ctx.currentTime]); await p.waitForTimeout(800); const b = await p.evaluate(() => [transport.beat, ctx.currentTime]); ok(`${at} plays on by the audio clock`, Math.abs((b[0] - a[0]) / (b[1] - a[1]) * 60 - 66) < 1, ((b[0] - a[0]) / (b[1] - a[1]) * 60).toFixed(1));
    ok(`${at} the picture is where the sound is`, await p.evaluate(() => Math.abs(shown - transport.beat)) < 0.12);
    await p.evaluate(() => dispatchEvent(new Event('tiffinhold'))); ok(`${at} rests when it is held`, await p.evaluate(() => !transport.playing && mode === 'rests')); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200); ok(`${at} an arrow key leads on from there`, await p.evaluate(() => mode === 'led' && ledAt.beat > 100));
    // Someone who asked for less motion.
    const q = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); q.on('pageerror', (e) => said.push(e.message)); await q.goto(origin + '/clair-de-lune'); await q.waitForTimeout(600); const still = await q.evaluate(() => shown); await q.waitForTimeout(500); ok(`${at} with less motion the water stands until it is played`, await q.evaluate(() => shown) === still); await q.click('.go'); await q.waitForFunction((s) => mode === 'plays' && shown !== s, still); ok(`${at} and then follows the music`, true); await q.close();
  },
  '/keys': async (p, at, tap, shot) => {
    await p.evaluate(() => ready); const keys = await p.locator('#keys').boundingBox(), on = () => p.evaluate(() => document.querySelectorAll('[data-on]').length);
    await p.mouse.move(keys.x + keys.width * 0.05, keys.y + keys.height * 0.9); await p.mouse.down(); const one = await on(); await p.mouse.move(keys.x + keys.width * 0.35, keys.y + keys.height * 0.9, { steps: 8 }); const slid = await on(); await p.mouse.up();
    ok(`${at} a finger holds one key, sliding too, and lets go`, one === 1 && slid === 1 && await on() === 0);
    await p.keyboard.down('a'); await p.keyboard.down('d'); ok(`${at} two computer keys sound together`, await on() === 2); await p.keyboard.up('a'); await p.keyboard.up('d');
    const roll = await p.locator('#roll').boundingBox(); await tap(roll.x + roll.width * 0.72, roll.y + roll.height * 0.4); await p.waitForTimeout(60); const t = await p.evaluate(() => taps); ok(`${at} a tap on the roll says its beat and pitch`, t.length === 1 && Math.abs(t[0].beat - 2.88) < 0.3 && t[0].pitch >= 57 && t[0].pitch <= 77, JSON.stringify(t));
    await p.evaluate(() => transport.play()); const a = await p.evaluate(() => transport.beat); await p.waitForTimeout(500); ok(`${at} the loop runs`, await p.evaluate(() => transport.beat) !== a); await shot('bench');
  },
  '/storm-count': async (p, at, tap, shot, { w, h, said }) => {
    await p.waitForFunction(() => latest); await tap(w * 0.6, h * 0.66); await p.waitForTimeout(60); await shot('strikes'); await p.waitForTimeout(1100); await shot('on its way');
    await p.waitForFunction(() => latest.heard, null, { timeout: 20000 }); const [d, s] = await p.evaluate(() => [latest.d, latest.heard - latest.at]);
    ok(`${at} thunder comes five seconds a mile after the flash`, s >= d * 5 && s - d * 5 < 0.3, `${d.toFixed(2)} mi, ${s.toFixed(2)} s`);
    await p.waitForFunction(() => /^\d\.\d$/.test(far.textContent) && far.textContent === latest.d.toFixed(1)); await shot('heard');
    for (let i = 0; i < 16; i++) await tap(w * (0.1 + 0.05 * i), h * (0.55 + 0.02 * i)); ok(`${at} sixteen touches keep four strikes at most`, await p.evaluate(() => strikes.length) <= 4);
    ok(`${at} draws at half the screen's rate or less`, await p.evaluate(() => new Promise((r) => { let n = 0; const o = vfx.draw; vfx.draw = (...a) => { n++; return o(...a); }; setTimeout(() => r(n / 2), 2000); })) <= 32);
    // Someone who asked their phone for less motion: nothing drifts, and the thunder still comes.
    // The page's own thunder rendered whole, near and far: its level, and its level above 300 Hz, which is most of what a phone's speaker plays.
    if (w < 900) {
      const [close, away, under, alone] = await p.evaluate(async () => {
        const all = await files, heard = async (strikes, from, to, over) => { const on = new OfflineAudioContext(1, 44100 * 10, 44100), sound = {}, high = on.createBiquadFilter(); for (let i = 0; i < TAKES.length; i++) sound[TAKES[i]] = await on.decodeAudioData(all[i].slice(0)); high.type = over ? 'highpass' : 'allpass'; high.frequency.value = 300; high.connect(on.destination); last = null; for (const [t, d] of strikes) t ? on.suspend(t).then(() => { thunder(on, sound, d, 0, high); return on.resume(); }) : thunder(on, sound, d, 0, high); const x = (await on.startRendering()).getChannelData(0).subarray(44100 * from, 44100 * to); return 10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length); };
        const both = async (d) => [await heard([[0, d]], 0, 10, false), await heard([[0, d]], 0, 10, true)], r = [await both(0.3), await both(4), await heard([[0, 0.3], [2, 4]], 5, 8, true), await heard([[2, 4]], 5, 8, true)]; last = null; return r;
      });
      ok(`${at} far thunder is quieter than near, and duller still`, close[0] - away[0] > 6 && close[1] - away[1] > 12, `${(close[0] - away[0]).toFixed(1)} dB, ${(close[1] - away[1]).toFixed(1)} dB above 300 Hz`);
      ok(`${at} the thunder before it dies away under a new one`, Math.abs(under - alone) < 2, `${(under - alone).toFixed(1)} dB over it alone`);
    }
    const q = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); q.on('pageerror', (e) => said.push(e.message)); await q.goto(origin + '/storm-count'); await q.waitForFunction(() => latest);
    const fell = await q.evaluate(() => rain.y[0]); await q.waitForFunction(() => latest.heard, null, { timeout: 20000 }); const [cd, cs] = await q.evaluate(() => [latest.d, latest.heard - latest.at]);
    ok(`${at} with less motion the rain stands and the thunder still comes in time`, await q.evaluate(() => rain.y[0]) === fell && cs >= cd * 5 && cs - cd * 5 < 0.5, `${cs.toFixed(2)} s`); await q.close();
  },
  '/bench': async (p, at, tap, shot) => {
    await p.waitForFunction(() => window.three); ok(`${at} cel-ink draws on three.js r${await p.evaluate(() => three)}`, await p.evaluate(() => celError) === 0);
    const tones = await p.evaluate(() => { const e = document.querySelector('#cel'), c = document.createElement('canvas'); c.width = e.width; c.height = e.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(e, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, n = {}; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 250) { const k = [d[i], d[i + 1], d[i + 2]].join(); n[k] = (n[k] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0]); });
    ok(`${at} flat tones, lit and in shade, and the ink`, ['127,154,85', '232,160,60', '162,86,59', '79,138,107', '14,24,49'].every((t) => tones.includes(t)), tones.join(' '));
    const b = await p.locator('#drag').boundingBox(); await p.mouse.move(b.x + b.width * 0.8, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width * 0.1, b.y + b.height / 2, { steps: 10 }); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(700);
    ok(`${at} a drag rests at the next scene`, Math.abs(await p.evaluate(() => at) - 1 / 3) < 0.01, await p.evaluate(() => at)); await p.focus('#drag'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600); ok(`${at} and an arrow key goes one on`, Math.abs(await p.evaluate(() => at) - 2 / 3) < 0.01);
    const w = await p.locator('#wipe').boundingBox(), clear = () => p.evaluate(() => { const e = document.querySelector('#wipe'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 1; g.drawImage(e, -Math.floor(e.width / 2), -Math.floor(e.height / 2)); return g.getImageData(0, 0, 1, 1).data[3]; });
    const full = await clear(); await p.mouse.move(w.x + 10, w.y + w.height / 2); await p.mouse.down(); await p.mouse.move(w.x + w.width - 10, w.y + w.height / 2, { steps: 4 }); await p.mouse.up(); ok(`${at} a finger wipes the top away`, full === 255 && await clear() < 20);
    const m = await p.evaluate(() => { const from = mark.x.slice(); mark.burst(from[0] + 10, mark.y[0] + 10); let far = 0; for (let i = 0; i < 12; i++) mark.step(1 / 30); far = Math.max(...mark.x.map((v, i) => Math.abs(v - from[i]))); let n = 0; while (mark.step(1 / 30) && n < 900) n++; return { n: mark.count, far, home: Math.max(...mark.x.map((v, i) => Math.abs(v - from[i]))) }; });
    ok(`${at} points burst and come home`, m.n > 50 && m.far > 10 && m.home < 2, `${m.n} points, ${m.far.toFixed(0)} px out, ${m.home.toFixed(2)} px off`);
    ok(`${at} a spring's curve is one CSS takes, and moveFrom plays it`, await p.evaluate(() => { const b = document.querySelector('#box'), s = springCurve({ bounce: 0.3 }); return CSS.supports('transition-timing-function', s.ease) && moveFrom(b, () => { b.style.left = '100px'; }, s).effect.getTiming().duration === s.ms; }));
    await shot('bench');
  },
};
await Promise.all(Object.keys(pages).flatMap((path) => [[390, 844], [1440, 900]].map(async ([w, h]) => {
  const phone = w < 900, p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone }), at = `${path.slice(1)} ${w}x${h}:`, said = [], asked = [];
  p.on('pageerror', (e) => said.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) said.push(m.text()); }); p.on('request', (r) => { if (!r.url().startsWith(origin)) asked.push(r.url()); });
  await p.goto(origin + path);
  await acts[path](p, at, (x, y) => (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)), (n) => p.screenshot({ path: `${out}/${path.slice(1)}-${w}x${h}-${n.replaceAll(' ', '-')}.png` }), { w, h, said });
  ok(`${at} nothing scrolls`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight));
  ok(`${at} nothing thrown or warned`, !said.length, said.join(' | ')); ok(`${at} nothing asked of the network`, !asked.length, asked.join(' '));
})));
await browser.close(); server.close(); console.log(bad ? `CRAFT: FAIL (${bad})` : 'CRAFT: PASS'); process.exit(bad ? 1 : 0);
