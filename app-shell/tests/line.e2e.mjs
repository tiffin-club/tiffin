// The line of a work, in a real browser on the real worker (wrangler dev, local D1/R2, its own empty state): Details shows it at
// rest and opens it; a tap, a finger drawn along it and the arrow keys go from step to step; Spin off from here copies the
// sentence, and the work an agent then puts up comes into the place that waits for it (web/src/LineView.tsx).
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
    const change = async (id, i, what) => { const pic = await drawn(i); await agent('update_page', { id, html: html(what), assets: [pic], cover: pic.name, change_description: what }); };
    const a = await make('How far is the storm', 0);
    await change(a, 1, 'The bolt thins to a point where it lands'); await change(a, 2, 'With less motion asked for, the thunder still comes'); await change(a, 3, 'Thunder comes from the side it struck');
    const b = await make('The storm from the shore', 4, { made_from: `${a}@2` });
    await app.goto(`${BASE}/?p=${b}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 });
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    const shot = async (n) => { if (process.env.SHOTS) { await app.waitForTimeout(700); await app.screenshot({ path: `${process.env.SHOTS}/${name}-${n}.png` }); } };
    for (let i = 0; i < 12 && await app.evaluate(() => document.querySelector('.app')?.getAttribute('data-chrome') === 'off'); i++) { await app.mouse.move(150 + i * 7, 300); await app.mouse.move(160 + i * 7, 310); await app.waitForTimeout(300); }
    await app.locator('.rail [aria-label="More"]').first().click(); await app.getByRole('button', { name: 'Details' }).click();
    const row = app.getByRole('button', { name: /^The line of this work, 5 steps/ }); await row.waitFor({ timeout: 6000 });
    check((await row.boundingBox()).height >= 44, `${name}: Details shows the line at rest`); await shot('details');
    await row.click();
    const view = app.getByRole('dialog', { name: /^The line of/ }), title = () => view.locator('h1').textContent(), says = () => view.locator('.ln-what p').textContent(), on = () => view.locator('[aria-checked=true]').getAttribute('aria-label').then((l) => /version (\d+)/.exec(l)?.[1]), names = () => view.locator('.ln-map button b').allTextContents();
    await view.waitFor();
    check(await title() === 'The storm from the shore' && await says() === 'Made from How far is the storm, version 2', `${name}: it opens on the work it was opened from, and says what that was made from`);
    check(JSON.stringify(await names()) === JSON.stringify(['Original', '2', '3', '4', 'Spin-off']) && await view.locator('.ln-map button b').evaluateAll((es) => es.every((e) => e.scrollWidth <= e.clientWidth)), `${name}: where its words have not the room, a step says which it is, and none is cut ${JSON.stringify(await names())}`);
    await shot('line');
    const sizes = await view.evaluate((v) => ({ scroll: [v, ...v.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).length, low: v.getBoundingClientRect().bottom <= innerHeight + 1, small: [...v.querySelectorAll('button, a')].filter((e) => { if (getComputedStyle(e).visibility === 'hidden') return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e, '::after'), more = s.content === 'none' ? [0, 0] : [-parseFloat(s.left) - parseFloat(s.right), -parseFloat(s.top) - parseFloat(s.bottom)]; return r.width + more[0] < 44 || r.height + more[1] < 44; }).map((e) => e.className + e.textContent) }));
    check(sizes.scroll === 0 && sizes.low && sizes.small.length === 0, `${name}: one screen, no scroll, whole taps ${JSON.stringify(sizes.small)}`);
    // Back along the line: the version it left, then on from there to the newest.
    await app.keyboard.press('ArrowLeft'); check(await on() === '2' && await says() === 'The bolt thins to a point where it lands', `${name}: left leads to the version it was made from`);
    await app.keyboard.press('ArrowRight'); await app.keyboard.press('ArrowRight'); check(await on() === '4', `${name}: right leads on along its page`);
    await app.keyboard.press('ArrowDown'); check(await title() === 'The storm from the shore', `${name}: down leads to the row below`);
    const mid = async (n) => { const r = await view.locator('.ln-map button').nth(n).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    await app.mouse.move(...await mid(0)); await app.mouse.down(); for (const n of [1, 2]) await app.mouse.move(...await mid(n), { steps: 6 });
    check(await on() === '3', `${name}: a finger drawn along the line goes from step to step`); await app.mouse.up();
    await view.locator('.ln-map button').nth(1).click();
    await view.getByRole('button', { name: 'Spin off from here' }).click();
    await view.getByRole('button', { name: 'Copied for your agent' }).waitFor({ timeout: 4000 });
    const copied = await app.evaluate(() => window.__copied);
    check(copied === `Make me a spin-off of tiffin ${a}@2, as a new private page` && await view.locator('.ln-next').count() === 1, `${name}: the sentence is copied, and a place waits: ${copied} (of ${a}, ${await view.locator(".ln-next").count()})`);
    await shot('waits');
    // The agent it was handed to puts the new work up; nobody touches the screen.
    const c = await make('The storm at sea', 5, { made_from: /pg_[a-z0-9]+@\d+/.exec(copied)[0] });
    await app.waitForFunction(() => document.querySelector('.ln h1')?.textContent === 'The storm at sea', null, { timeout: 9000 });
    check(await view.locator('.ln-next').count() === 0 && await view.locator('.ln-map button').count() === 6 && (await view.locator('.ln-play').getAttribute('href')) === `/?p=${c}`, `${name}: the new work comes into the place, and plays from there`);
    await shot('came');
    await app.keyboard.press('Escape'); await view.waitFor({ state: 'detached' });
    check(await app.locator('.more-menu').count() === 1, `${name}: Escape closes the line alone`);
    await row.or(app.getByRole('button', { name: /^The line of this work/ })).first().click(); await view.waitFor(); await app.goBack(); await view.waitFor({ state: 'detached' });
    check(await app.locator('.more-menu').count() === 1 && errors.length === 0, `${name}: so does the system back ${errors.join('; ')}`);
    // What plays now is changed as over any work: it comes on the stage, with the line to say it on.
    await app.getByRole('button', { name: /^The line of this work/ }).first().click(); await view.waitFor();
    await view.locator('.ln-map button').nth(3).click(); check(await view.getByRole('button', { name: /^Copy/ }).count() === 0, `${name}: no id to copy`);
    await view.getByRole('button', { name: 'Change it' }).click(); await view.waitFor({ state: 'detached' });
    await app.locator('.saying input').waitFor({ timeout: 8000 }); await shot('change');
    check(/^Change it/.test(await app.locator('.saying input').getAttribute('placeholder')) && /How far is the storm/.test(await app.locator('.saying').getAttribute('aria-label')), `${name}: Change it brings that work up with the line to say it on`);
    check(errors.length === 0, `${name}: nothing threw ${errors.join('; ')}`);
    await ctx.close();
  }));
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
