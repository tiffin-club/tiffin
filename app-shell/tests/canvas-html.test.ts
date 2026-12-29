import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { CANVAS_CLIENT, usesHtmlInCanvas, withCanvas } from '../src/play/canvas.js';
import { canvasModule } from '../scripts/build-bridge.mjs';

/*
 * HTML-in-Canvas (a page draws its own DOM into a canvas: <canvas layoutsubtree> / content="drawable", requestPaint and
 * the paint event, updateElementGeometry, texElementSubImage2D, drawElementImage) lives only in Chromium. On an iPhone
 * every browser is WebKit, which neither draws nor hit-tests a canvas's children, so such a page showed nothing there
 * (staging "Exploded View", owner 2026-12-21). tiffin gives the pages it plays a polyfill where the browser lacks the API;
 * the page's own code is untouched. Real Chromium with the API switched off in the engine stands in for WebKit.
 */
let chromium: { launch: (o?: unknown) => Promise<any> } | null = null;
try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { /* not installed */ }

describe('which pages get it', () => {
  it('a page that draws its DOM into a canvas gets it in its head, ahead of its own scripts', () => {
    const html = '<!doctype html><html><head><title>x</title><script>var a=1</script></head><body><canvas layoutsubtree><div>hi</div></canvas><script>c.requestPaint()</script></body></html>';
    const out = withCanvas(html);
    expect(out.indexOf(CANVAS_CLIENT)).toBeGreaterThan(out.indexOf('<head>'));
    expect(out.indexOf(CANVAS_CLIENT)).toBeLessThan(out.indexOf('<script>var a=1'));
  });
  it('each generation of the API is seen', () => {
    for (const s of ['<canvas layoutsubtree>', '<canvas content="drawable">', 'gl.texElementImage2D(', 'gl.texElementSubImage2D(', 'ctx.drawElementImage(', 'canvas.requestPaint()', 'canvas.updateElementGeometry(', 'q.copyElementImageToTexture('])
      expect(usesHtmlInCanvas(s), s).toBe(true);
  });
  it('a page that does not use it is served as it was', () => {
    const html = '<!doctype html><html><head></head><body><canvas id=c></canvas><script>c.getContext("2d").drawImage(img,0,0)</script></body></html>';
    expect(withCanvas(html)).toBe(html);
  });
  it('the served string is the readable source, built', () => {
    expect(canvasModule()).toContain(JSON.stringify(CANVAS_CLIENT));
  });
});

