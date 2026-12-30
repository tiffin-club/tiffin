// Two people at one work, each with an app of theirs to connect, in a real browser on the real worker (wrangler dev, local D1/R2, its
// own empty state): Ana on a phone, Ben at a desk (SWAP=1: the other way round). What their AIs call is really called, at /mcp, by the test that uses this
// (talk.e2e.mjs, show.e2e.mjs). SHOTS=<dir> keeps screenshots.
import { execSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

export const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) throw new Error(m); };
export const until = async (f, m, ms = 15_000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('waited for: ' + m); await new Promise((r) => setTimeout(r, 150)); } };
/** New, in the drawer: the curtain comes down with the AIs to give it to. */
export const agents = async (app) => { await app.locator('.menu').click(); await app.locator('.drawer[data-on]').waitFor(); await app.waitForTimeout(450); await app.locator('.drawer-new').click(); };
export const work = (name, ground, ink) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title><style>@keyframes d{to{transform:translateX(24px)}}</style></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:${ground};color:${ink};font:600 32px Georgia,serif"><div style="text-align:center"><svg width="180" height="120" viewBox="0 0 180 120" fill="currentColor" style="animation:d 3s ease-in-out infinite alternate"><path d="M20 70h140l-24 30H44z"/><path d="M88 10v54H40z" opacity=".8"/></svg><h1 style="font-size:32px;margin:24px 0 0">${name}</h1><button style="font:inherit;font-size:18px;margin-top:24px;padding:12px 20px;background:none;color:inherit;border:1px solid;border-radius:12px" onclick="this.textContent='Rowed'">Row</button></div></body></html>`;

