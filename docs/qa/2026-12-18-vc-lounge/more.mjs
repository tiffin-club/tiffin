// Mine signed out, "Make it mine" signed out, and (signed in by the test sign-in) Share from a Mine page.
// Usage: node more.mjs <origin> <outdir>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { useLocal } from './local.mjs';
const [,, origin = 'https://staging.tiffin.club', out = 'shots'] = process.argv;
mkdirSync(out, { recursive: true });
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && origin.startsWith('https') ? { server: process.env.HTTPS_PROXY } : undefined });
const log = {};
const open = async () => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true });
  await useLocal(ctx, origin, process.env.LOCAL_DIST);
  await ctx.addInitScript(() => { navigator.share = undefined; navigator.clipboard.writeText = async (t) => { window.__copied = t; }; });
  return [ctx, await ctx.newPage()];
};
// 1. Mine, signed out.
let [ctx, p] = await open();
await p.goto(origin + '/?p=pg_1f655k1g006y3h4v6e', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/root.png` });
await p.getByRole('tab', { name: 'Mine', exact: true }).evaluate((e) => e.click()); await p.waitForTimeout(2000);
await p.screenshot({ path: `${out}/mine-signed-out.png` });
log.mine = await p.evaluate(() => document.body.innerText.slice(0, 300));
// 2. Make it mine, signed out, on a Lounge page that offers it (or say none does).
await p.goto(origin + '/?p=pg_471e0h6h5o6b0u2k4v', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
const fk = p.getByRole('button', { name: 'Make it mine', exact: true });
log.forkOnPg = await fk.count();
await p.screenshot({ path: `${out}/pg-rail.png` });
await p.goto(origin + '/?p=t-yarn-a-com', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500);
await p.getByRole('button', { name: 'Make it mine', exact: true }).evaluate((e) => e.click()).catch((e) => { log.forkErr = String(e); });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}/fork-signed-out.png` });
log.forkSignedOut = { url: p.url(), text: await p.evaluate(() => document.body.innerText.slice(0, 300)) };
await ctx.close();
// 3. Signed in: a Mine page's share.
[ctx, p] = await open();
const r = await p.request.post(origin + '/auth/test', { headers: { 'x-tiffin': '1' } });
log.signin = r.status();
await p.goto(origin + '/?p=pg_1f655k1g006y3h4v6e', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/root.png` });
await p.getByRole('tab', { name: 'Mine', exact: true }).evaluate((e) => e.click()); await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/mine-signed-in.png` });
log.mineIn = await p.evaluate(() => document.body.innerText.slice(0, 300));
await ctx.close();
writeFileSync(`${out}/more.json`, JSON.stringify(log, null, 1));
console.log(JSON.stringify(log, null, 1));
await b.close();
