// The first agent's screen as it is deployed: who is here, and the line, are stand-ins; nothing of an account is touched.
import { createRequire } from 'node:module';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const [cr, wk] = await Promise.all([chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), webkit.launch()]);
const line = 'Read https://staging.tiffin.club/mcp/skill first, connect to my tiffin account with this one-time pairing code, then start. It lasts five minutes, or until I make a newer one. If you cannot send web requests, only tell me to connect you at https://staging.tiffin.club/?agents.\nPairing code: ABCD-EFGH-2345';
const one = async (host, tag, b, width, height, look) => {
  const ctx = await b.newContext({ viewport: { width, height }, hasTouch: width < 900, deviceScaleFactor: 2, reducedMotion: 'reduce', serviceWorkers: 'block', ...(b === cr ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
  await ctx.addInitScript((l) => { try { localStorage.setItem('tiffin.greeted', '1'); localStorage.setItem('tiffin.look', l); } catch { /* a sandboxed page */ } }, look);
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  await p.route('**/api/me', (r) => r.fulfill({ json: { person: { name: 'New', googleName: 'New', email: 'new@example.com', picture: '', topics: [] }, needsAgent: true, joining: null, age: 'ok', google: true, test: false } }));
  await p.route('**/api/connectors', (r) => r.fulfill({ json: { apps: [] } }));
  await p.route('**/api/connectors/pair', (r) => r.fulfill({ json: r.request().method() === 'POST' ? { code: 'ABCD-EFGH-2345', expires_at: Date.now() + 300000, prompt: line } : { waits: true } }));
  const release = (await (await fetch(`https://${host}/api/health`)).json()).release;
  await p.goto(`https://${host}/`); await p.locator('.signin.room .pair').waitFor(); await p.waitForTimeout(2500); await p.locator('.signin.room .pair').click(); await p.locator('.cl-paste').waitFor({ state: 'attached' }); await p.waitForTimeout(1200);
  const under = await p.evaluate(() => ['.cl-back', '.cl-code', '.cl-copy'].filter((q) => { const r = document.querySelector(q).getBoundingClientRect(); return !document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(q); }));
  console.log(under.length ? 'HIDDEN' : 'SEEN  ', host, tag, release.slice(0, 8), under.join(' '));
  await p.screenshot({ path: `${process.env.SHOTS}/${host.split('.')[0]}-${tag}.png`, timeout: 60000 }); await ctx.close();
};
// Signed out at a work's link: an AI pressed in the line over it.
const pressed = async (host, tag, b, width, height) => {
  const ctx = await b.newContext({ viewport: { width, height }, hasTouch: width < 900, deviceScaleFactor: 2, reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await ctx.newPage(); p.setDefaultTimeout(20000);
  await p.goto(`https://${host}/`); const pages = await p.evaluate(async () => (await (await fetch('/api/feed?tab=lounge')).json()).pages.filter((x) => x.spins).map((x) => x.id)); if (!pages.length) { console.log('NONE  ', host, 'no work with a line'); return ctx.close(); }
  await p.goto(`https://${host}/?p=${pages[0]}`); await p.locator('.focus-say.door').waitFor({ state: 'attached' }); await p.waitForTimeout(2500); await p.locator('.focus-say.door').evaluate((e) => e.click());
  await p.locator('textarea[aria-label^="Say what to change"]').fill('Make the sea warmer'); await p.waitForTimeout(500); await p.screenshot({ path: `${process.env.SHOTS}/${host.split('.')[0]}-link-${tag}-writes.png` });
  await p.locator('[aria-label^="Connect Claude"].tk-off').evaluate((e) => e.click()); await p.waitForTimeout(3000);
  console.log(await p.locator('.reach h1').count() ? 'LEADS ' : 'STOPS ', host, tag, await p.locator('.signin-go').getAttribute('href', { timeout: 2000 }).catch(() => 'no way in'));
  await p.screenshot({ path: `${process.env.SHOTS}/${host.split('.')[0]}-link-${tag}.png`, timeout: 60000 }); await ctx.close();
};
for (const h of ['staging.tiffin.club', 'hermes.tiffin.club']) for (const r of await Promise.allSettled([one(h, 'iphone', wk, 390, 844, 'dark'), one(h, 'iphone-light', wk, 390, 844, 'light'), one(h, 'turned', wk, 844, 390, 'dark'), one(h, 'web', cr, 1440, 900, 'dark'), pressed(h, 'iphone', wk, 390, 844), pressed(h, 'web', cr, 1440, 900)])) if (r.status === 'rejected') console.log('BROKE', h, String(r.reason).slice(0, 300));
await cr.close(); await wk.close();
