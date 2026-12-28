// The person's own eye on a work (src/play/lens.client.js) in a real browser: a three.js scene turned, one that draws only when it
// must, a flat picture brought near and pressed, a page that is read, one with a zoom of its own, a game under two thumbs.
//   node tests/camera.e2e.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { bridgeModule, lensModule } from '../scripts/build-bridge.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const of = (m) => JSON.parse(m.match(/= (".*");\n$/)[1]), BASE = 'http://lens.test';
const HEAD = `<meta name="viewport" content="width=device-width"><script>${of(bridgeModule())}</script><script>${of(lensModule())}</script><style>body{margin:0;overflow:hidden}canvas{display:block}</style>`;
const THREE = readFileSync(new URL('../web/public/assets/three/0.170.0/three.module.min.js', import.meta.url));
// A box, its front red and its sides green, off the middle; `once`, drawn only when it must be.
const scene = (once) => `<body><p id="hud" style="position:absolute">Box</p><script type="module">
import * as T from '${BASE}/three.js';
const r = new T.WebGLRenderer({ preserveDrawingBuffer: true }), s = new T.Scene(), c = new T.PerspectiveCamera(40, innerWidth / innerHeight, .1, 100); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const m = (x) => new T.MeshBasicMaterial({ color: x }); s.add(new T.Mesh(new T.BoxGeometry(1, 1, 1), [m('#0f0'), m('#0f0'), m('#00f'), m('#00f'), m('#f00'), m('#f00')])); s.children[0].position.set(.3, 0, 0); c.position.set(0, .4, 5); c.lookAt(0, 0, 0);
window.n = 0; window.at = () => [c.position.toArray().map((v) => +v.toFixed(3)).join(), c.fov].join();
window.see = () => { const g = r.getContext(), b = new Uint8Array(4), v = s.children[0].position.clone(); let red = 0, green = 0; for (let x = 0; x < innerWidth; x += 3) { g.readPixels(x, innerHeight / 2 | 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); if (b[0] > 200) red++; if (b[1] > 200) green++; } return { red, green }; };
const draw = () => { window.n++; r.render(s, c); }; ${once ? 'requestAnimationFrame(draw);' : 'const go = () => { requestAnimationFrame(go); draw(); }; go();'}
</script></body>`;
const flat = (more = '', head = '') => `${head}<body><canvas></canvas><script>
const c = document.querySelector('canvas'), g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight; g.fillStyle = '#246'; g.fillRect(0, 0, c.width, c.height);
window.heard = []; c.addEventListener('pointerdown', (e) => { const b = c.getBoundingClientRect(); heard.push([Math.round(e.clientX - b.left), Math.round(e.clientY - b.top)]); }); ${more}
</script></body>`;
const PAGES = {
  scene: scene(false), once: scene(true), flat: flat(),
  read: '<style>body{overflow:auto!important}canvas{position:fixed;inset:0}main{position:relative;height:3000px}</style><body><canvas width="390" height="844"></canvas><main>Read me</main></body>',
  own: flat("c.addEventListener('wheel', (e) => { e.preventDefault(); window.own = (window.own || 0) + 1; }, { passive: false });"),
  play: flat('', '<meta name="tiffin-mode" content="play">'),
};
const bad = [], want = (ok, what, got) => { if (!ok) bad.push(what + (got === undefined ? '' : ' ' + JSON.stringify(got))); };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.route(BASE + '/**', (r) => {
    const p = new URL(r.request().url()).pathname.slice(1);
    if (p === 'three.js') return r.fulfill({ body: THREE, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' } });
    return r.fulfill({ contentType: 'text/html', body: PAGES[p] ? `<!doctype html><html><head>${HEAD}</head>${PAGES[p]}</html>` : `<!doctype html><body style="margin:0"><script>window.said=[];addEventListener('message',(e)=>{if(e.data.tiffin==='lens')said.push(e.data)})</script><iframe sandbox="allow-scripts" src="/${p.slice(3)}" style="border:0;display:block;width:100vw;height:100vh"></iframe></body>` });
  });
  const open = async (name) => {
    const p = await ctx.newPage(); p.on('pageerror', (e) => bad.push(`${name}: ${e.message}`));
    await p.goto(`${BASE}/in-${name}`); await p.waitForTimeout(1200);
    const f = p.frames()[1], say = async (m) => { await p.evaluate((m) => document.querySelector('iframe').contentWindow.postMessage(m, '*'), m); await p.waitForTimeout(300); };
    await say({ tiffin: 'inside', on: true });
    return { p, f, say, lens: () => p.evaluate(() => said.at(-1)), size: () => f.evaluate(() => Element.prototype.getBoundingClientRect.call(document.querySelector('canvas')).width / innerWidth) };
  };
  for (const name of ['scene', 'once']) {
    const { p, f, say, lens } = await open(name);
    await say({ tiffin: 'still', on: true });
    const l = await lens(), own = await f.evaluate(() => ({ ...see(), at: at() })), held = await f.evaluate(() => n);
    want(l?.kind === 'orbit' && l.hi > 1 && l.lo < 0, `${name}: said it can be turned`, l);
    want(own.red > 10 && !own.green, `${name}: its own view is the front`, own);
    const look = (m) => say({ tiffin: 'look', on: true, yaw: 0, pitch: 0, near: 1, x: 0, y: 0, ...m });
    await look({ yaw: -Math.PI / 2 }); const side = await f.evaluate(() => ({ ...see(), at: at() }));
    want(side.green > 10 && !side.red, `${name}: turned a quarter, its side is seen`, side); want(side.at === own.at, `${name}: the work's own camera stayed where it was`, side.at);
    await look({ near: .5 }); const small = await f.evaluate(() => see()); want(small.red > 5 && small.red < own.red * .7, `${name}: further, it is smaller`, small);
    want(await f.evaluate(() => getComputedStyle(document.getElementById('hud')).visibility) === 'hidden', `${name}: what it wrote over its picture went`);
    await say({ tiffin: 'look', on: false }); const back = await f.evaluate(() => see()); want(back.red === own.red && !back.green, `${name}: put back as it was`, back);
    want(await f.evaluate(() => getComputedStyle(document.getElementById('hud')).visibility) === 'visible', `${name}: its words came back`);
    if (name === 'once') want(await f.evaluate(() => n) === held, 'a work that draws when it must was asked for nothing');
    await p.close();
  }
  { // The wheel brings a picture near about the pointer, and a press lands on what is under it.
    const { p, f, say, lens, size } = await open('flat'); await say({ tiffin: 'still', on: true }); want((await lens())?.kind === 'flat', 'a picture can be brought near', await lens()); await say({ tiffin: 'still', on: false });
    await p.mouse.move(300, 600); for (let i = 0; i < 5; i++) await p.mouse.wheel(0, -120); await p.waitForTimeout(900);
    const z = await size(); want(z > 2 && z <= 4, 'the wheel brought it near', z);
    await p.mouse.click(300, 600); await p.mouse.click(300 - 50 * z, 600); const h = await f.evaluate(() => heard);
    want(Math.abs(h[0]?.[0] - 300) < 2 && Math.abs(h[0]?.[1] - 600) < 2 && Math.abs(h[1]?.[0] - 250) < 2, 'a press lands on what is under it', h);
    await say({ tiffin: 'inside', on: false }); want(await size() === 1, 'out of Focus it is whole again');
    await p.close();
  }
  { const { p, f, lens, size } = await open('read'); want((await lens())?.kind === null, 'a page that is read has no camera', await lens()); await p.mouse.move(200, 400); await p.mouse.wheel(0, 300); await p.waitForTimeout(500); want(await f.evaluate(() => scrollY) > 100 && await size() === 1, 'the wheel reads it on'); await p.close(); }
  { const { p, f, size } = await open('own'); await p.mouse.move(200, 400); await p.mouse.wheel(0, -300); await p.waitForTimeout(500); want(await f.evaluate(() => window.own) === 1 && await size() === 1, 'a work with a zoom of its own keeps the wheel'); await p.close(); }
  for (const name of ['flat', 'play']) {
    const { p, size } = await open(name), cdp = await ctx.newCDPSession(p), at = (d) => [{ x: 195 - d, y: 420, id: 0 }, { x: 195 + d, y: 420, id: 1 }];
    await p.waitForTimeout(900); // the bridge drops a press that comes just as Focus begins
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(40) }); for (let d = 50; d <= 120; d += 10) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(d) }); await p.waitForTimeout(16); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(200);
    const z = await size(); want(name === 'flat' ? z > 2 : z === 1, name === 'flat' ? 'two fingers brought it near' : 'a game keeps its two thumbs', z); await p.close();
  }
  if (bad.length) throw new Error('\n  ' + bad.join('\n  '));
  console.log('lens ok: turned, brought near, pressed where it is seen, and put back');
} finally { await browser.close(); }
