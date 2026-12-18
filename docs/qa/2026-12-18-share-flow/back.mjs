import { chromium } from 'playwright';
const B = 'http://127.0.0.1:8799', P = process.argv[2], out = process.argv[3];
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
const p = await ctx.newPage(); await p.goto(B + '/?p=' + P); await p.waitForTimeout(2500);
await p.screenshot({ path: out + '-1-shut.png' });
await p.getByText('Sign in to open').tap(); await p.waitForTimeout(2500);
await p.screenshot({ path: out + '-2-step.png' });
await p.getByText('Skip', { exact: true }).tap(); await p.waitForTimeout(1500);
await p.screenshot({ path: out + '-3-agree.png' });
const who = await p.evaluate(() => fetch('/api/me').then((r) => r.json()));
const id = 'g_' + who.joining.email.split('@')[0];
// The owner case: the test sign-in always makes a new person, so the page is given to the person signing in (local D1 only).
// Done as joining answers (the person exists only then), before the app follows its \`then\`.
if (process.argv[4] === 'owner') await p.route('**/api/join', async (r) => { const res = await r.fetch(); (await import('node:child_process')).execSync(`npx wrangler d1 execute DB --local --command "UPDATE pages SET made_by = '${id}' WHERE id = '${P}'"`, { cwd: '/home/user/tiffin/app-shell', stdio: 'ignore' }); await r.fulfill({ response: res }); });
const agree = p.getByRole('button', { name: /agree|continue|accept/i }).first();
console.log('agree button:', await agree.innerText().catch(() => 'none'));
await agree.tap(); const t0 = Date.now();
let on = null;
for (let i = 0; i < 80 && on === null; i++) { await p.waitForTimeout(100); if (await p.evaluate((id) => [...document.querySelectorAll('iframe')].some((f) => f.src.includes('/play/' + id) && f.getBoundingClientRect().width > 300 && Math.abs(f.getBoundingClientRect().left) < 5), P).catch(() => false)) on = Date.now() - t0; }
await p.waitForTimeout(1500);
await p.screenshot({ path: out + '-4-back.png' });
console.log(JSON.stringify({ final: p.url(), onStageMs: on, shut: await p.locator('.shut').count(), shutText: await p.locator('.shut').innerText().catch(() => null) }));
await b.close();
