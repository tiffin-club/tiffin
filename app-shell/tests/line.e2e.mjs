// The line of a work, in a real browser on the real worker (wrangler dev, local D1/R2, its own empty state): Details shows it at rest and
// opens it under the work as it plays; a card, the arrow keys and a sweep over the work each bring a version up; what is said there is said over
// that version, its place waits in the line, and what comes stands in it; an earlier one is brought back (web/src/LineStrip.tsx).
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
    const make = async (title, i, more = {}) => { const pic = await drawn(i); return /id: (pg_[a-z0-9]+)/.exec(await agent('publish_page', { subject: `${title} ${name}`, title, html: html(`${title} ${name}`), assets: [pic], cover: pic.name, category: 'science', audience: 'a test', tags: ['line'], private: true, ...more }))[1]; };
    const change = async (id, i, what, more = {}) => { const pic = await drawn(i); await agent('update_page', { id, html: html(what), assets: [pic], cover: pic.name, change_description: what, ...more }); };
    const a = await make('How far is the storm', 0);
    for (const [i, what] of ['The bolt thins to a point where it lands', 'With less motion asked for, the thunder still comes', 'Thunder comes from the side it struck'].entries()) { await change(a, i + 1, what); }
    const b = await make('The storm from the shore', 4, { made_from: `${a}@2` });
    await app.goto(`${BASE}/?p=${b}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 });
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    const shot = async (n) => { if (process.env.SHOTS) { await app.waitForTimeout(700); await app.screenshot({ path: `${process.env.SHOTS}/${name}-${n}.png` }); } };
    if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click(); await app.waitForTimeout(500);
    await app.locator('.rail [aria-label="More"]').first().click(); await app.getByRole('button', { name: 'Details' }).click();
    const row = app.getByRole('button', { name: /^The line of this work, 5 steps/ }); await row.waitFor({ timeout: 6000 });
    check((await row.boundingBox()).height >= 44, `${name}: Details shows the line at rest`); await shot('details');
    await row.click();
    const view = app.getByRole('region', { name: 'Versions' }), cards = view.getByRole('radio'), says = () => view.locator('.vers-says b').textContent(), on = () => view.locator('[aria-checked=true]').getAttribute('data-at');
    /** What plays on the stage now, by the words on its button. */
    const plays = async () => { for (const f of app.frames().filter((x) => /\/play\/pg_/.test(x.url()))) { const el = await f.frameElement().catch(() => null), seen = await el?.evaluate((x) => { const c = getComputedStyle(x), r = x.getBoundingClientRect(); return c.opacity !== '0' && c.visibility !== 'hidden' && r.width > 100 && r.left < innerWidth && r.right > 0 && r.left >= 0; }).catch(() => false); if (seen) return (await f.evaluate(() => document.querySelector('button')?.textContent).catch(() => null)); } return null; };
    const until = async (f, what) => { for (let i = 0; i < 80; i++) { if (await f()) return; await app.waitForTimeout(100); } check(false, `${name}: ${what} (${await plays()}, ${await on().catch(() => null)})`); };
    await view.waitFor(); await app.locator('.more-menu').waitFor({ state: 'detached' }); await app.waitForTimeout(500);
    check(await cards.count() === 5 && await on() === `${b}@1` && await says() === 'Spin-off' && await app.locator('.app[data-back]').count() === 1, `${name}: it opens under the work it was opened from, and Details are gone`);
    await shot('line');
    const lies = await app.evaluate(() => {
      const box = (q) => document.querySelector(q)?.getBoundingClientRect(), v = box('.vers'), over = (r) => r && v.left < r.right - 1 && r.left < v.right - 1 && v.top < r.bottom - 1 && r.top < v.bottom - 1, work = [...document.querySelectorAll('.pages iframe')].map((e) => e.getBoundingClientRect()).find((r) => r.width > 100 && r.left >= 0 && r.right <= innerWidth + 1);
      return { on: Object.entries({ work, rail: box('.rail'), foot: box('.focus-ask'), exit: box('.focus-exit') }).filter(([, r]) => over(r)).map(([k]) => k), small: [...document.querySelectorAll('.vers button')].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute('aria-label') ?? e.textContent, r.width, r.height]; }).filter(([, w, h]) => w < 43.9 || h < 43.9), page: document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth };
    });
    check(!lies.on.length && !lies.small.length && lies.page, `${name}: it lies on nothing, its taps are whole and the screen does not scroll ${JSON.stringify(lies)}`);
    // A card brings its version up where the work was; the keys go along the line.
    await view.locator(`[data-at="${a}@2"]`).click(); await until(async () => await plays() === 'The bolt thins to a point where it lands', 'a card did not bring its version up');
    check(await on() === `${a}@2` && await says() === 'The bolt thins to a point where it lands' && await app.locator('.app[data-back]').count() === 1, `${name}: a card plays its version in the work's place`); await shot('earlier');
    await view.locator(`[data-at="${a}@2"]`).focus(); await app.keyboard.press('ArrowRight'); await app.keyboard.press('ArrowRight');
    check(await on() === `${a}@4`, `${name}: right leads on along its page`); await until(async () => await plays() === 'Thunder comes from the side it struck', 'the keys did not bring it up');
    await app.keyboard.press('ArrowDown'); check(await on() === `${b}@1`, `${name}: down leads to the row below`); await until(async () => (await plays())?.startsWith('The storm from the shore'), 'the row below did not come up');
    // A sweep over the work goes along the line, as it turns the works where no line is open.
    const sweep = async (dx) => { const r = await app.locator('.back-to').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await app.mouse.move(x, y); await app.mouse.down(); await app.mouse.move(x + dx / 2, y, { steps: 4 }); await app.mouse.move(x + dx, y, { steps: 4 }); await app.mouse.up(); };
    await sweep(120); await until(async () => await on() === `${a}@2`, 'a sweep did not go back along the line'); await until(async () => await plays() === 'The bolt thins to a point where it lands', 'a sweep did not bring the version up'); check(true, `${name}: a sweep over the work goes along the line`);
    await view.getByRole('button', { name: 'Copy this version for an agent' }).click(); await view.getByRole('button', { name: 'Copied' }).waitFor({ timeout: 4000 });
    const copied = await app.evaluate(() => window.__copied); check(copied === `tiffin ${a}@2`, `${name}: its handle is copied, and no key: ${copied}`);
    // Said there, it is said over that version: the AI is told which, and the place of what it makes waits in the line.
    await app.locator('.focus-ask .ask-on').click(); await app.locator('.saying textarea').fill('Two bolts'); await app.keyboard.press('Enter'); await view.locator('.vers-next').waitFor({ timeout: 8000 });
    check(await on() === `${a}@2`, `${name}: what is said keeps the version they said it over on the stage`); await shot('waits');
    const ask = /(ask_[a-z0-9]+|as_[a-z0-9]+|[a-z]+_[a-z0-9]{8,}), on /.exec(await agent('take_ask', {}))[1], took = await agent('take_ask', { id: ask });
    check(took.includes(`${a}@2: start from that one`), `${name}: the AI is told to start from that version`);
    await change(a, 5, 'Two bolts, a breath apart', { ask }); await until(async () => await on() === `${a}@5` && await plays() === 'Two bolts, a breath apart', 'what came did not stand in the line and on the stage');
    check(await view.locator('.vers-next').count() === 0, `${name}: what came stands in its place, and plays`); await shot('came');
    // An earlier one is brought back by one press, as a version of its own.
    await view.locator(`[data-at="${a}@1"]`).click(); await until(async () => await on() === `${a}@1`, 'the first version'); await view.getByRole('button', { name: 'Bring back' }).click();
    await until(async () => await on() === `${a}@6`, 'the first version did not come back as the page'); check(await cards.count() === 7, `${name}: brought back, it is the page again and nothing is lost`); await shot('back');
    // The step back and Escape put the line away alone, with the work as it is; then the work has the screen again.
    await view.locator(`[data-at="${a}@3"]`).click(); await until(async () => await plays() === 'With less motion asked for, the thunder still comes', 'the third version');
    await app.keyboard.press('Escape'); await view.waitFor({ state: 'detached' }); await until(async () => (await plays())?.startsWith('How far is the storm'), 'the work did not come back as it is');
    check(await app.locator('.app[data-back]').count() === 1 && await app.locator('.place').count() === 1, `${name}: Escape puts the line away alone, and the work is as everyone has it`);
    await app.locator('.rail-pile').click(); await view.waitFor(); await app.goBack(); await view.waitFor({ state: 'detached' });
    check(await app.locator('.app[data-back]').count() === 1, `${name}: so does the step back`);
    await app.locator('.rail-pile').click(); await view.waitFor(); await app.locator('.rail-pile').click(); await view.waitFor({ state: 'detached' }); check(true, `${name}: and the cards on the rail that brought it`);
    check(errors.length === 0, `${name}: nothing threw ${errors.join('; ')}`);
    await ctx.close();
  }));
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
