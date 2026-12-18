// Opens a link in a fresh, signed-out iPhone-sized context (ChatGPT iOS in-app browser UA) and shoots it over time.
import { chromium } from 'playwright';
const [,, url, out, ...rest] = process.argv;
const at = (rest[0] ?? '1500,5000').split(',').map(Number);
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY && !process.argv[2].startsWith('http://127') ? { server: process.env.HTTPS_PROXY } : undefined });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'dark', ignoreHTTPSErrors: true });
const p = await ctx.newPage();
const log = [];
p.on('response', (r) => { const u = r.url(); if (/\/api\/|\/play\//.test(u)) log.push(`${r.status()} ${u.replace(/^https:\/\/[^/]+/, '')}`); });
const t0 = Date.now();
await p.goto(url, { waitUntil: 'domcontentloaded' });
let last = 0;
for (const t of at) { await p.waitForTimeout(t - last); last = t; await p.screenshot({ path: `${out}-${t}.png` }); }
const text = await p.evaluate(() => document.body.innerText.slice(0, 400));
console.log(JSON.stringify({ url, final: p.url(), text, log }, null, 1));
await b.close();
