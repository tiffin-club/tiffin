// staging as it runs now, signed out: a page's link with no fault, with its request cut, and answered 503. Reads only.
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT, OUT = process.env.OUT, { chromium } = createRequire(ROOT + '/tests/x.mjs')('playwright');
const BASE = 'https://staging.tiffin.club', PAGE = 'pg_606b30667115366j18', b = await chromium.launch();
console.log('release', (await (await fetch(BASE + '/api/health')).json()).release);
await Promise.all([[390, 844], [1440, 900]].flatMap(([w, h]) => ['whole', 'cut', '503'].map(async (is) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, serviceWorkers: 'block', colorScheme: 'dark' }), p = await ctx.newPage();
  if (is !== 'whole') await p.route((u) => u.pathname === '/api/pages/' + PAGE, (r) => (is === 'cut' ? r.abort('connectionreset') : r.fulfill({ status: 503, body: '' })));
  await p.goto(`${BASE}/?p=${PAGE}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(12000);
  console.log('staging', w, is, await p.evaluate(() => JSON.stringify({ at: location.pathname + location.search, shut: document.querySelector('.shut')?.dataset.why ?? null, frames: document.querySelectorAll('iframe').length })));
  await p.screenshot({ path: `${OUT}/staging-${is}-${w}.png` }); await ctx.close();
})));
await b.close();
