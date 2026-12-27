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
{ // The TV, and the way back once tiffin answers again.
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block' }), p = await ctx.newPage(); let cut = true;
  await p.route((u) => u.pathname === '/api/pages/' + PAGE, (r) => (cut ? r.abort('connectionreset') : r.continue()));
  await p.goto(`${BASE}/tv?p=${PAGE}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000); const says = () => p.locator('.tv-closed-card').innerText().catch(() => null);
  console.log('tv cut', JSON.stringify(await says()), await p.evaluate(() => location.pathname + location.search)); await p.screenshot({ path: `${OUT}/staging-tv-cut.png` });
  cut = false; await p.keyboard.press('Enter'); await p.waitForTimeout(5000); console.log('tv answered', JSON.stringify(await says())); await ctx.close();
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', colorScheme: 'dark' }), q = await c2.newPage(); cut = true;
  await q.route((u) => u.pathname === '/api/pages/' + PAGE, (r) => (cut ? r.abort('connectionreset') : r.continue()));
  await q.goto(`${BASE}/?p=${PAGE}`, { waitUntil: 'domcontentloaded' }); await q.getByRole('button', { name: 'Try again' }).waitFor({ timeout: 20000 }); cut = false; await q.getByRole('button', { name: 'Try again' }).tap(); await q.waitForTimeout(4000);
  console.log('phone pressed again', await q.evaluate(() => JSON.stringify({ at: location.pathname + location.search, shut: document.querySelector('.shut')?.dataset.why ?? null }))); await c2.close();
}
await b.close();