// A page as an agent writes one for the API: drawables in a canvas, drawn with WebGL and 2D, moved with updateElementGeometry.
const PAGE = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>
html,body{margin:0;height:100%;background:#fff}
#c{position:fixed;inset:0;width:100%;height:100%;touch-action:none}
#card{position:absolute;left:0;top:0;width:200px;height:100px;background:rgb(255,0,0);border-radius:12px;font:20px sans-serif;color:#fff;padding:10px;box-sizing:border-box}
#card b{letter-spacing:.1em;text-transform:uppercase}
#knob{position:absolute;left:0;top:120px;width:80px;height:40px;background:rgb(0,0,255)}
</style></head><body>
<canvas id="c" content="drawable" layoutsubtree>
  <div id="card" drawable><b>hello</b> <input id="f" value="typed" style="width:80px"></div>
  <button id="knob" drawable>go</button>
</canvas>
<script>
window.log = { paints: 0, changed: [], targets: [], ro: 'none' };
var c = document.getElementById('c'), card = document.getElementById('card'), knob = document.getElementById('knob');
var gl = document.createElement('canvas').getContext('webgl2');
var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 200, 100, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
c.addEventListener('paint', function (e) {
  log.paints++; log.changed.push((e.changedElements || []).map(function (x) { return x.id; }));
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, card, { width: 200, height: 100 });
  var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  var px = new Uint8Array(4); gl.readPixels(100, 5, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); log.gl = Array.from(px);
  var ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawElementImage(card, 300, 0); ctx.drawElementImage(knob, 300, 200);
  log.d2 = Array.from(ctx.getImageData(310, 50, 1, 1).data); log.d2knob = Array.from(ctx.getImageData(306, 206, 1, 1).data);
});
c.addEventListener('pointerdown', function (e) { log.targets.push(e.target.id || e.target.tagName); }, true);
try { new ResizeObserver(function (en) { var b = en[0].devicePixelContentBoxSize[0]; log.box = [b.inlineSize, b.blockSize]; }).observe(c, { box: 'device-pixel-content-box' }); log.ro = 'ok'; } catch (e) { log.ro = String(e); }
c.width = innerWidth; c.height = innerHeight;
c.updateElementGeometry(knob, { canvasTransform: new DOMMatrix([1, 0, 0, 1, 40, 300]) });
c.requestPaint();
</script></body></html>`;

const WEBKIT = { args: ['--disable-blink-features=CanvasDrawElement'] };
// Safari rejects the device-pixel box and has no size for it on an entry; Chromium has both, so they are taken out.
const SAFARI_RO = `(() => { delete ResizeObserverEntry.prototype.devicePixelContentBoxSize; const o = ResizeObserver.prototype.observe; ResizeObserver.prototype.observe = function (t, opt) { if (opt && opt.box === 'device-pixel-content-box') throw new TypeError('box'); return o.call(this, t, opt); }; })()`;

describe.skipIf(!chromium)('a page drawn into a canvas, where the browser has no HTML-in-Canvas', () => {
  const open = async (launch: unknown, html: string, init?: string, dpr = 1) => {
    const browser = await chromium!.launch(launch);
    const page = await browser.newPage({ viewport: { width: 600, height: 500 }, deviceScaleFactor: dpr });
    // The first blank page is there before the script is: it is opened anew, or the script never runs in it.
    if (init) { await page.addInitScript(init); await page.goto('about:blank'); }
    await page.setContent(html);
    await page.waitForFunction('window.log && window.log.paints > 0', null, { timeout: 5000 }).catch(() => {});
    return { browser, page };
  };

  it('says a size in device pixels, as a phone of 3 pixels to one has it', async () => {
    const { browser, page } = await open(WEBKIT, withCanvas(PAGE), SAFARI_RO, 3);
    try { expect(await page.evaluate('window.log.box')).toEqual([1800, 1500]); } finally { await browser.close(); }
  }, 30_000);
  it('paints, draws what the page asks for, and moves what the pointer hits', async () => {
    const { browser, page } = await open(WEBKIT, withCanvas(PAGE), SAFARI_RO);
    try {
      const log = await page.evaluate('window.log');
      expect(log.paints).toBeGreaterThan(0);
      expect(log.changed[0]).toEqual(expect.arrayContaining(['card', 'knob']));
      expect(log.gl.slice(0, 3)).toEqual([255, 0, 0]);       // the card's red, in the WebGL texture
      expect(log.d2.slice(0, 3)).toEqual([255, 0, 0]);       // and in the 2D canvas
      expect(log.d2knob.slice(0, 3)).toEqual([0, 0, 255]);
      expect(log.ro).toBe('ok');                             // the device-pixel box falls back to the content box
      expect(log.box).toEqual([600, 500]);                    // and its size is there to read, in device pixels (Swarm, 12-23)
      // As natively, unsized it covers its CSS size in the canvas's own pixels: a canvas of twice the pixels, twice as wide.
      expect(await page.evaluate(`(() => { const c = document.getElementById('c'); c.width = innerWidth * 2; c.height = innerHeight * 2; const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
        x.drawElementImage(document.getElementById('knob'), 0, 0); return [x.getImageData(150, 40, 1, 1).data[2], x.getImageData(170, 40, 1, 1).data[2]]; })()`)).toEqual([255, 0]);
      // The knob was moved to (40, 300): the pointer finds it there, and the canvas hears the press with the knob as target.
      expect(await page.evaluate('document.elementFromPoint(60, 310).id')).toBe('knob');
      await page.mouse.click(60, 310);
      expect(await page.evaluate('window.log.targets')).toEqual(['knob']);
      // The pointer stays where it is: measuring brings it over the knob again, which is no news, so nothing paints.
      await page.waitForTimeout(400);
      const rest = await page.evaluate('window.log.paints') as number;
      await page.waitForTimeout(500);
      expect(await page.evaluate('window.log.paints')).toBeLessThanOrEqual(rest + 1);
      // A change inside a drawable paints it again, and names it.
      await page.waitForTimeout(300);
      const before = await page.evaluate('window.log.changed.length');
      await page.evaluate("document.querySelector('#card b').textContent = 'again'");
      await page.waitForFunction(`window.log.changed.slice(${before}).some(function (c) { return c.length === 1 && c[0] === "card"; })`, null, { timeout: 3000 });
    } finally { await browser.close(); }
  });

  it('a focused field blinks its caret, and every blink is a paint of its drawable, as natively; no field, no paints', async () => {
    const { browser, page } = await open(WEBKIT, withCanvas(PAGE), SAFARI_RO);
    try {
      await page.waitForTimeout(300);
      const quiet = await page.evaluate('window.log.paints');
      await page.waitForTimeout(1200);
      expect(await page.evaluate('window.log.paints')).toBe(quiet);          // nothing changes, nothing paints
      await page.evaluate("document.getElementById('f').focus()");
      await page.waitForTimeout(300);
      const lit = await page.evaluate('window.log.changed.length');
      await page.waitForTimeout(1700);                                       // three blinks or so
      const blinks = await page.evaluate(`window.log.changed.slice(${lit})`) as string[][];
      expect(blinks.length).toBeGreaterThanOrEqual(2);
      expect(blinks.length).toBeLessThanOrEqual(5);                          // a blink's pace, not a loop
      expect(blinks.every((c) => c.length === 1 && c[0] === 'card')).toBe(true);
      await page.evaluate("document.getElementById('f').blur()");
      await page.waitForTimeout(800);
      const out = await page.evaluate('window.log.paints');
      await page.waitForTimeout(1200);
      expect(await page.evaluate('window.log.paints')).toBe(out);            // blurred, it stops
    } finally { await browser.close(); }
  }, 20000);

  // Safari gives the first word of a wrapped line a second rect, of no width, at the end of the line before (WebKitGTK
  // 12-23): the word's first letter was drawn there, "This is a real W / eb page". The rect is given here by hand.
  it('draws a wrapped line whole, where the browser says the line before ends at its first word', async () => {
    const page = `<!doctype html><html><head><style>html,body{margin:0}#c{width:400px;height:200px}#t{width:200px;font:40px/50px monospace;color:#000}</style></head><body>
