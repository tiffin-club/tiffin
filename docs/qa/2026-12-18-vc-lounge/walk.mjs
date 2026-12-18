// The VC walk on a phone (390x844, signed out, dark): the shared link, the hero over time, swipes sideways and up,
// the Lounge pages' rails, Mine signed out. Usage: node walk.mjs <origin> <outdir>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { useLocal } from './local.mjs';
const [,, origin = 'https://staging.tiffin.club', out = 'shots'] = process.argv;
mkdirSync(out, { recursive: true });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && origin.startsWith('https') ? { server: process.env.HTTPS_PROXY } : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true });
await useLocal(ctx, origin, process.env.LOCAL_DIST);
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
const log = { timeline: [], stage: [] };
const t0 = Date.now();
const mark = (what) => log.timeline.push({ ms: Date.now() - t0, what });
const shot = async (name) => { await p.screenshot({ path: `${out}/${name}.png` }); mark('shot ' + name); };
const drag = async (x0, y0, x1, y1, ms = 220) => {
  const steps = 10;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await p.waitForTimeout(ms / steps); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const onStage = () => p.evaluate(() => ({ url: location.pathname + location.search, title: document.querySelector('.info, .foot')?.textContent?.slice(0, 80) ?? '', rail: [...document.querySelectorAll('.rail button')].map((x) => x.getAttribute('aria-label')) }));
await p.goto(`${origin}/?p=pg_1f655k1g006y3h4v6e`, { waitUntil: 'domcontentloaded' });
mark('goto');
for (const t of [600, 1500, 3000, 6000]) { await p.waitForTimeout(t - (Date.now() - t0)); await shot(`hero-${t}`); }
log.stage.push({ at: 'hero', ...(await onStage()) });
// Sideways swipe (right to left), four times, then up four times from the start.
for (let i = 1; i <= 6; i++) { await drag(330, 420, 40, 420); await p.waitForTimeout(1600); await shot(`side-${i}`); log.stage.push({ at: 'side-' + i, ...(await onStage()) }); }
await p.goto(`${origin}/?p=pg_1f655k1g006y3h4v6e`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(2500);
for (let i = 1; i <= 7; i++) { await drag(200, 640, 200, 200); await p.waitForTimeout(1600); await shot(`up-${i}`); log.stage.push({ at: 'up-' + i, ...(await onStage()) }); }
// Mine, signed out.
const mine = p.getByRole('button', { name: /mine/i }).first();
if (await mine.count()) { await mine.click().catch(() => undefined); await p.waitForTimeout(1500); await shot('mine-signed-out'); log.stage.push({ at: 'mine', ...(await onStage()) }); }
else { mark('no Mine button'); await shot('mine-signed-out'); }
log.buttons = await p.evaluate(() => [...document.querySelectorAll('button')].map((x) => x.getAttribute('aria-label') || x.textContent?.trim()).filter(Boolean));
writeFileSync(`${out}/walk.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log, null, 1));
await b.close();
