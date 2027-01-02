// Paste to any agent in the curtain, Connect your agents, in a real browser over the real worker (web/src/PasteAgent.tsx): only a person
// signed in has it, only a tap makes a code, the line hangs on the cloth and leaves four ways, and an agent that hands the code in is seen to be in.
//   node tests/paste-agent.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { agents } from './two.mjs';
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
  const box = p.locator('.curtain-body'), pair = box.locator('.pair'), open = async () => { await agents(p); await p.locator('.curtain[data-state="open"]').waitFor(); await p.waitForTimeout(500); };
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
    if (signed) { await q.keyboard.press('Escape'); await q.locator('.curtain[data-state="closed"]').waitFor({ state: 'attached' }); await agents(q); await line.waitFor(); }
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
  const text = await cl.locator('.cl-line').textContent(), code = codeIn(text);
  if (calls.filter((c) => c === 'POST').length !== 1 || !code || !text.includes('/mcp/skill')) fail(`${tag}: one tap gave ${calls} and "${text}"`);
  const laid = await p.evaluate(() => { const r = ['.cl-back', '.cl-paste h2', '.cl-six', '.cl-slip'].map((q) => document.querySelector(q).getBoundingClientRect()); return { in: r.every((b) => b.left >= 0 && b.right <= innerWidth) && [...document.querySelectorAll('.cl-ai[data-large]')].every((e) => e.querySelector('b').getBoundingClientRect().right <= e.getBoundingClientRect().right - 4), apart: r.slice(2).every((b, i) => b.top >= r[i + 1].bottom - 1), short: document.querySelector('.cl-fold').offsetHeight < 60, foot: r[3].bottom, hem: parseFloat(document.querySelector('.cloth').style.getPropertyValue('--hy')) }; });
  if (!laid.in || !laid.apart || laid.short || (height > 640 && laid.foot > laid.hem) || !(await app())) fail(`${tag}: the line does not lie whole on the cloth: ${JSON.stringify(laid)}`);
  // Back, a press under it, Escape and a pull up: four ways out, and each time the same line comes back, for the one pasted already would end with a new one.
  await cl.locator('.cl-back').click(); await gone('Back');
  await down(pair); await p.mouse.click(width / 2, height - 12); await gone('a press under it');
  await down(pair); await p.keyboard.press('Escape'); await gone('Escape'); if (!(await p.locator('.curtain[data-state="open"]').count())) fail(`${tag}: Escape closed what is under it too`);
  await down(pair); { const y = laid.hem - 12; await p.mouse.move(width / 2 + 40, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(width / 2 + 40, y - i * 16, { steps: 2 }); await p.mouse.up(); } await gone('a pull up');
  await down(pair); if (calls.filter((c) => c === 'POST').length !== 1 || codeIn(await cl.innerText()) !== code) fail(`${tag}: opened again it is another line: ${calls}`);
  await hand(code, tag, 'Pickle');
  await cl.getByText('Pickle is here').first().waitFor(); await shot('connected'); await gone('an agent coming in');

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
/** One press on a face: the line is copied, narrows into the face and is gone, the place to paste it stands there, the AI opens 820 ms after the press, and coming back with nobody in a file can be added. */
async function slips([name, width, height], reducedMotion = 'no-preference') {
  const tag = `${name}-slip-${reducedMotion}`, ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 900, reducedMotion, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); localStorage.setItem('tiffin.look', 'light'); } catch { /* none */ } });
  await ctx.route(/chatgpt\.com/, (r) => r.fulfill({ contentType: 'text/html', body: 'Codex' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); const shot = (n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${tag}-${n}.png` }) : undefined);
  for (const [path, data] of [['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]]) await ctx.request.post(BASE + path, { headers: { 'x-tiffin': '1' }, data });
  await p.goto(BASE + '/'); await agents(p); await p.locator('.curtain[data-state="open"]').waitFor(); await p.waitForTimeout(500);
  await p.locator('.curtain-body .pair').click(); const cl = p.locator('.cl-paste'); await cl.waitFor(); await p.waitForTimeout(3200); await shot('1');
  const came = ctx.waitForEvent('page'); came.catch(() => undefined);
  const way = await p.evaluate(() => new Promise((done) => {
    const s = document.querySelector('.cl-slip'), a = s.getBoundingClientRect(), l = []; let t0 = performance.now(); const was = window.open; window.open = (...x) => { l.opened = performance.now() - t0; return was.apply(window, x); };
    t0 = performance.now(); document.querySelector('[data-goes=codex]').click();
    const f = () => { const now = performance.now() - t0, r = s.getBoundingClientRect(); l.push([now, r.width / a.width, r.height / a.height, s.isConnected ? Number(getComputedStyle(s).opacity) : 0, document.querySelector('.cl-paste h2').textContent, document.querySelector('.cloth').style.getPropertyValue('--hy')]); if (now < 1700) requestAnimationFrame(f); else done({ l, opened: l.opened }); }; f(); }));
  const to = await came; if (new URL(to.url()).href !== 'https://chatgpt.com/codex') fail(`${tag}: it opened ${to.url()}`);
  const pasted = await p.evaluate(() => navigator.clipboard.readText()).catch(() => ''); if (!codeIn(pasted) || pasted !== await cl.locator('.cl-typed span').textContent()) fail(`${tag}: what is copied is "${pasted}"`);
  // The cloth takes the hue of the AI it is pasted in: blue for this one, where it had none.
  const blue = await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const c = [...document.querySelectorAll('.cloth canvas')].find((x) => x.width > 9), x = document.createElement('canvas'); x.width = x.height = 1; const g = x.getContext('2d'); if (!c) return done(null); g.drawImage(c, c.width * .3, c.height * .2, 4, 4, 0, 0, 1, 1); done([...g.getImageData(0, 0, 1, 1).data]); })));
  if (blue && blue[3] && !(blue[2] > blue[0] + 6)) fail(`${tag}: on its way to Codex the cloth is ${blue}`);
  // Within the second Safari gives a press. Drawn with no graphics card the cloth of a desk takes frames long enough to keep a timer waiting.
  if (way.opened < 815 || way.opened > (width < 900 ? 900 : 1100)) fail(`${tag}: the AI opened at ${way.opened} ms`);
  const stood = way.l.find((x) => x[4] === 'Paste it in Codex')?.[0]; if (!(stood < (reducedMotion === 'reduce' ? 60 : 480))) fail(`${tag}: the place stood there at ${stood} ms`);
  if (reducedMotion !== 'reduce') {
    const near = (ms) => way.l.reduce((a, b) => (Math.abs(b[0] - ms) < Math.abs(a[0] - ms) ? b : a)), mid = near(110), end = near(380);
    if (!(mid[1] < .85 && mid[1] > .6 && mid[2] > mid[1] && mid[3] === 1) || !(end[1] < .3 && end[3] === 0)) fail(`${tag}: on its way the line was ${mid} and then ${end}`);
  }
  await p.bringToFront(); await p.waitForTimeout(700); await shot('2');
  const is = await p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), b = [r('.cl-paste h2'), r('.cl-field > em'), r('.cl-field'), r('.cl-acts')]; return { h: document.querySelector('.cl-paste h2').textContent, apart: b.slice(1).every((x, i) => i === 1 || x.top >= b[i].bottom), in: b.every((x) => x.left >= 0 && x.right <= innerWidth), foot: b[3].bottom, hem: parseFloat(document.querySelector('.cloth').style.getPropertyValue('--hy')), field: r('.cl-field').height, typed: document.querySelector('.cl-typed').textContent }; });
  if (is.h !== 'Paste it in Codex' || !is.apart || !is.in || is.foot > is.hem || !is.typed.includes(pasted.slice(0, 40)) || is.field < 112) fail(`${tag}: come back it says ${JSON.stringify(is)}`);
  // Come back with nobody in: a file the AI made is put up from here.
  if (await cl.locator('.cl-add').count()) fail(`${tag}: the file is asked for before they came back`);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await cl.locator('.cl-add').waitFor(); await shot('late');
  const sent = p.waitForRequest((r) => r.url().includes('/api/upload')); await cl.locator('input[type=file]').setInputFiles({ name: 'work.html', mimeType: 'text/html', buffer: Buffer.from('<!doctype html><title>Work</title><h1>Work</h1>') }); await sent; await cl.waitFor({ state: 'detached' });
  await p.locator('.curtain-body .pair').click(); await cl.waitFor(); await p.waitForTimeout(900); if (await cl.locator('h2').textContent() !== 'Paste to any agent') fail(`${tag}: opened anew it is not the choice`);
  // All of the line, unfolded over its code, and folded again.
  await cl.locator('.cl-code').click(); await p.waitForTimeout(700); await shot('3');
  const all = await p.evaluate(() => { const f = document.querySelector('.cl-fold').getBoundingClientRect(), b = document.querySelector('.cl-body').getBoundingClientRect(), c = document.querySelector('.cl-copy').getBoundingClientRect(); return { h: f.height, top: b.top, foot: c.bottom, y: parseFloat(document.querySelector('.cloth').style.getPropertyValue('--hy')) }; });
  if (all.h < 60 || all.foot > all.y) fail(`${tag}: unfolded, the line lies ${JSON.stringify(all)}`);
  await cl.locator('.cl-code').click(); await p.waitForTimeout(700); if (await p.evaluate(() => document.querySelector('.cl-fold').offsetHeight)) fail(`${tag}: it does not fold again`);
  await ctx.close();
}
try {
  await up();
  // One after another: they share one clipboard.
  await slips(SIZES[0]); await slips(DESK); await slips(SIZES[0], 'reduce');
  await Promise.all([at(SIZES[0], false), at(DESK, false), ...SIZES.map((s) => at(s, true))]);
  await Promise.all([at(SIZES[0], true, 'light'), at(DESK, true, 'light')]);
  console.log('paste ok: signed in alone, one code a tap, four ways out of the line, an agent seen to come in, nothing asked once closed');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