<canvas id="c" width="400" height="200" layoutsubtree><div id="t" drawable>MM MMMMMM</div></canvas>
<script>window.log={paints:0};c.addEventListener('paint',function(){log.paints++;var x=c.getContext('2d');x.clearRect(0,0,400,200);x.drawElementImage(t,0,0)});c.requestPaint()</script></body></html>`;
    const SAFARI_RECTS = `(() => { const get = Range.prototype.getClientRects; Range.prototype.getClientRects = function () { const r = [...get.call(this)]; return this.startOffset === 3 && r.length === 1 ? [new DOMRect(60, 0, 0, 50), ...r] : r; }; })()`;
    const { browser, page: p } = await open(WEBKIT, withCanvas(page), SAFARI_RECTS);
    try {
      const ink = `(() => { const d = c.getContext('2d').getImageData(0, 0, 200, 100).data, row = [0, 0], first = [0, 0]; for (let y = 0; y < 100; y++) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 128) { const l = y < 50 ? 0 : 1; row[l] = Math.max(row[l], x); if (x < 24) first[l]++; } return { row, first }; })()`;
      const got = await p.evaluate(ink) as { row: number[]; first: number[] };
      expect(got.row[0], 'nothing after the two letters of the first line').toBeLessThan(52);
      expect(got.first[1], 'the second line starts with its first letter').toBeGreaterThan(50);
    } finally { await browser.close(); }
  });

  // Safari counts a pattern made of an SVG picture as another site's (WebKitGTK 12-23, a data: or a blob: url alike): the
  // whole canvas could not be read again, and a work with a grain behind it (Droste) stopped at its first picture. Given by hand.
  it('draws an SVG texture that repeats, and the canvas can still be read', async () => {
    const svg = encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'><rect width='10' height='20' fill='rgb(255,0,0)'/></svg>");
    const page = `<!doctype html><html><head><style>html,body{margin:0}#c{width:100px;height:100px}#t{width:100px;height:100px;background:url("data:image/svg+xml,${svg}")}</style></head><body>
