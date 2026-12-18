// From a shut stage, the one way on: Open the Lounge, then the address and the page on stage.
import { chromium } from 'playwright';
const [,, url, out] = process.argv;
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && !url.startsWith('http://127') ? { server: process.env.HTTPS_PROXY } : undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
const p = await ctx.newPage(); await p.goto(url); await p.waitForTimeout(2500);
await p.getByRole('button', { name: 'Open the Lounge' }).tap(); await p.waitForTimeout(3000);
await p.screenshot({ path: out });
console.log(JSON.stringify({ final: p.url(), shut: await p.locator('.shut').count(), onStage: await p.evaluate(() => [...document.querySelectorAll('iframe')].filter((f) => f.getBoundingClientRect().width > 300 && Math.abs(f.getBoundingClientRect().left) < 5).map((f) => f.src.split('?')[0].split('/').pop())) }));
await b.close();
