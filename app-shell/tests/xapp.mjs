import { createRequire } from 'node:module';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const UA = {
  'iphone-safari': [webkit, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'],
  'x-iphone': [webkit, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/24A437 Twitter for iPhone/12.26'],
  'x-android': [chromium, 'Mozilla/5.0 (Linux; Android 17; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/150.0.0.0 Mobile Safari/537.36 TwitterAndroid'],
};
for (const [n, [b, userAgent]] of Object.entries(UA)) {
  const br = await b.launch(), ctx = await br.newContext({ userAgent, viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'en-US' }), p = await ctx.newPage();
  try { await p.goto('https://staging.tiffin.club/auth/google/start', { timeout: 30000 }); await p.waitForTimeout(3000); console.log('X', n, new URL(p.url()).host + new URL(p.url()).pathname, '::', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300)); await p.screenshot({ path: `${process.env.SHOTS}/x-${n}.png` }); } catch (e) { console.log('X', n, String(e).slice(0, 200)); }
  await br.close();
}
