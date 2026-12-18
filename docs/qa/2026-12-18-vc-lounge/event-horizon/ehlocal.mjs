import { chromium } from 'playwright';
const [,, file, out] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto('file://' + file); const cdp = await ctx.newCDPSession(p);
const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
await p.waitForTimeout(1200); await p.screenshot({ path: out + '-a-intro.png' });
// vertical drag (browse: pitch)
await touch('touchStart', [{ x: 195, y: 300 }]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: 195, y: 300 + i * 25 }]); await p.waitForTimeout(30); }
await p.waitForTimeout(600); await p.screenshot({ path: out + '-b-held.png' });
const held1 = await p.locator('#rn').textContent(); await p.waitForTimeout(1000); const held2 = await p.locator('#rn').textContent();
await touch('touchEnd', []);
// pinch out
await touch('touchStart', [{ x: 170, y: 420, id: 1 }, { x: 220, y: 420, id: 2 }]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: 170 - i * 12, y: 420, id: 1 }, { x: 220 + i * 12, y: 420, id: 2 }]); await p.waitForTimeout(30); }
await touch('touchEnd', []); await p.waitForTimeout(800); await p.screenshot({ path: out + '-c-pinch.png' });
const r1 = await p.locator('#rn').textContent(); await p.waitForTimeout(3000); const r2 = await p.locator('#rn').textContent();
console.log(JSON.stringify({ errs, heldStays: held1 === held2, held1, resumes: r1 !== r2, r1, r2 }));
await b.close();
