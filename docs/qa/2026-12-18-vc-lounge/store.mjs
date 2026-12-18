// D1: the store part of the VC walk (390x844, signed out, iOS UA): from the hero, swipe to the store tiffin the curator
// posted, pick a size, tap Buy (the handoff is kept, then the store), Make it mine, sign in (test sign-in, same `then`),
// the store page in Mine with its curator's mark, Buy again from the fork. Usage: node store.mjs <origin> <outdir>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { useLocal } from './local.mjs';
const [,, origin = 'https://staging.tiffin.club', out = 'store-walk'] = process.argv;
mkdirSync(out, { recursive: true });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true });
await useLocal(ctx, origin, process.env.LOCAL_DIST);
const gone = [];
await ctx.route('https://mejuri.com/**', (r) => { gone.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: '<title>mejuri.com</title><h1 style="font:600 40px system-ui;padding:40px">mejuri.com</h1>' }); });
const p = await ctx.newPage();
const nav = []; p.on('framenavigated', (f) => { if (f === p.mainFrame()) nav.push([Date.now() - t0, new URL(f.url()).search]); });
p.on('response', async (r) => { if (r.url().includes('/api/feed') && Date.now() - t0 > 12000) nav.push([Date.now() - t0, 'feed ' + new URL(r.url()).search + ' ' + ((await r.json().catch(() => ({}))).pages || []).slice(0, 3).map((x) => x.id).join(',')]);
  if (r.url().includes('/api/fork')) nav.push([Date.now() - t0, 'fork ' + r.status() + ' ' + (await r.text().catch(() => ''))]); });
const steps = []; let t0 = Date.now(), n = 0;
const step = async (what, fn) => { const s = Date.now(); await fn(); n++; await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}.png` }); steps.push({ n, what, ms: Date.now() - s, at: Date.now() - t0, url: new URL(p.url()).search }); };
const tapEl = (loc) => loc.evaluate((e) => e.click());
const PAGE = 't-mejuri-com.1';
const frame = async () => (await (await p.waitForSelector(`iframe[src*="${PAGE}"]`, { timeout: 20000 })).contentFrame());
await step('Open the store tiffin the curator posted', async () => { t0 = Date.now(); await p.goto(`${origin}/?p=${PAGE}`, { waitUntil: 'domcontentloaded' }); const f = await frame(); await f.waitForSelector('a.buy', { timeout: 20000 }); await p.waitForTimeout(2500); });
const foot = await p.evaluate(() => { const i = document.querySelector('.info .from .by'); return i ? { label: i.getAttribute('aria-label'), bg: getComputedStyle(i).backgroundImage.slice(0, 60) } : null; });
await step('Pick a size', async () => { const f = await frame(); const o = f.locator('.opt:not([data-out])').nth(2); await o.click(); await p.waitForTimeout(900); });
const picked = await (await frame()).evaluate(() => ({ opt: document.querySelector('.opt[aria-pressed="true"]')?.textContent, price: document.querySelector('.price, [class*=price]')?.textContent, buy: document.querySelector('a.buy')?.getAttribute('href') }));
let popup = null;
await step('Tap Buy', async () => { const f = await frame(); const pp = ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null); await f.locator('a.buy').click(); popup = await pp; await p.waitForTimeout(1500); });
const buyWent = popup ? popup.url() : p.url();
if (popup) { await popup.screenshot({ path: `${out}/${String(n).padStart(2, '0')}-store.png` }); await popup.close(); }
if (!p.url().includes(PAGE)) { await p.goto(`${origin}/?p=${PAGE}`, { waitUntil: 'domcontentloaded' }); await frame(); await p.waitForTimeout(1500); }
await step('Tap Make it mine', async () => { await tapEl(p.getByRole('button', { name: 'Make it mine', exact: true })); await p.getByText('Continue with Google').first().waitFor({ timeout: 10000 }); await p.waitForTimeout(800); });
let google = null;
await p.route('**/auth/google/start**', (r) => { google = r.request().url(); return r.fulfill({ status: 204 }); });
await tapEl(p.getByRole('button', { name: 'Continue with Google' }).first());
await p.waitForTimeout(800);
await step('Google sign-in (stood in by the test sign-in)', async () => {
  const then = google ? new URL(google).searchParams.get('then') : null;
  const r = await p.request.post(`${origin}/auth/test${then ? '?then=' + encodeURIComponent(then) : ''}`, { headers: { 'x-tiffin': '1' } });
  if (!r.ok()) throw new Error('test sign-in ' + r.status());
  await p.goto(`${origin}/?join=1`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
});
for (const name of ['Skip', 'Agree']) { const btn = p.getByRole('button', { name, exact: true }).first(); if (await btn.isVisible().catch(() => false)) { await tapEl(btn); await p.waitForTimeout(1500); } }
await step('Mine: the store page, theirs, with its curator', async () => { await p.waitForFunction(() => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent === 'Mine', null, { timeout: 25000 }); await p.waitForTimeout(3000); });
await p.waitForTimeout(5000); await p.screenshot({ path: `${out}/07-end.png` }); nav.push([Date.now() - t0, 'end ' + new URL(p.url()).search + ' tab=' + await p.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent)]);
const mine = await p.evaluate(async () => (await (await fetch('/api/feed?tab=mine')).json()).pages.map((x) => ({ id: x.id, by: x.by?.name })));
const fork = mine.find((x) => x.id.startsWith('f-'));
let forkBuy = null;
if (fork) {
  const r = await p.request.get(`${origin}/play/${fork.id}.1`, { headers: { 'sec-fetch-dest': 'iframe' } });
  forkBuy = ((await r.text()).match(/class="buy" href="([^"]+)"/) || [])[1]?.replace(/&amp;/g, '&') ?? null;
  if (forkBuy) { const g = await p.request.get(forkBuy, { maxRedirects: 0 }); forkBuy = { href: forkBuy, status: g.status(), to: g.headers().location }; }
}
const report = { nav, steps, total: steps.reduce((a, s) => a + s.ms, 0), foot, picked, buyWent, gone, google, mine, fork, forkBuy };
writeFileSync(`${out}/store.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await b.close();
