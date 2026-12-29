// The line of a work, in a real browser on the real worker (wrangler dev, local D1/R2, its own empty state): Details shows it at rest and
// opens it whole (web/src/Tree.tsx): the family, the line, the work it was made from, and an earlier version, which one press brings back.
//   vite build && node tests/line.e2e.mjs        (SHOTS=<dir> to keep screenshots; PICTURES=<dir> of pictures to stand for the steps)
import { execSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8829, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-line-');
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', 'PAGES_PER_DAY:off', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) throw new Error(m); };
const browser = await chromium.launch();
/** A picture for each step: the ones given, or a colour with its number. */
const given = process.env.PICTURES ? readdirSync(process.env.PICTURES).sort().map((f) => ({ name: 'front.' + f.split('.').pop(), base64: readFileSync(`${process.env.PICTURES}/${f}`).toString('base64') })) : null;
const drawn = async (i) => { if (given) return given[i % given.length]; const p = await browser.newPage({ viewport: { width: 390, height: 844 } }); await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:hsl(${i * 47} 45% 32%);color:#fff;font:600 180px system-ui">${i}</body>`); const b = await p.screenshot(); await p.close(); return { name: 'front.png', base64: b.toString('base64') }; };
const html = (word) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${word}</title></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:#1F4B5A;color:#fff;font:600 40px system-ui"><button style="font:inherit;padding:24px" onclick="this.textContent+='.'">${word}</button></body></html>`;
try {
  await up();
  const SIZES = [['phone-dark', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }], ['phone-small', { viewport: { width: 375, height: 667 }, hasTouch: true, colorScheme: 'light' }], ['duo', { viewport: { width: 669, height: 951 }, hasTouch: true, colorScheme: 'light' }], ['desk', { viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }]];
  // Four people, one to a size, each with an agent of theirs on the connector; then the four at once.
  const people = [];
  for (const [name, o] of SIZES) {
    const ctx = await browser.newContext({ ...o, permissions: ['clipboard-read', 'clipboard-write'] }), app = await ctx.newPage(), token = name.padEnd(32, 'x');
    // The windows run at once and the machine has one clipboard: what this one copied is read from its own call.
    await app.addInitScript(() => { const c = navigator.clipboard, w = c.write.bind(c); c.write = (items) => { window.__copied = items[0].getType('text/plain').then((b) => b.text()); return w(items); }; });
    const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
    await app.goto(BASE + '/'); await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    people.push({ name, o, ctx, app, token, email: (await j('/api/me')).person.email });
  }
  execSync(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0);${people.map((p) => ` INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${createHash('sha256').update(p.token).digest('hex')}', 'access', id, 'c_1', ${Date.now() + 3_600_000} FROM people WHERE email = '${p.email}';`).join('')}"`, { cwd: CWD, stdio: 'ignore' });
  await Promise.all(people.map(async ({ name, o, ctx, app, token }) => {
    const errors = []; app.on('pageerror', (e) => errors.push(e.message));
    const agent = async (tool, args) => { const r = await (await fetch(BASE + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: { model: 'claude', thinking: 'high', ...args } } }) })).json(); const said = r.result?.content?.[0]?.text ?? JSON.stringify(r); if (r.error || r.result?.isError) throw new Error(said); return said; };
    const j = (path, body) => app.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).json(), [path, body]);
    const make = async (title, i) => { const pic = await drawn(i), r = await j('/api/pages', { subject: `${title} ${name}`, title, color: '#1b2430', html: html(`${title} ${name}`), assets: [pic], cover: pic.name }); return r.id ?? r.page.id; };
    const change = async (id, i, what, more = {}) => { const pic = await drawn(i); await agent('update_page', { id, html: html(what), assets: [pic], cover: pic.name, change_description: what, ...more }); };
    const a = await make('How far is the storm', 0);
    for (const [i, what] of ['The bolt thins to a point where it lands', 'With less motion asked for, the thunder still comes', 'Thunder comes from the side it struck'].entries()) { await change(a, i + 1, what); }
    const b = await make('The storm from the shore', 4); execSync(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "UPDATE pages SET remixed_from = '${a}', remixed_version = 2 WHERE id = '${b}'"`, { cwd: CWD, stdio: 'ignore' });
    await app.goto(`${BASE}/?p=${b}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 });
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    const shot = async (n) => { if (process.env.SHOTS) { await app.waitForTimeout(700); await app.screenshot({ path: `${process.env.SHOTS}/${name}-${n}.png` }); } };
    // Its place by the work leads to the whole of it: the family, closer to its line, and all of it at once.
    if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click(); await app.waitForTimeout(500);
    await app.locator('.rail [aria-label="More"]').first().click(); await app.getByRole('button', { name: 'Details' }).click(); await app.getByRole('button', { name: /^The line of this work, 5 steps/ }).click();
    const tree = app.locator('.tree').last(), at = () => tree.getAttribute('data-at'), until = async (f, what) => { for (let i = 0; i < 80; i++) { if (await f()) return; await app.waitForTimeout(100); } await shot('fail'); check(false, `${name}: ${what}`); };
    /** What plays on the stage now, by the words on its button. */
    const plays = async (word) => { for (const f of app.frames().filter((x) => /\/play\/pg_/.test(x.url()))) if (await f.evaluate((w) => document.body?.innerText.includes(w), word).catch(() => false) && await (await f.frameElement()).isVisible()) return true; return false; };
    await tree.waitFor(); await until(async () => await at() === 'kin', 'it did not open on the family'); await shot('kin');
    await tree.locator('.root').click(); await until(async () => await at() === 'line', 'the pile did not open into the line'); await app.waitForTimeout(700);
    check(await tree.locator('.track .lay[data-kid]').count() === 1, `${name}: what it was made from stands before it`); await shot('line');
    // To the work it came from, and one of its versions: each stands on its own screen, and Back leads here again.
    await tree.locator('.track .lay[data-kid]').click(); await until(async () => app.locator('.app[data-view]').count().then(Boolean), 'the work it came from did not open'); await until(() => plays('Thunder comes from the side it struck'), 'nor play');
    await app.keyboard.press('Escape'); await until(async () => !(await app.locator('.tree[data-hidden]').count()), 'Escape did not lead back to the line');
    await app.keyboard.press('Escape'); await app.keyboard.press('Escape'); await until(async () => !(await app.locator('.tree').count()), 'Escape did not lead out');
    // Its own versions: an earlier one stands on the work's screen, and one press makes it the work again.
    await app.goto(`${BASE}/?p=${a}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 }); await app.waitForTimeout(600);
    if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click(); await app.waitForTimeout(500); await app.locator('.rail-pile').click(); await until(async () => await at() === 'kin', 'the cards on the rail did not open it'); await app.waitForTimeout(500);
    await tree.locator('.root').click(); await app.waitForTimeout(700); check(await tree.locator('.ver').count() === 4 && await tree.locator('.kid').count() === 1, `${name}: every version, and what was made from one under it`);
    await tree.locator('.ver[data-v="1"] .vp').click(); await until(() => plays('The bolt thins to a point where it lands'), 'the earlier version did not play'); await shot('earlier');
    await app.getByRole('button', { name: 'Go back to this one' }).click(); await until(() => plays('The bolt thins to a point where it lands'), 'it did not come back'); await app.waitForTimeout(800);
    check((await agent('list_page_versions', { id: a })).includes('5'), `${name}: brought back as a version of its own, and nothing is lost`);
    check(errors.length === 0, `${name}: nothing threw ${errors.join('; ')}`);
    await ctx.close();
  }));
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
