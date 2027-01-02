// Profile in a real browser over the real worker (web/src/Profile.tsx): the person and their works, the settings behind a button, and one step
// back at a time, by Escape and by the system's back.
//   node tests/profile.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8979, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); await p.goto(BASE + '/');
  const j = (path, body) => p.evaluate(async ([path, body]) => (await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) })).json(), [path, body]);
  await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {});
  const title = () => p.locator('.pf').getAttribute('aria-label');
  const is = async (t, how) => { await p.waitForFunction((t) => document.querySelector('.pf')?.getAttribute('aria-label') === t, t, { timeout: 3000 }).catch(async () => fail(`${how} led to "${await title().catch(() => 'nowhere')}", not "${t}"`)); };
  const open = async () => { await p.goto(BASE + '/'); await p.locator('.header .end button').last().click(); await is('Settings', 'the header'); await p.waitForTimeout(500); };
  const shot = (n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/profile-${n}.png` }) : undefined);
  const me = () => p.evaluate(async () => (await fetch('/api/me')).json());

  // 1. One page: the AIs with the line to paste, and an app lifted from the dial stands in that row with its own way in.
  await open(); await p.locator('.set .pair').waitFor(); await shot('new');
  if (await p.evaluate(() => document.querySelector('.pf-body').scrollWidth > innerWidth)) fail('the page is wider than the screen');
  const small = await p.locator('.pf-head button, .set .pf-row').evaluateAll((es) => es.map((e) => [e.ariaLabel ?? e.textContent, e.offsetWidth, e.offsetHeight]).filter(([, w, h]) => w < 44 || h < 44)); if (small.length) fail(`too small to press: ${small}`);
  await p.evaluate(() => [...document.querySelectorAll('.set .mcp-icon')].find((e) => { const r = e.getBoundingClientRect(); return r.left > 40 && r.right < 350; }).click());
  await p.locator('.mcp-at').getByRole('button', { name: 'Connect' }).waitFor().catch(() => fail('an app lifted from the dial has no way in'));
  await p.locator('.set .pair').waitFor({ timeout: 9000 }).catch(() => fail('left alone, the line to paste does not come back'));

  // 2. What a new work does is kept on the account; the glass and the look on this device.
  if (!(await me()).spins) fail('new works do not open to spin-offs at first');
  await p.getByRole('switch', { name: 'Spin-offs', exact: true }).click(); await p.waitForTimeout(500);
  if ((await me()).spins !== false) fail('the switch is not kept');
  if ((await me()).changesWait !== true) fail('a change does not wait at first');
  await p.getByRole('switch', { name: 'Changes wait for my yes' }).click(); await p.waitForTimeout(500);
  if ((await me()).changesWait !== false) fail('that changes no longer wait is not kept');
  // A finger takes the glass across: on the way it swells past its groove, let go past the middle it is on, and once; let go short of it, nothing is turned.
  const wait = p.getByRole('switch', { name: 'Changes wait for my yes' }), groove = wait.locator('.switch'), g = await groove.boundingBox(), y = g.y + g.height / 2;
  const across = async (to) => { await p.mouse.move(g.x + 16, y); await p.mouse.down(); for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + 16 + to * i / 6, y); await p.waitForTimeout(30); } await p.waitForTimeout(140); const h = (await groove.locator('i').boundingBox()).height; await shot('across'); await p.mouse.up(); await p.waitForTimeout(500); return h; };
  const tall = await across(7); if (tall <= g.height) fail(`held, the glass of the switch does not stand out of its groove (${tall} in ${g.height})`);
  if ((await me()).changesWait !== false) fail('a switch let go short of the middle was turned');
  await across(20); if ((await me()).changesWait !== true || await wait.getAttribute('aria-checked') !== 'true') fail('a switch taken across is not on');
  const glass = p.getByRole('slider', { name: 'Glass, from clear to solid' }); await glass.focus(); for (let i = 0; i < 30; i++) await p.keyboard.press('ArrowRight');
  await p.getByRole('radio', { name: 'Light' }).click(); await shot('set');
  await open(); const kept = await p.evaluate(() => [document.documentElement.dataset.look, Number(getComputedStyle(document.documentElement).getPropertyValue('--z')).toFixed(2), document.querySelector('[role=switch]').getAttribute('aria-checked')].join());
  if (!/^light,0\.30,/.test(kept)) fail(`after coming back it stands ${kept}`);
  await p.emulateMedia({ colorScheme: 'dark' }); await p.getByRole('radio', { name: 'System' }).click();
  if (await p.evaluate(() => document.documentElement.dataset.look) !== 'dark') fail('System is not the device\'s look');
  await p.emulateMedia({ colorScheme: 'light' }); await p.waitForFunction(() => document.documentElement.dataset.look === 'light', null, { timeout: 2000 }).catch(() => fail('System did not follow the device'));

  // 3. Their name is pressed to change it.
  await p.locator('.pf-name').click(); await p.locator('.pf-field input').fill('Mina'); await p.keyboard.press('Enter');
  await p.locator('.pf-name', { hasText: '@Mina' }).waitFor().catch(() => fail('the name did not change'));

  // 4. What needs more room opens inside, and back is one step, whichever way it is asked.
  for (const [how, back] of [['Escape', () => p.keyboard.press('Escape')], ['the system\'s back', () => p.evaluate(() => history.back())], ['its Back', () => p.getByRole('button', { name: 'Back' }).click()]]) {
    await p.locator('.pf-row', { hasText: 'Hidden' }).click(); await is('Hidden', 'its row'); await p.waitForTimeout(200);
    await back(); await is('Settings', how); await p.waitForTimeout(200);
  }
  await p.keyboard.press('Escape'); await p.locator('.pf').waitFor({ state: 'detached' }).catch(() => fail('Escape did not leave it'));

  // 5. Signed out: the way in and what needs no one.
  const out = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), q = await out.newPage(); await q.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* none */ } });
  await q.goto(BASE + '/'); await q.locator('.header .end button').last().click(); await q.locator('.pf-row', { hasText: 'Tone' }).waitFor();
  if (await q.locator('.set .pair, .pf-name, [role=switch]').count()) fail('signed out, it shows what is a person\'s');
  await q.locator('.pf-row', { hasText: 'Tone' }).click(); await q.waitForTimeout(200); await q.keyboard.press('Escape');
  await q.waitForFunction(() => document.querySelector('.pf')?.getAttribute('aria-label') === 'Settings', null, { timeout: 3000 }).catch(() => fail('signed out, Escape did not lead back'));
  console.log('profile ok: one page to set, kept on the account and the device, one step back at a time');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