<canvas id="c" width="100" height="100" layoutsubtree><div id="t" drawable></div></canvas>
<script>window.log={paints:0};c.addEventListener('paint',function(){log.paints++;var x=c.getContext('2d');x.clearRect(0,0,100,100);x.drawElementImage(t,0,0)});c.requestPaint()</script></body></html>`;
    const SAFARI_PATTERNS = `(() => { const P = CanvasRenderingContext2D.prototype, svgs = new WeakSet(), shut = new WeakSet(), { createPattern, fill, fillRect, drawImage, getImageData } = P;
      P.createPattern = function (s, r) { const p = createPattern.call(this, s, r); if (s instanceof HTMLImageElement && /svg/.test(s.src) || shut.has(s)) svgs.add(p); return p; };
      P.fill = function (...a) { if (svgs.has(this.fillStyle)) shut.add(this.canvas); return fill.apply(this, a); };
      P.fillRect = function (...a) { if (svgs.has(this.fillStyle)) shut.add(this.canvas); return fillRect.apply(this, a); };
      P.drawImage = function (s, ...a) { if (shut.has(s)) shut.add(this.canvas); return drawImage.call(this, s, ...a); };
      P.getImageData = function (...a) { if (shut.has(this.canvas)) throw new DOMException('The operation is insecure.', 'SecurityError'); return getImageData.apply(this, a); }; })()`;
    const { browser, page: p } = await open(WEBKIT, withCanvas(page), SAFARI_PATTERNS);
    try {
      await p.waitForTimeout(300);
      const at = (X: number) => p.evaluate(`[...c.getContext('2d').getImageData(${X}, 50, 1, 1).data]`);
      expect(await at(65), 'the fourth tile').toEqual([255, 0, 0, 255]);
      expect(await at(75), 'its empty half').toEqual([0, 0, 0, 0]);
    } finally { await browser.close(); }
  });

  it('fills letters with their background where the page says so (a gradient headline, Droste\'s inked legend), and paints no bar', async () => {
    const page = `<!doctype html><html><head><style>html,body{margin:0}#c{width:200px;height:100px}#t{width:200px;height:100px;font:80px/100px monospace;color:transparent;background:linear-gradient(rgb(0,0,255),rgb(0,0,255));-webkit-background-clip:text;background-clip:text}</style></head><body>
<canvas id="c" width="200" height="100" layoutsubtree><div id="t" drawable><b>H</b></div></canvas>
<script>window.log={paints:0};c.addEventListener('paint',function(){log.paints++;var x=c.getContext('2d');x.clearRect(0,0,200,100);x.drawElementImage(t,0,0)});c.requestPaint()</script></body></html>`;
    const { browser, page: p } = await open(WEBKIT, withCanvas(page));
    try {
      const got = await p.evaluate(`(() => { const d = c.getContext('2d').getImageData(0, 0, 200, 100).data; let blue = 0, right = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { if (d[i + 2] > 200 && d[i] < 40) blue++; if ((i / 4) % 200 > 100) right++; } return { blue, right }; })()`) as { blue: number; right: number };
      expect(got.blue, 'the letter, in the background\'s colour').toBeGreaterThan(300);
      expect(got.blue, 'the letter alone').toBeLessThan(4000);
      expect(got.right, 'nothing where there is no letter').toBe(0);
    } finally { await browser.close(); }
  });

  // A width the page asks of a variable font (font-variation-settings) is unknown to a canvas's font: Swarm's headline, laid out
  // at 85 px a word, was drawn at 109, letter over letter (12-23). The page's narrower measure is given here by hand.
  it('draws spaced letters no wider than the page laid them out', async () => {
    const page = `<!doctype html><html><head><style>html,body{margin:0}#c{width:300px;height:100px}#t{width:300px;height:100px;font:80px/100px monospace;letter-spacing:-1px;color:#000}</style></head><body>
