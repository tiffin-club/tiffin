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
  const title = () => p.locator('.pf-head h1').textContent();
  const is = async (t, how) => { await p.waitForFunction((t) => (document.querySelector('.pf-head h1')?.textContent ?? '') === t, t, { timeout: 3000 }).catch(async () => fail(`${how} led to "${await title().catch(() => 'no profile')}", not "${t}"`)); };
  const open = async () => { await p.goto(BASE + '/'); await p.locator('.header .end button').last().click(); await is('Profile', 'the header'); await p.waitForTimeout(500); };
  const shot = (n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/profile-${n}.png` }) : undefined);

  // 1. Nothing of theirs yet: one empty card, whose Connect opens the curtain. No shelf stands empty.
  await open(); await p.locator('.pf-none').waitFor(); await shot('new');
  if (await p.locator('.pf-shelf').count() !== 1) fail('a shelf with nothing on it is shown');
  await p.locator('.pf-none').click(); await p.locator('.pf').waitFor({ state: 'detached' });

  // 2. Seven works: six stand here, the name leads to all of them in Mine, and a card plays its work.
  for (let i = 1; i <= 7; i++) await j('/api/pages', { title: `Work ${i}`, subject: `Work ${i}`, color: '#23405a', html: `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body style="background:#23405a;color:#fff"><main>Work ${i}</main></body></html>` }).then((r) => r.id ?? fail('a work was not taken: ' + JSON.stringify(r)));
  await open(); await p.locator('.pf-works .cover[data-key]').nth(5).waitFor(); await shot('works');
  if (await p.locator('.pf-works .cover').count() !== 6) fail('Mine does not show its first six');
  const wide = await p.locator('.pf-works .cover').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().width)));
  if (new Set(wide).size !== 1 || await p.evaluate(() => document.querySelector('.pf-body').scrollWidth > innerWidth)) fail(`the cards are not of one size within the screen: ${wide}`);
  await p.locator('.pf-shelf h2 button').click(); await p.locator('.pf').waitFor({ state: 'detached' });
  await p.waitForFunction(() => document.querySelector('.face[data-face="profile"]').hasAttribute('data-on')).catch(() => fail('Mine\'s name did not lead to Mine'));
  await open(); await p.locator('.pf-works .cover[data-key]').first().click();
  await p.locator('.view-play, .beside-play').first().waitFor().catch(() => fail('a card did not play its work'));

  // 3. Settings stand behind their button, and back is one step, whichever way it is asked.
  await open(); const set = p.getByRole('button', { name: 'Settings' }), box = await set.boundingBox();
  if (box.width < 44 || box.height < 44 || box.x + box.width > 390) fail(`the button is ${JSON.stringify(box)}`);
  for (const [how, back] of [['Escape', () => p.keyboard.press('Escape')], ['the system\'s back', () => p.evaluate(() => history.back())], ['its Back', () => p.getByRole('button', { name: 'Back' }).click()]]) {
    await set.click(); await is('Settings', 'the button'); if (how === 'Escape') await shot('settings');
    await p.locator('.pf-row', { hasText: 'Look & Tone' }).click(); await is('Look & Tone', 'its row'); await p.waitForTimeout(200);
    await back(); await is('Settings', how); await p.waitForTimeout(200);
    await back(); await is('Profile', how); await p.waitForTimeout(200);
  }
  await p.keyboard.press('Escape'); await p.locator('.pf').waitFor({ state: 'detached' }).catch(() => fail('Escape did not leave the profile'));

  // 4. Signed out: the way in and the settings that need no one, with no button and no shelf.
  const out = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), q = await out.newPage(); await q.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* none */ } });
  await q.goto(BASE + '/'); await q.locator('.header .end button').last().click(); await q.locator('.pf-row', { hasText: 'Look & Tone' }).waitFor();
  if (await q.locator('.pf-shelf, .pf-set').count()) fail('signed out, the profile shows what is a person\'s');
  await q.locator('.pf-row', { hasText: 'Look & Tone' }).click(); await q.waitForTimeout(200); await q.keyboard.press('Escape');
  await q.waitForFunction(() => document.querySelector('.pf-head h1')?.textContent === 'Profile', null, { timeout: 3000 }).catch(() => fail('signed out, Escape did not lead back to the profile'));
  console.log('profile ok: the person and their works, the settings behind a button, one step back at a time');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
