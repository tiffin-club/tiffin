// Said to a work while it plays (CONTEXT.md Ask), on the place with no agents of its own: it waits for an AI of the person's, which takes
// it over the connector and sends what it comes to, and that comes in where they are watching, one press from what was. Two people at one
// work, a phone and a desk, in a real browser on the real worker (wrangler dev, local D1/R2, its own empty state). The calls of their AIs
// are real calls to /mcp, made by this script.
//   vite build && node tests/ask.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8831, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-ask-');
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--inspector-port', String(PORT + 1000), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', 'PAGES_PER_DAY:off', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'ignore', 'ignore'], detached: true });
const sql = (q) => execSync(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "${q}"`, { cwd: CWD, stdio: 'ignore' });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) throw new Error(m); };
const until = async (f, m, ms = 15_000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('waited for: ' + m); await new Promise((r) => setTimeout(r, 150)); } };
const work = (name, ground, ink) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title><style>@keyframes d{to{transform:translateX(24px)}}</style></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:${ground};color:${ink};font:600 32px Georgia,serif"><div style="text-align:center"><svg width="180" height="120" viewBox="0 0 180 120" fill="currentColor" style="animation:d 3s ease-in-out infinite alternate"><path d="M20 70h140l-24 30H44z"/><path d="M88 10v54H40z" opacity=".8"/></svg><h1 style="font-size:32px;margin:24px 0 0">${name}</h1><button style="font:inherit;font-size:18px;margin-top:24px;padding:12px 20px;background:none;color:inherit;border:1px solid;border-radius:12px" onclick="this.textContent='Rowed'">Row</button></div></body></html>`;
const browser = await chromium.launch();
try {
  await up();
  const person = async (name, o) => {
    const ctx = await browser.newContext({ colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...o }), app = await ctx.newPage(), errors = [], token = name.padEnd(32, 'x');
    app.on('pageerror', (e) => errors.push(e.message));
    const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
    await app.goto(BASE + '/'); await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const email = (await j('/api/me')).person.email;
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
    const play = async (id) => { await app.goto(`${BASE}/?p=${id}`); await until(async () => (await stage())?.id === id, `${id} on ${name}'s stage`); };
    /** What the stage says of asks, wherever it says it: beside the ✕, or in the work's place. */
    const says = () => app.evaluate(() => [...document.querySelectorAll('.ask-say')].filter((e) => { const c = getComputedStyle(e.closest('.focus-ask, .place-says')), p = e.closest('.place'); return c.display !== 'none' && c.visibility !== 'hidden' && !(p && getComputedStyle(p).opacity === '0'); }).map((e) => e.querySelector('span').textContent)[0] ?? null);
    const press = (label) => app.evaluate((l) => [...document.querySelectorAll('.ask-say')].filter((e) => { const c = getComputedStyle(e.closest('.focus-ask, .place-says')), p = e.closest('.place'); return c.display !== 'none' && c.visibility !== 'hidden' && !(p && getComputedStyle(p).opacity === '0'); }).flatMap((e) => [...e.querySelectorAll('button')]).find((b) => (l ? b.textContent === l : true)).click(), label);
    return { name, app, ctx, j, ai, email, token, errors, stage, shot, play, says, press, line: app.getByRole('textbox', { name: /^Say what to change/ }), talk: app.locator('.st-talk'),
      quit: async () => { await app.keyboard.press('Escape'); await until(() => app.evaluate(() => document.querySelector('.curtain-body')?.inert), 'the curtain up'); },
      say: async (words) => { await press(); const l = app.getByRole('textbox', { name: /^Say what to change/ }); await l.fill(words); await app.keyboard.press('Enter'); await app.locator('.st-talk').getByText(words, { exact: true }).last().waitFor({ timeout: 6000 }); } };
  };
  const ana = await person('ana', { viewport: { width: 390, height: 844 }, hasTouch: true }), ben = await person('ben', { viewport: { width: 1440, height: 900 } });
  const hash = (t) => createHash('sha256').update(t).digest('hex');
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0); UPDATE people SET name = 'Ana Bell' WHERE email = '${ana.email}'; UPDATE people SET name = 'Ben Hale' WHERE email = '${ben.email}';`);
  /** Connected as an app is that signed in: the key it calls with, and the one it renews it by. */
  const connect = (p) => sql(['access', 'refresh'].map((kind) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${hash(kind === 'access' ? p.token : p.token + kind)}', '${kind}', id, 'c_1', ${Date.now() + 3_600_000} FROM people WHERE email = '${p.email}';`).join(' '));
  const put = async (p, title, html) => (await p.j('/api/pages', 'POST', { title, subject: title, color: '#1F4B5A', html })).id ?? (await p.j('/api/pages', 'POST', { title, subject: title, color: '#1F4B5A', html })).page?.id;

  // ---- A page of her own, and no AI connected yet.
  const boats = await put(ana, 'Paper boats', work('Paper boats', '#F4EAD8', '#23405C'));
  check(/^pg_/.test(boats), 'a page of hers is up');
  await ana.play(boats); await until(() => ana.says(), 'the stage\'s way to say something');
  check(await ana.says() === 'Change it', 'over a page of hers the stage says it can be changed'); await ana.shot('1-playing');
  await ana.say('Make the sea warmer, like evening');
  check((await ana.talk.textContent()).includes('Waiting for your AI') && await ana.app.getByRole('button', { name: 'Connect your AI' }).isVisible(), 'with no AI connected her words are kept, and it says what they wait for'); await ana.shot('2-kept');
  check((await ana.stage()).name === 'Paper boats', 'the page plays on under it');
  connect(ana); connect(ben);
  await ana.play(boats); await until(async () => await ana.says() === 'Waiting for your AI', 'her words, still there'); await ana.shot('3-waits');
  await ana.press(); const give = ana.app.locator('.ask-hands a'); await give.waitFor({ timeout: 6000 });
  const href = decodeURIComponent(await give.getAttribute('href')); await ana.shot('4-hands');
  check(/^https:\/\/claude\.ai\/new\?q=Take ask ak_[a-z0-9]{12} from tiffin: "Make the sea warmer, like evening"$/.test(href), 'connected, it is one press from her words in that AI: ' + href);
  await ana.quit();

  // ---- Taken, under way, arrived.
  const id = /ak_[a-z0-9]{12}/.exec(href)[0];
  await ana.ai('take_ask', { id }); await until(async () => await ana.says() === 'Claude is on it', 'the stage saying who has it');
  check(true, 'taken, the stage says whose AI is on it, and only then'); await ana.shot('5-taken');
  await ana.ai('update_page', { id: boats, ask: id, html: work('Paper boats at dusk', '#C9603C', '#FFF1DC'), change_description: 'The sea at dusk' });
  await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'the change on the stage');
  await until(async () => await ana.says() === 'The sea at dusk', 'the stage saying what changed');
  check((await ana.stage()).id === boats, 'what came is on the stage she never left, and the stage says what changed'); await ana.shot('6-arrived');
  await ana.press('Before'); await until(async () => (await ana.stage())?.name === 'Paper boats', 'the page as it was');
  await ana.shot('7-before'); await until(() => ana.app.evaluate(() => [...document.querySelectorAll('.ask-flip')].some((b) => b.textContent === 'After')), 'the way back to what came');
  await ana.press('After'); await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'the page as it is');
  check(true, 'one press turns to the page as it was, one more back');
  await ana.press(); await ana.app.getByRole('button', { name: 'Undo' }).click(); await until(async () => (await ana.stage())?.name === 'Paper boats', 'undone');
  await ana.app.getByRole('button', { name: 'Bring back' }).click(); await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'brought back');
  check(true, 'undone and brought back from the curtain'); await ana.quit();

  // ---- One work, two people at once: his, open to spin-offs.
  const harbour = await put(ben, 'Night harbour', work('Night harbour', '#10243A', '#F3E9D2'));
  await ben.j(`/api/pages/${harbour}/remixable`, 'POST', { on: true });
  sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${harbour}'`);
  await ana.play(harbour); await ben.play(harbour);
  await until(async () => await ana.says() === 'Change it', 'the same way over someone else\'s work');
  await ana.say('Snow on the harbour, and quieter'); await ana.shot('8-theirs-said'); await ana.quit();
  const [snow] = (await ana.j(`/api/pages/${harbour}/asks`)).mine;
  await ana.ai('take_ask', { id: snow.id });
  await until(async () => await ben.says() === 'Ana is making a spin-off', 'him seeing that she is at it', 25_000);
  check(!(await ben.app.locator('.app').textContent()).includes('Snow on the harbour'), 'he sees that she is making a spin-off, and not her words'); await ben.shot('1-beside');
  await ben.say('One lamp lit on the pier'); await ben.shot('2-both');
  check(/Ana is making a spin-off · with Claude/.test(await ben.talk.textContent()), 'over his own words he sees who else is at it, and with which AI'); await ben.quit();
  const [lamp] = (await ben.j(`/api/pages/${harbour}/asks`)).mine;
  await ben.ai('take_ask', { id: lamp.id });
  const [came] = await Promise.all([
    ana.ai('publish_page', { ask: snow.id, subject: 'Snow harbour', title: 'Snow harbour', html: work('Snow harbour', '#DCE6EE', '#1B2B3C'), change_description: 'Snow on the harbour' }),
    ben.ai('update_page', { id: harbour, ask: lamp.id, html: work('Night harbour, one lamp', '#0D1622', '#F6C667'), change_description: 'One lamp lit' }),
  ]);
  const hers = /id: (pg_[a-z0-9]+)/.exec(came)?.[1]; check(Boolean(hers) && hers !== harbour, 'what she asked for came as a page of her own');
  await until(async () => (await ana.stage())?.id === hers, 'her spin-off on her stage'); await until(async () => (await ben.stage())?.name === 'Night harbour, one lamp', 'his change on his');
  check((await ben.stage()).id === harbour, 'each has what they asked for, where they were watching: neither wrote over the other');
  await until(async () => await ana.says() === 'Snow on the harbour', 'what changed, said over hers'); await ana.shot('9-theirs-came'); await ben.shot('3-came');
  await ana.press('Before'); await until(async () => (await ana.stage())?.id === harbour, 'the work it came of'); await ana.shot('10-theirs-before');
  await ana.press('After'); await until(async () => (await ana.stage())?.id === hers, 'hers again');
  check(true, 'before is the work it came of, one page back');

  await ben.press('Before'); await until(async () => (await ben.stage())?.name === 'Night harbour', 'his as it was'); await ben.press('After'); await until(async () => (await ben.stage())?.name === 'Night harbour, one lamp', 'his as it is');
  await ben.press(); await until(async () => (await ben.talk.textContent()).includes('Yours alone until its check passes'), 'who sees it'); await ben.shot('4-held'); await ben.quit();
  check((await ana.j(`/api/pages/${harbour}/asks`)).mine.length === 1, 'a change to a work in the Lounge is said to be his alone until its check passes, and turns back too');

  // ---- What does not come, and what is let go.
  await ana.play(harbour); await ana.say('Real ships from the port\'s own list'); await ana.quit();
  const ships = (await ana.j(`/api/pages/${harbour}/asks`)).mine[0];
  await ana.ai('take_ask', { id: ships.id }); await ana.ai('take_ask', { id: ships.id, cannot: 'The port has no open list' });
  await until(async () => await ana.says() === 'The port has no open list', 'why it did not come'); check(true, 'what could not be made says why, where it was asked'); await ana.shot('11-failed');
  await ana.press(); await ana.app.getByRole('button', { name: 'Say it again' }).click(); check(await ana.line.inputValue() === 'Real ships from the port\'s own list', 'and its words are one press from being said again');
  await ana.line.fill('Slower waves'); await ana.app.keyboard.press('Enter'); await ana.app.getByRole('button', { name: 'Stop: Slower waves' }).click();
  await until(async () => (await ana.talk.textContent()).includes('Stopped'), 'let go'); await ana.shot('12-stopped'); await ana.quit();
  check(/stopped/i.test(await ana.ai('take_ask', { id: (await ana.j(`/api/pages/${harbour}/asks`)).mine[0].id })), 'let go, no AI takes it');

  // ---- Gone on to something else: told when it has come, and led there.
  await ana.play(boats); await ana.say('A lighthouse, far off'); const far = (await ana.j(`/api/pages/${boats}/asks`)).mine[0];
  await ana.app.goto(BASE + '/'); await ana.app.waitForTimeout(1500);
  await ana.ai('take_ask', { id: far.id }); await ana.ai('update_page', { id: boats, ask: far.id, html: work('Boats and a lighthouse', '#7A3B2A', '#FFF1DC'), change_description: 'A lighthouse, far off, turning' });
  const note = ana.app.getByText('A lighthouse, far off, turning', { exact: true }).last(); await note.waitFor({ timeout: 15_000 }); await ana.shot('13-told');
  await note.click(); await until(async () => (await ana.stage())?.name === 'Boats and a lighthouse', 'the page it told of'); check(true, 'gone home, she is told when it has come, and a tap plays it'); await ana.shot('14-led');

  // ---- From a card's own menu, and the key: straight to the line, with the work playing under it.
  await ana.app.goto(BASE + '/'); await ana.app.getByRole('button', { name: /^Actions for Night harbour/ }).first().click({ timeout: 8000 });
  await ana.app.getByRole('button', { name: 'Change it' }).click(); await until(async () => (await ana.stage())?.id === harbour, 'the work of that card'); await until(() => ana.app.evaluate(() => document.activeElement?.matches('.st-ask input')), 'the line taking the keys');
  check(true, 'a card\'s menu leads to the line over the work itself'); await ana.shot('15-from-menu'); await ana.quit();
  await ben.play(harbour); await until(() => ben.says(), 'the way to say something'); await ben.app.locator('body').press('/'); await until(() => ben.app.evaluate(() => document.activeElement?.matches('.st-ask input')), 'the line, by its key'); check(true, 'and the / key does, on a desk'); await ben.quit();

  // ---- Said by someone who is not in yet: kept, and there with the work once they are.
  const cyCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }), cy = await cyCtx.newPage(), as = (path, body) => cy.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).ok, [path, body]);
  await cy.goto(`${BASE}/?p=${harbour}`); await cy.locator('.focus-ask button').first().click({ timeout: 12_000 }); await cy.getByRole('textbox', { name: /^Say what to change/ }).fill('Fog, at first light'); await cy.keyboard.press('Enter');
  await cy.getByRole('button', { name: 'Continue as a test person' }).waitFor({ timeout: 6000 }); check(true, 'signed out, their words lead to signing in');
  await as('/auth/test', {}); await as('/api/age', { year: 1990 }); await as('/api/join', {}); await cy.goto(BASE + '/');
  await cy.locator('.st-talk').getByText('Fog, at first light', { exact: true }).waitFor({ timeout: 12_000 }); check(true, 'and are there with the work once they are in, not to be said again'); await cyCtx.close();

  // ---- A work its maker keeps to himself has nothing to press.
  const shut = await put(ben, 'Glass garden', work('Glass garden', '#20402E', '#EAF5EC')); sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${shut}'`);
  await ana.play(shut); await ana.app.waitForTimeout(1500); check(await ana.says() === null, 'over a work not open to spin-offs there is no such way');
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }
