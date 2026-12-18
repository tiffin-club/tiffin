// Signed-out recipient: open a link, time until the named page's frame is on stage, use it, then re-share.
import { chromium } from 'playwright';
const [,, url, id, out, kind] = process.argv;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && !process.argv[2].startsWith('http://127') ? { server: process.env.HTTPS_PROXY } : undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true, permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.addInitScript(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const p = await ctx.newPage();
const t0 = Date.now(); const seen = [];
p.on('request', (r) => { const m = r.url().match(/\/play\/([^/?]+)\?/); if (m) seen.push([Date.now() - t0, m[1]]); });
await p.goto(url, { waitUntil: 'domcontentloaded' });
let onStage = null;
for (let i = 0; i < 80 && onStage === null; i++) {
  await p.waitForTimeout(100);
  const ok = await p.evaluate((id) => [...document.querySelectorAll('iframe')].some((f) => f.src.includes('/play/' + id) && f.getBoundingClientRect().width > 300 && Math.abs(f.getBoundingClientRect().left) < 5), id);
  if (ok) onStage = Date.now() - t0;
}
await p.waitForTimeout(1500);
await p.screenshot({ path: out + '-landed.png' });
const fr = p.frames().find((f) => f.url().includes('/play/' + id));
let used = null;
if (fr && kind === 'marble') {
  const box = await (await p.$(`iframe[src*="/play/${id}"]`)).boundingBox();
  const s = await p.context().newCDPSession(p);
  const tap = async (x, y) => { for (const type of ['touchStart', 'touchEnd']) await s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); };
  const laneY = (i) => { const H = box.height, top = H * .3, bot = H * .74; return box.y + top + (bot - top) * (i + .5) / 5; };
  await tap(box.x + 60, laneY(2)); await p.waitForTimeout(300);
  const go = await fr.$('#go'); const gb = await go.boundingBox(); await tap(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await p.waitForTimeout(6000);
  used = await fr.evaluate(() => ({ picked: window.__picked, finished: window.__finished, said: document.getElementById('say').textContent }));
} else if (fr && kind === 'daylight') {
  const s = await p.context().newCDPSession(p);
  const btn = await fr.$('#bars button:nth-child(6)'); const bb = await btn.boundingBox();
  const box = await (await p.$(`iframe[src*="/play/${id}"]`)).boundingBox();
  for (const type of ['touchStart', 'touchEnd']) await s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + bb.x + bb.width / 2, y: box.y + bb.y + bb.height / 2 }] });
  await p.waitForTimeout(800);
  used = await fr.evaluate(() => ({ month: window.__month, hours: document.getElementById('hours').textContent }));
}
await p.screenshot({ path: out + '-used.png' });
// Gesture: a vertical drag on the page's own surface; then which page holds the stage.
const onTop = () => p.evaluate(() => { const f = [...document.querySelectorAll('iframe')].find((f) => { const r = f.getBoundingClientRect(); return r.width > 300 && Math.abs(r.top) < 40 && Math.abs(r.left) < 5; }); return f ? (f.src.match(/play\/([^/?]+)/) || [])[1] : null; });
let gesture = null;
if (fr) {
  const s = await p.context().newCDPSession(p);
  const drag = async (x, y0, y1) => { await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] }); for (let i = 1; i <= 8; i++) { await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / 8 }] }); await p.waitForTimeout(16); } await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(1200); };
  const before = await onTop();
  await drag(200, 520, 300);
  const afterPageDrag = await onTop();
  gesture = { before, afterPageDrag };
}
// Re-share: whatever control the screen offers named Share.
let reshared = null;
const share = p.getByRole('button', { name: /^share/i }).first();
if (await share.count()) { await share.click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(500); reshared = await p.evaluate(() => window.__shared); }
else { const more = p.getByRole('button', { name: /more/i }).first(); if (await more.count()) { await more.click().catch(() => {}); await p.waitForTimeout(600); await p.screenshot({ path: out + '-more.png' }); const s2 = p.getByRole('button', { name: /share/i }).first(); if (await s2.count()) { await s2.click().catch(() => {}); await p.waitForTimeout(500); reshared = await p.evaluate(() => window.__shared); } } }
console.log(JSON.stringify({ gesture, url, onStageMs: onStage, framesAsked: seen, final: p.url(), used, reshared }, null, 1));
await b.close();