<canvas id="c" width="300" height="100" layoutsubtree><div id="t" drawable>HHH</div></canvas>
<script>window.log={paints:0};c.addEventListener('paint',function(){log.paints++;var x=c.getContext('2d');x.clearRect(0,0,300,100);x.drawElementImage(t,0,0)});c.requestPaint()</script></body></html>`;
    const NARROW = `(() => { const get = Range.prototype.getClientRects; Range.prototype.getClientRects = function () { return [...get.call(this)].map((q) => new DOMRect(q.x / 2, q.y, q.width / 2, q.height)); }; })()`;
    const { browser, page: p } = await open(WEBKIT, withCanvas(page), NARROW);
    try {
      const gaps = await p.evaluate(`(() => { const d = c.getContext('2d').getImageData(0, 30, 300, 1).data; let n = 0, was = false; for (let x = 0; x < 300; x++) { const on = d[x * 4 + 3] > 128; if (on && !was) n++; was = on; } return n; })()`);
      expect(gaps, 'three letters of two stems each, none over another').toBe(6);
    } finally { await browser.close(); }
  });

  // Knitted Page fits its card to the screen with CSS zoom (12-23): the boxes were read at their zoomed size, the letters at their own.
  it('draws what CSS zoom made smaller, letters and padding too, and leaves the page as it was', async () => {
    const page = `<!doctype html><html><head><style>html,body{margin:0}#c{width:200px;height:200px}#t{width:200px;height:200px;display:flow-root}#z{zoom:.25;margin:40px;padding:80px;width:400px;font:200px/240px monospace;color:#00f;background:#f00}</style></head><body>
<canvas id="c" width="200" height="200" layoutsubtree><div id="t" drawable><div id="z">H</div></div></canvas>
<script>window.log={paints:0};c.addEventListener('paint',function(){log.paints++;var x=c.getContext('2d');x.clearRect(0,0,200,200);x.drawElementImage(t,0,0)});c.requestPaint()</script></body></html>`;
    const { browser, page: p } = await open(WEBKIT, withCanvas(page));
    try {
      const got = await p.evaluate(`(() => { const d = c.getContext('2d').getImageData(0, 0, 200, 200).data, box = (k) => { let l = 999, t = 999, r = -1, b = -1; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (k(d, (y * 200 + x) * 4)) { l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x); b = Math.max(b, y); } return [l, t, r - l + 1, b - t + 1]; }; return { all: box((d, i) => d[i + 3] > 128), ink: box((d, i) => d[i + 2] > 200), style: z.getAttribute('style') || '' }; })()`) as { all: number[]; ink: number[]; style: string };
      expect(got.all, 'the box: 560 by 400 at a quarter, 10 from the edge').toEqual([10, 10, 140, 100]);
      expect(got.ink[0], 'the letter, inside its padding').toBeGreaterThanOrEqual(30);
      expect(got.ink[3], 'a capital of a 50 px font').toBeLessThan(45);
      expect(got.style).toBe('');
    } finally { await browser.close(); }
  });

  it('stays out of the way where the browser has it', async () => {
    const { browser, page } = await open({ args: ['--enable-blink-features=CanvasDrawElement'] }, withCanvas(PAGE));
    try {
      expect(await page.evaluate('HTMLCanvasElement.prototype.requestPaint.toString()')).toContain('[native code]');
      expect(await page.evaluate("document.querySelector('[data-tiffin-canvas]')")).toBeNull();
    } finally { await browser.close(); }
  });
});
