// The 2-minute VC walk, end to end on a phone (390x844, signed out, iOS Safari UA): open the link, the hero, three
// sideways swipes, Make it mine, sign in, the page in Mine, Share, the preview. Google is stood in for by the test
// sign-in (POST /auth/test with the same `then`; the staging proxy adds its key); born and agree are tapped as a person would.
// Usage: node rehearse.mjs <origin> <outdir>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { useLocal } from './local.mjs';
const [,, origin = 'https://staging.tiffin.club', out = 'rehearsal'] = process.argv;
mkdirSync(out, { recursive: true });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && origin.startsWith('https') ? { server: process.env.HTTPS_PROXY } : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true });
await useLocal(ctx, origin, process.env.LOCAL_DIST);
await ctx.addInitScript(() => { navigator.share = async (d) => { window.__shared = d; }; });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
const steps = [];
let t0 = Date.now(), n = 0;
const step = async (what, sees, fn) => { const s = Date.now(); await fn(); const ms = Date.now() - s; n++; await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}.png` }); steps.push({ n, what, sees, ms, at: Date.now() - t0, url: new URL(p.url()).search }); };
const drag = async (x0, y0, x1, y1, ms = 220) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10 }] }); await p.waitForTimeout(ms / 10); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const on = (id) => p.waitForFunction((x) => location.search.includes(x), id, { timeout: 20000 });
const tapEl = (loc) => loc.evaluate((e) => e.click());
const HERO = 'pg_1f655k1g006y3h4v6e', MOON = 'pg_0t0s394f1b1w4d1h0g', ART = 'pg_471e0h6h5o6b0u2k4v', CLAUDE = 'pg_0i5b17146j0k1h5g5l';

await step('Open the link', 'Event Horizon full screen, moving; no wordmark', async () => {
  t0 = Date.now();
  await p.goto(`${origin}/?p=${HERO}`, { waitUntil: 'domcontentloaded' });
  const f = await (await p.waitForSelector(`iframe[src*="${HERO}"]`, { timeout: 20000 })).contentFrame();
  await f.waitForSelector('canvas', { timeout: 20000 });
  await p.waitForTimeout(1500);
});
await step('Watch the hero', 'the disk turning, the clock counting down', () => p.waitForTimeout(6000));
for (const [id, name] of [[MOON, "Tonight's Moon"], [ART, 'Artemis'], [CLAUDE, 'Claude']]) {
  await step(`Swipe sideways to ${name}`, name + (id === ART || id === CLAUDE ? ', its foot showing the day it was kept' : ''), async () => { await drag(330, 420, 40, 420); await on(id); await p.waitForTimeout(2500); });
}
await step('Swipe back to Artemis', 'Artemis again', async () => { await drag(40, 420, 330, 420); await on(ART); await p.waitForTimeout(1500); });
await step('Tap Make it mine', 'the curtain: Continue with Google', async () => { await tapEl(p.getByRole('button', { name: 'Make it mine', exact: true })); await p.getByText('Continue with Google').first().waitFor({ timeout: 10000 }); await p.waitForTimeout(800); });
// Continue with Google is tapped as a person would; where it goes is caught at Google's door (no Google in a headless run).
let google = '';
await p.route('**/auth/google/start**', (r) => { google = r.request().url(); return r.fulfill({ status: 204 }); });
await tapEl(p.getByRole('button', { name: 'Continue with Google' }).first());
await p.waitForTimeout(800);
await step('Sign in (test sign-in stands in for Google)', 'back in tiffin: date of birth', async () => {
  const then = google ? new URL(google).searchParams.get('then') : null;
  if (then === null) throw new Error('Continue with Google carried no way back');
  const r = await p.request.post(`${origin}/auth/test${then ? '?then=' + encodeURIComponent(then) : ''}`, { headers: { 'x-tiffin': '1' } });
  if (r.status() !== 200) throw new Error('test sign-in ' + r.status());
  await p.goto(`${origin}/?join=1`, { waitUntil: 'domcontentloaded' });
  await p.getByRole('button', { name: 'Skip' }).first().waitFor({ timeout: 15000 });
  await p.waitForTimeout(600);
});
await step('Skip the birth date, Agree', 'Mine opens on Artemis, now theirs', async () => {
  await tapEl(p.getByRole('button', { name: 'Skip' }).first());
  await p.getByRole('button', { name: 'Agree' }).waitFor({ timeout: 10000 });
  await tapEl(p.getByRole('button', { name: 'Agree' }));
  await p.waitForFunction((x) => location.search.includes(x) && document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === 'Mine', ART, { timeout: 25000 });
  await p.waitForTimeout(2500);
});
const mine = await p.evaluate(async () => (await (await fetch('/api/feed?tab=mine')).json()).pages.map((x) => x.id));
await step('Share it (More, Share)', 'the share sheet with the page\'s link', async () => {
  await tapEl(p.getByRole('button', { name: 'More', exact: true }).first());
  await p.getByRole('button', { name: 'Share' }).first().waitFor({ timeout: 8000 });
  await p.waitForTimeout(500);
  await tapEl(p.getByRole('button', { name: 'Share' }).first());
  await p.waitForFunction(() => window.__shared, null, { timeout: 8000 });
});
const shared = await p.evaluate(() => window.__shared);
const preview = await (await p.request.get(shared.url)).text();
const og = Object.fromEntries([...preview.matchAll(/<meta property="(og:[a-z]+)" content="([^"]*)">/g)].map((m) => [m[1], m[2]]));
const img = og['og:image'] ? (await p.request.get(og['og:image'])).status() : null;
// The friend opens it, signed out.
const friend = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true })).newPage();
await useLocal(friend.context(), origin, process.env.LOCAL_DIST);
const ft = Date.now();
await friend.goto(shared.url, { waitUntil: 'domcontentloaded' });
await friend.waitForSelector(`iframe[src*="${new URL(shared.url).searchParams.get('p')}"]`, { timeout: 20000 });
await friend.waitForTimeout(2500);
await friend.screenshot({ path: `${out}/${String(n + 1).padStart(2, '0')}-friend.png` });
steps.push({ n: n + 1, what: 'The friend opens the link (signed out)', sees: 'the same page, playing', ms: Date.now() - ft, url: new URL(friend.url()).search });
const report = { google, steps, total: steps.reduce((a, s) => a + s.ms, 0), mine, shared, og, ogImage: img };
writeFileSync(`${out}/rehearsal.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await b.close();
