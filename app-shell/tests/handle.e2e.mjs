// One version of a page, pointed at in one line: its maker copies the line from the page's Details, and an app of theirs reads
// that version by it, in a real browser on the real worker (wrangler dev, local D1/R2, its own empty state).
//   vite build && node tests/handle.e2e.mjs        (SHOTS=<dir> to keep screenshots; ONLY_SHOTS=1 for an app without the button)
import crypto from 'node:crypto';
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { demo } from '../scripts/build-craft.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8831, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-handle-');
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('the worker did not start'); };
let failed = 0;
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) failed++; };
const browser = await chromium.launch();

/** A person signed in, an app of theirs connected, and what each asks. */
async function person() {
  const jar = new Map();
  const go = async (path, method = 'GET', body, type = 'application/json') => {
    const r = await fetch(BASE + path, { method, redirect: 'manual', headers: { 'x-tiffin': '1', origin: BASE, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), 'content-type': type }, ...(body === undefined ? {} : { body: type.endsWith('json') ? JSON.stringify(body) : body }) });
    for (const c of r.headers.getSetCookie()) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); jar.set(k, v); }
    return r;
  };
  await go('/auth/test', 'POST', {}); await go('/api/age', 'POST', { year: 1990 }); await go('/api/join', 'POST', {});
  const back = 'http://127.0.0.1:9/callback', form = 'application/x-www-form-urlencoded', verifier = crypto.randomBytes(32).toString('base64url');
  const { client_id } = await (await go('/oauth/register', 'POST', { client_name: 'Claude', redirect_uris: [back] })).json();
  const consent = await (await go('/oauth/authorize?' + new URLSearchParams({ response_type: 'code', client_id, redirect_uri: back, code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', state: 's' }))).text();
  const yes = new URLSearchParams({ csrf: /name="csrf" value="([^"]+)"/.exec(consent)[1], decision: 'allow' });
  for (const s of consent.matchAll(/name="scope" value="([^"]+)"/g)) yes.append('scope', s[1]);
  const code = new URL((await go('/oauth/authorize', 'POST', yes, form)).headers.get('location')).searchParams.get('code');
  const { access_token } = await (await go('/oauth/token', 'POST', new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id, redirect_uri: back }), form)).json();
  const tool = async (name, args) => (await (await fetch(BASE + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + access_token, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })).json()).result;
  return { go, tool, cookies: () => [...jar].map(([name, value]) => ({ name, value, url: BASE })) };
}

try {
  await up();
  const me = await person(), now = demo('storm-count'), first = now.replace('devicePixelRatio || 1, 2)', 'devicePixelRatio || 1, 1.5)'), second = now.replace('s.heard = now;', 's.heard = 1;');
  if (first === now || second === now) throw new Error('the demo no longer holds what the earlier versions differ by');
  const seen = await browser.newPage({ viewport: { width: 390, height: 844 } }); await seen.setContent(now); await seen.waitForTimeout(1500); await seen.mouse.click(200, 300); await seen.waitForTimeout(150);
  const front = [{ name: 'front.jpg', base64: (await seen.screenshot({ type: 'jpeg', quality: 70 })).toString('base64') }]; await seen.close();
  const said = await (await me.go('/api/pages', 'POST', { subject: 'Weather by hand', title: 'How far is the storm', html: first, color: '#1b2430', assets: front, cover: 'front.jpg' })).json(), id = said.id ?? said.page.id;
  await me.tool('update_page', { id, html: second, change_description: 'Rain drawn at the phone\'s own sharpness' });
  await me.tool('update_page', { id, html: now, change_description: 'The thunder keeps the second it was heard' });

  for (const [name, o] of [['390x844', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }], ['390x844-light', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'light' }], ['1440x900', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark', deviceScaleFactor: 1, reducedMotion: 'reduce' }]].filter(([n]) => !process.env.ONLY || n === process.env.ONLY)) {
    const ctx = await browser.newContext({ deviceScaleFactor: 2, ...o, permissions: ['clipboard-read', 'clipboard-write'] }), app = await ctx.newPage(), errors = [];
    app.on('pageerror', (e) => errors.push(e.message));
    await ctx.addCookies(me.cookies());
    await app.goto(`${BASE}/?p=${id}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 15000 });
    if (o.colorScheme === 'light') await app.evaluate(() => { document.documentElement.dataset.look = 'light'; });
    // The rail steps back while a work plays: it is called, then tapped.
    await app.waitForTimeout(500);
    const more = app.locator('.rail [aria-label="More"]').first(), details = app.locator('.more-menu .row', { hasText: 'Details' });
    for (let i = 0; i < 6 && !(await details.count()); i++) {
      if (await app.evaluate(() => document.querySelector('.app').getAttribute('data-chrome') === 'off')) await app.locator('.focus-more').click({ timeout: 3000 }).catch(() => undefined);
      await more.click({ timeout: 3000 }).catch(() => undefined); await app.waitForTimeout(400);
    }
    if (process.env.SHOTS && !(await details.count())) await app.screenshot({ path: `${process.env.SHOTS}/no-menu-${name}.png` });
    await details.click({ timeout: 5000 }); await app.getByRole('button', { name: /^The line of this work, 3 steps/ }).click({ timeout: 8000 }); const near = app.locator('.tree[data-at="kin"] .root'); await app.locator('.tree').waitFor(); await app.waitForTimeout(500); if (await near.count()) await near.click(); await app.locator('.tree .ver[data-v="1"] .vp').click({ timeout: 8000 }); await app.waitForTimeout(900);
    if (o.viewport.width > 700) { await app.locator('.beside-play').click(); await app.waitForTimeout(900); await app.locator('.focus-more').click(); await app.waitForTimeout(400); await more.click(); } else await app.locator('.view-more').click(); await app.waitForTimeout(400);
    if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/details-${name}.png` });
    if (!process.env.ONLY_SHOTS) {
      const copy = app.getByRole('button', { name: 'Copy this version for an agent' }), box = await copy.boundingBox();
      check(box.width >= 44 && box.height >= 44, `${name}: a whole tap copies the version on the stage`);
      await copy.click(); await app.waitForTimeout(400);
      check(await app.evaluate(() => navigator.clipboard.readText()) === `tiffin ${id}@2`, `${name}: one line, with no key in it`);
      check(await app.locator('.more-menu').getByRole('button', { name: 'Copied' }).count() === 1, `${name}: its mark says it is copied`);
      check(await app.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.more-menu')].every((e) => e.scrollWidth <= e.clientWidth)), `${name}: nothing runs past a side`);
      if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/details-${name}-copied.png` });
    }
    check(errors.length === 0, `${name}: nothing thrown ${errors.join('; ')}`);
    await ctx.close();
  }

  if (!process.env.ONLY_SHOTS) {
    const at = await me.tool('get_page_version', { id: `${id}@2` }), v = at.structuredContent;
    check(v.page_id === id && v.version === 2 && v.parent_page_id === null && v.gates === null && v.changed === 'Rain drawn at the phone\'s own sharpness', 'an app given the line reads that version: page, number, parent, last change');
    check(at.content.some((c) => c.type === 'image' && c.mimeType === 'image/jpeg'), 'and sees its picture');
    const src = await me.tool('get_page_source', { id: `${id}@2` });
    check(src.content[1].text.includes('s.heard = 1;') && !src.content[1].text.includes('s.heard = now;'), 'and reads the html of that version, not of the page as it is now');
  }
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
console.log(failed ? `HANDLE: FAIL (${failed})` : 'HANDLE: PASS');
process.exit(failed ? 1 : 0);
