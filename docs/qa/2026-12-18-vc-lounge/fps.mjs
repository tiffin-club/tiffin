// Event Horizon's frame time on a phone-sized headless Chromium (SwiftShader: CPU WebGL, a floor, not an iPhone figure).
// Usage: node fps.mjs <origin> [seconds]
import { chromium } from 'playwright';
const [,, origin = 'https://staging.tiffin.club', secs = '4'] = process.argv;
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && origin.startsWith('https') ? { server: process.env.HTTPS_PROXY } : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'dark', ignoreHTTPSErrors: true });
const p = await ctx.newPage();
const t0 = Date.now();
await p.goto(`${origin}/?p=pg_1f655k1g006y3h4v6e`, { waitUntil: 'domcontentloaded' });
const el = await p.waitForSelector('iframe[src*="pg_1f655k1g006y3h4v6e"]', { timeout: 15000 });
const f = await el.contentFrame();
await f.waitForSelector('canvas', { timeout: 15000 });
const canvasAt = Date.now() - t0;
await p.waitForTimeout(2500);
const r = await f.evaluate((ms) => new Promise((done) => {
  const c = document.querySelector('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl');
  const ts = []; const end = performance.now() + ms;
  const tick = (t) => { ts.push(t); if (t < end) requestAnimationFrame(tick); else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); done({ frames: d.length, mean: d.reduce((a, b) => a + b, 0) / d.length, p50: d[Math.floor(d.length * .5)], p95: d[Math.floor(d.length * .95)], canvas: [c.width, c.height], gl: gl ? (gl.getParameter(gl.RENDERER) || 'webgl') : 'none' }); } };
  requestAnimationFrame(tick);
}), Number(secs) * 1000);
console.log(JSON.stringify({ canvasAt, ...r }, null, 1));
if (process.env.OUT) await p.screenshot({ path: process.env.OUT });
await b.close();
