// Paste to any agent in the curtain, Connect your agents, in a real browser over the real worker (web/src/PasteAgent.tsx): only a person
// signed in has it, only a tap makes a code, the line hangs on the cloth and leaves four ways, and an agent that hands the code in is seen to be in.
//   node tests/paste-agent.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8983, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const browser = await chromium.launch();
const SIZES = [['phone', 390, 844], ['small', 320, 568], ['se', 375, 667], ['duo', 669, 951], ['tablet', 820, 1180], ['desktop', 1440, 900]];
const DESK = SIZES.at(-1);

const codeIn = (text) => /[2-9A-Z]{4}(?:-[2-9A-Z]{4}){2}/.exec(text)?.[0] ?? '';
/** The agent, elsewhere, does what the line says. */
const hand = async (code, tag, client_name) => { const r = await fetch(BASE + '/oauth/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, client_name }) }); if (!r.ok) fail(`${tag}: the code on screen was refused, ${r.status}`); };

async function at([name, width, height], signed, look = 'dark') {
  const tag = `${name}-${signed ? 'in' : 'out'}-${look}`, ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900 });
  // No clipboard: the line on screen is all there is.
  await ctx.addInitScript((look) => { try { localStorage.setItem('tiffin.greeted', '1'); localStorage.setItem('tiffin.look', look); } catch { /* a sandboxed page has none */ } Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); }, look);
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const calls = []; p.on('request', (r) => { if (new URL(r.url()).pathname === '/api/connectors/pair') calls.push(r.method()); });
  const shot = (n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/paste-${tag}-${n}.png` }) : undefined);
  // Before the page is opened: its own first calls would each be given a device, and the sign-in begun on another.
  if (signed) for (const [path, data] of [['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]]) { const r = await ctx.request.post(BASE + path, { headers: { 'x-tiffin': '1' }, data }); if (!r.ok()) fail(`${tag}: not signed in, ${path} ${r.status()}`); }
  await p.goto(BASE + '/');
  const box = p.locator('.curtain-body'), pair = box.locator('.pair'), open = async () => { await p.locator('.header [aria-label="Connect your agents"]').click(); await p.locator('.curtain[data-state="open"]').waitFor(); await p.waitForTimeout(500); };
  /** Nothing runs out of the curtain sideways, and no two of its parts lie on each other. */
  const whole = async (when) => { const bad = await p.evaluate(() => {
    const c = document.querySelector('.curtain-body'), t = c.querySelector('.talk'), b = c.getBoundingClientRect(), out = [];
    if (document.documentElement.scrollWidth > innerWidth || t.scrollWidth > t.clientWidth) out.push('it scrolls sideways');
    const parts = ['.curtain-top', '.choices', '.pair', '.pair-line', '.mcp-row', '.mcp-url', '.grip'].map((s) => [s, c.querySelector(s)?.getBoundingClientRect()]).filter(([, r]) => r?.height);
    for (const [s, r] of parts) if (s !== '.mcp-row' && (r.left < b.left - 1 || r.right > b.right + 1)) out.push(`${s} runs out`);
    if (t.scrollHeight <= t.clientHeight + 1) for (let i = 1; i < parts.length; i++) if (parts[i][1].top < parts[i - 1][1].bottom - 1 && parts[i - 1][0] !== '.curtain-top') out.push(`${parts[i][0]} lies on ${parts[i - 1][0]}`);
    return out; }); if (bad.length) fail(`${tag}, ${when}: ${bad.join(', ')}`); };

  await open(); await whole('open'); await shot('open');
  // An agent that cannot use the line sends its person to this address: the curtain is open on what needs no line, and the address left clean. Folded and opened anew, it is the curtain as ever.
  { const q = await ctx.newPage(), line = q.locator('.curtain-body .pair'); q.setDefaultTimeout(8000); await q.goto(BASE + '/?agents'); await q.locator('.curtain[data-state="open"] .mcp').waitFor(); await q.waitForTimeout(500);
    if (new URL(q.url()).searchParams.has('agents')) fail(`${tag}: the address still asks for the curtain`);
    if (await line.count()) fail(`${tag}: sent here by an agent that cannot use a line, a line is offered`);
    if (process.env.SHOTS) await q.screenshot({ path: `${process.env.SHOTS}/paste-${tag}-agents.png` });
    if (signed) { await q.keyboard.press('Escape'); await q.locator('.curtain[data-state="closed"]').waitFor({ state: 'attached' }); await q.locator('.header [aria-label="Connect your agents"]').click(); await line.waitFor(); }
    await q.close(); }
  if (!signed) {
    if (await pair.count()) fail(`${tag}: signed out, a code is offered`);
    if (!(await box.locator('.mcp-url').count()) || !(await box.locator('.choices .btn').count())) fail(`${tag}: signed out, the way in is gone`);
    if (calls.length) fail(`${tag}: signed out, the pairing address was asked`);
    await ctx.close(); return;
  }
  if (await pair.locator('small').textContent() !== 'Add · Edit · Comment') fail(`${tag}: what it lets an agent do is not said`);
  if (calls.length) fail(`${tag}: a code was made or asked for with no tap`);
  // The line comes down on the cloth, over whatever the button stands on: all of it inside the screen, its code and its button on one another nowhere.
  const cl = p.locator('.cl-paste'), copy = cl.locator('.cl-copy'), app = () => p.evaluate(() => document.querySelector('.app').getBoundingClientRect().top), gone = async (how) => { await cl.waitFor({ state: 'detached' }).catch(() => fail(`${tag}: ${how} did not close the line`)); if (await app()) fail(`${tag}: the app stayed down after ${how}`); };
  const down = async (b) => { await b.click(); await cl.waitFor(); await p.waitForTimeout(800); };
  await down(pair); await shot('line');
  const text = `${await cl.locator('.cl-line').innerText()} ${await cl.locator('.cl-code').innerText()}`, code = codeIn(text);
  if (calls.filter((c) => c === 'POST').length !== 1 || !code || !text.includes('/mcp/skill')) fail(`${tag}: one tap gave ${calls} and "${text}"`);
  const laid = await p.evaluate(() => { const r = ['.cl-back', '.cl-paste h2', '.cl-line', '.cl-code', '.cl-copy'].map((q) => document.querySelector(q).getBoundingClientRect()); return { in: r.every((b) => b.left >= 0 && b.right <= innerWidth), apart: r.slice(2).every((b, i) => b.top >= r[i + 1].bottom), foot: r[4].bottom, hem: parseFloat(document.querySelector('.cloth').style.getPropertyValue('--hy')) }; });
  if (!laid.in || !laid.apart || (height > 640 && laid.foot > laid.hem) || !(await app())) fail(`${tag}: the line does not lie whole on the cloth: ${JSON.stringify(laid)}`);
  // Back, a press under it, Escape and a pull up: four ways out, and each time the same line comes back, for the one pasted already would end with a new one.
  await cl.locator('.cl-back').click(); await gone('Back');
  await down(pair); await p.mouse.click(width / 2, height - 12); await gone('a press under it');
  await down(pair); await p.keyboard.press('Escape'); await gone('Escape'); if (!(await p.locator('.curtain[data-state="open"]').count())) fail(`${tag}: Escape closed what is under it too`);
  await down(pair); { const y = laid.hem - 12; await p.mouse.move(width / 2 + 40, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(width / 2 + 40, y - i * 16, { steps: 2 }); await p.mouse.up(); } await gone('a pull up');
  await down(pair); if (calls.filter((c) => c === 'POST').length !== 1 || codeIn(await cl.innerText()) !== code) fail(`${tag}: opened again it is another line: ${calls}`);
  await hand(code, tag, 'Pickle');
  await copy.getByText('Connected').waitFor(); await shot('connected'); await gone('an agent coming in');

  // Profile > AI apps has the same one, and the agent's row comes by itself.
  const n = calls.length; await p.waitForTimeout(4500); if (calls.length !== n) fail(`${tag}: closed, it still asks`);
  if (width < 900) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
  await p.locator('.header [aria-label="You"]').click(); await p.locator('.pf-row', { hasText: 'AI apps' }).click();
  const apps = p.locator('.linkup'); await down(apps.locator('.pair')); await shot('profile');
  if (await cl.count() !== 1) fail(`${tag}: two lines are on the page, and one code is dead`);
  if (await apps.locator('.conns li', { hasText: 'Muse' }).count()) fail(`${tag}: an agent is listed before it came`);
  await hand(codeIn(await cl.innerText()), tag, 'Muse');
  await apps.locator('.conns li', { hasText: 'Muse' }).waitFor(); await gone('an agent coming in');
  await ctx.close();
}
try {
  await up();
  await Promise.all([at(SIZES[0], false), at(DESK, false), ...SIZES.map((s) => at(s, true))]);
  await Promise.all([at(SIZES[0], true, 'light'), at(DESK, true, 'light')]);
  console.log('paste ok: signed in alone, one code a tap, four ways out of the line, an agent seen to come in, nothing asked once closed');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