/** The place, on a port of its own, and the two in it. `done` puts it all away. */
export async function two(port, { open = false, vars = [] } = {}) {
  // E2E_HOST: a sandbox without /etc/hosts resolves no name; 127.0.0.1 reaches the local wrangler just the same.
  const BASE = `http://${process.env.E2E_HOST || 'localhost'}:${port}`, /* The host where an AI makes with nobody signed in: the same worker by its other name. */ OPEN = `${process.env.E2E_HOST === '127.0.0.1' ? 'localhost' : '127.0.0.1'}:${port}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-ask-');
  execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
  // With a route in its settings wrangler gives every request that one name; without, each keeps the host it was asked at.
  const own = open ? `${CWD}wrangler.e2e-${port}.toml` : null; if (own) writeFileSync(own, readFileSync(CWD + 'wrangler.toml', 'utf8').replace(/^\[\[routes\]\]\n(?:\w+ = .*\n)+/gm, ''));
  const dev = spawn('npx', ['wrangler', 'dev', ...(own ? ['--config', own] : []), '--port', String(port), '--inspector-port', String(port + 1000), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', 'VISITS:on', '--var', 'PAGES_PER_DAY:off', ...vars.flatMap((v) => ['--var', v]), '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`, ...(own ? ['--var', `OPEN_HOST:${OPEN}`] : [])], { cwd: CWD, stdio: ['ignore', 'ignore', 'ignore'], detached: true });
  const sql = (q) => execSync(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "${q}"`, { cwd: CWD, stdio: 'ignore' });
  const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
  // PW_CHROME names a Chromium binary where the cached one does not match the installed Playwright (a sandbox, a CI image).
  const browser = await chromium.launch({ args: [...(process.env.ONE_THREAD ? ['--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process,IsolateSandboxedIframes'] : []), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) }), done = async () => { if (own) rmSync(own, { force: true }); await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } };
  try {
  await up();
  const person = async (name, o) => {
    const ctx = await browser.newContext({ colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...o }), app = await ctx.newPage(), errors = [], token = name.padEnd(32, 'x');
    app.on('pageerror', (e) => errors.push(e.message));
    // Not a first look: the sign-in that greets a new device (web/src/opening/when.ts) would draw under all of this.
    await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
    const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
    // Signed in where no app is open: its own first calls, answered in between, would each bring a device, and the sign-in begun on one be asked after on another.
    await app.goto(BASE + '/manifest.webmanifest'); await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const email = (await j('/api/me')).person.email; await app.goto(BASE + '/');
    /** Their AI, connected: a call of one of the connector's tools, and its answer in words. */
    const ai = async (tool, args = {}) => { const r = await (await fetch(BASE + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }) })).json(); return r.result?.content?.map((c) => c.text ?? '').join('\n') ?? JSON.stringify(r); };
    const stage = async () => {
      let on = null;
      for (const f of app.frames().filter((x) => /\/play\/pg_/.test(x.url()))) {
        const at = await (await f.frameElement().catch(() => null))?.evaluate((x) => { const c = getComputedStyle(x), r = x.getBoundingClientRect(); return c.opacity !== '0' && c.visibility !== 'hidden' && r.width > 200 && r.left > -10 && r.left < innerWidth / 2 ? r.width * r.height + (Number(c.zIndex) || 0) : 0; }).catch(() => 0) ?? 0;
        const says = at > (on?.at ?? 0) ? await f.evaluate(() => document.querySelector('h1')?.textContent).catch(() => null) : null;
        if (says) on = { at, id: /pg_[a-z0-9]+/.exec(f.url())[0], name: says };
      }
      return on;
    };
    const shot = async (n) => { if (process.env.SHOTS) { await app.waitForTimeout(700); await app.screenshot({ path: `${process.env.SHOTS}/${name}-${n}.png` }); } };
    const play = async (id) => { await app.goto(`${BASE}/?p=${id}`); await until(async () => (await stage())?.id === id, `${id} on ${name}'s stage`); await until(() => app.evaluate(() => { const o = document.getElementById('opening'); return !o || getComputedStyle(o).display === 'none' || getComputedStyle(o).visibility === 'hidden'; }), 'the link\'s front lifted off it'); };
    /** The one line at the foot of the work, where it is there. */
    const foot = (f, arg) => app.evaluate(([src, x]) => { const on = document.querySelector('.focus-ask .ask-bar'), c = on && getComputedStyle(on.parentElement); return on && c.display !== 'none' && c.visibility !== 'hidden' ? new Function('on', 'x', `return (${src})(on, x)`)(on, x) : null; }, [f.toString(), arg]);
    /** What it says of asks, and of whom by the mark on it; and, with nothing said, whom the next words go to and what it shows. */
    const says = () => foot((on) => (on.dataset.is === 'idle' ? null : on.querySelector('span[role=status]')?.textContent ?? null));
    const way = () => foot((on) => { const b = on.dataset.is === 'idle' && on.querySelector('.ask-on'); return b ? { is: b.getAttribute('aria-label'), word: b.querySelector('span')?.textContent ?? null, hears: Boolean(b.querySelector('[data-hears]')), w: b.offsetWidth, h: b.offsetHeight } : null; });
    /** A way to go from what is said, by its name; with none, the words themselves. */
    const press = (label) => foot((on, l) => { (l ? [...on.querySelectorAll('button, a')].find((b) => b.textContent === l || b.getAttribute('aria-label') === l) : on.querySelector('.ask-on')).click(); return true; }, label);
    const line = app.getByRole('textbox', { name: /^Say what to change/ }), over = app.locator('.saying');
    /** To the line, and in it to one of their AIs by its name, where it is another. */
    const open = async (to) => { if (!(await foot(() => true))) await back(); await until(() => foot(() => true), 'the way to say something'); await press(); await line.waitFor({ timeout: 6000 }); if (to) await turn(to); };
    /** Its words go to another of their AIs: by the face it goes to now, and from the list that opens. */
    const turn = async (to) => { const face = over.locator('.saying-to'); if (!(await face.count()) || await face.getAttribute('title') === `To ${to}`) return; await face.click(); await over.locator(`.ai[title^="${to} "]`).click(); };
    /** What was said to the work and what came of it. */
    const past = async () => { await back(); await app.locator('.app[data-back] .rail').getByRole('button', { name: 'More' }).click(); await app.getByRole('button', { name: 'What you said' }).click(); await app.locator('.st-talk').waitFor(); };
    /** The work set back, with what is the app's around it; and the screen given to it again. */
    const back = async () => { if (!(await app.locator('.app[data-back]').count())) await app.locator('.focus-more').click({ timeout: 6000 }); await app.locator('.app[data-back] .rail').waitFor({ timeout: 4000 }); await app.waitForTimeout(500); };
    const whole = async () => { if (await app.locator('.back-to').count()) await app.locator('.back-to').click(); await app.waitForTimeout(500); };
    /** What of the line stands over the work while it is only watched: nothing, but for what has just happened. */
    const onWork = () => app.evaluate(() => document.querySelectorAll('.app:not([data-back]) .focus-ask').length);
    return { name, app, ctx, j, ai, email, token, errors, stage, shot, play, says, way, onWork, press, open, turn, past, back, whole, line, over, talk: app.locator('.st-talk'),
      quit: async () => { await app.keyboard.press('Escape'); await until(() => app.evaluate(() => document.querySelector('.curtain-body')?.inert), 'the curtain up'); },
      say: async (words, to) => { await open(to); await line.fill(words); await app.keyboard.press('Enter'); await over.waitFor({ state: 'detached', timeout: 6000 }); await until(says, 'how what was said stands'); } };
  };
  /** Kept under a key of the place's own files, as the server would. */
  const store = (key, value) => execSync(`npx wrangler r2 object put 'tiffin-us/${key}' --pipe --local --persist-to ${STATE}`, { cwd: CWD, input: JSON.stringify(value), stdio: ['pipe', 'ignore', 'ignore'] });
  const file = (key, path) => execSync(`npx wrangler r2 object put 'tiffin-us/${key}' --file ${path} --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
  const sizes = [{ viewport: { width: 390, height: 844 }, hasTouch: true }, { viewport: { width: 1440, height: 900 } }];
  if (process.env.SWAP) sizes.reverse();
  const ana = await person('ana', sizes[0]), ben = await person('ben', sizes[1]);
  const hash = (t) => createHash('sha256').update(t).digest('hex');
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0); UPDATE people SET name = 'Ana Bell' WHERE email = '${ana.email}'; UPDATE people SET name = 'Ben Hale' WHERE email = '${ben.email}';`);
  /** Connected as an app is that signed in: the key it calls with, and the one it renews it by. */
  const connect = (p) => sql(['access', 'refresh'].map((kind) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${hash(kind === 'access' ? p.token : p.token + kind)}', '${kind}', id, 'c_1', ${Date.now() + 3_600_000} FROM people WHERE email = '${p.email}';`).join(' '));
  /** A work's own first screen, sent with it as its picture. */
  const front = async (html) => { const p = await browser.newPage({ viewport: { width: 390, height: 844 } }); await p.setContent(html); const b = (await p.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'); await p.close(); return { assets: [{ name: 'front.jpg', base64: b }], cover: 'front.jpg' }; };
  const put = async (p, title, html) => { const r = await p.j('/api/pages', 'POST', { title, subject: title, color: '#1F4B5A', html, ...await front(html) }); return r.id ?? r.page?.id; };
  return { BASE, OPEN: 'http://' + OPEN, STATE, browser, sql, store, file, ana, ben, connect, put, front, done };
  } catch (e) { await done(); throw e; }
}
