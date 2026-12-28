// Said over a work that plays (hermes.tiffin.club), it is changed where it plays: a person's own page in place, someone else's as a
// spin-off of theirs that takes its place on the stage once it has changed. In a real browser on the real worker (wrangler dev, local
// D1/R2, its own empty state), with a Hermes that answers on the real gateway, a microphone the browser stands in, and Scribe's socket stood in.
//   vite build && node tests/speak.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { exec, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
const { chromium } = createRequire(import.meta.url)('playwright');

const CWD = new URL('..', import.meta.url).pathname, run = promisify(exec), servers = [];
/** The place at an address of its own, on its own empty state; `place` is 'hermes' where it has agents. */
const stand = async (port, place) => {
  const base = `http://localhost:${port}`, state = mkdtempSync(tmpdir() + '/tiffin-speak-');
  await run(`npx wrangler d1 migrations apply DB --local --persist-to ${state}`, { cwd: CWD, maxBuffer: 1 << 25 });
  servers.push(spawn('npx', ['wrangler', 'dev', 'src/worker.ts', '--port', String(port), '--inspector-port', String(port + 1000), '--ip', '127.0.0.1', '--persist-to', state, '--var', 'STAGING_PASS:e2e', '--var', 'PAGES_PER_DAY:off', '--var', `APP_ORIGIN:${base}`, '--var', 'ELEVENLABS_API_KEY:none', '--var', 'HEAR_DAY_SECONDS:600', ...(place ? ['--var', `PLACE:${place}`] : [])], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true }));
  for (let i = 0; i < 120; i++) { try { if ((await fetch(base + '/manifest.webmanifest')).ok) return { base, state }; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('wrangler dev did not start');
};
const check = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) throw new Error(m); };
const until = async (f, m, ms = 15_000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('waited for: ' + m); await new Promise((r) => setTimeout(r, 150)); } };
const work = (name, ground, ink) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title></head><body style="margin:0;height:100vh;display:grid;place-items:center;background:${ground};color:${ink};font:600 40px system-ui"><h1 style="font:inherit;margin:0">${name}</h1></body></html>`;
/** The same, and it sounds. */
const sounding = (html) => html.replace('</body>', '<script>var c=new AudioContext(),o=c.createOscillator(),g=c.createGain();g.gain.value=.2;o.connect(g);g.connect(c.destination);o.start();</script></body>');
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  const [{ base: BASE, state: STATE }, staging] = await Promise.all([stand(8829, 'hermes'), stand(8830, null)]);
  /** A person signed in, with what the browser hears stood in: `scribe.say(words)` is what Scribe makes of the sound, settled. */
  const person = async (base = BASE) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', permissions: ['microphone'] }), app = await ctx.newPage(), errors = [], scribe = { open: null, sound: 0, done: 0 };
    app.on('pageerror', (e) => errors.push(e.message));
    await app.route(/\/api\/hear(\/done)?$/, (r) => (r.request().method() === 'GET' ? r.continue() : r.request().url().endsWith('/done') ? (scribe.done++, r.fulfill({ json: { ok: true } })) : r.fulfill({ json: { id: 'h1', seconds: 60, url: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime?t=1' } })));
    await app.routeWebSocket(/api\.elevenlabs\.io/, (ws) => { scribe.open = ws; ws.onMessage((m) => { if (JSON.parse(m).message_type === 'input_audio_chunk') scribe.sound++; }); ws.onClose(() => { if (scribe.open === ws) scribe.open = null; }); });
    scribe.hear = (type, text) => scribe.open.send(JSON.stringify({ message_type: type, text }));
    const j = (path, method = 'GET', body) => app.evaluate(async ([p, m, b]) => (await fetch(p, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) })).json().catch(() => null), [path, method, body]);
    await app.goto(base + '/'); await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const play = async (id) => { await app.goto(`${base}/?p=${id}`); await app.waitForFunction(() => document.querySelector('.app')?.hasAttribute('data-focus'), null, { timeout: 8000 }); };
    /** The work on the stage, by what it says of itself and the page it is. */
    const stage = async () => {
      let on = null;
      for (const f of app.frames().filter((x) => /\/play\/pg_/.test(x.url()))) {
        // A card in the Lounge under it plays too: the stage's own frame goes before it.
        const at = await (await f.frameElement().catch(() => null))?.evaluate((x) => { const c = getComputedStyle(x), r = x.getBoundingClientRect(); return c.opacity !== '0' && c.visibility !== 'hidden' && r.width > 200 && r.left > -10 && r.left < innerWidth / 2 ? (x.closest('.pages') ? 2 : 1) : 0; }).catch(() => 0) ?? 0;
        const name = at > (on?.at ?? 0) ? await f.evaluate(() => document.querySelector('h1')?.textContent).catch(() => null) : null;
        if (name) on = { at, id: /pg_[a-z0-9]+/.exec(f.url())[0], name };
      }
      return on;
    };
    const shot = async (n) => { if (process.env.SHOTS) { await app.waitForTimeout(600); await app.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } };
    return { ctx, app, j, errors, scribe, play, stage, shot, mic: app.getByRole('button', { name: 'Say what to change' }), put: async (title, html, more = {}) => (await j('/api/pages', 'POST', { title, subject: title, color: '#1F4B5A', html, ...more })).id };
  };
  /** That person's Hermes, connected as its terminal connects it, and what it is told. */
  const hermesOf = async (p) => {
    const at = async (path, o = {}) => (await fetch(BASE + path, { method: 'POST', ...o, headers: { 'content-type': 'application/json', ...o.headers } })).json();
    const l = await at('/api/channel/link', { body: '{"host":"mac"}' }); await p.j('/api/hermes/code', 'POST', { code: l.code });
    const { token } = await at('/api/channel/pair', { body: JSON.stringify({ code: (await at('/api/channel/link/poll', { body: JSON.stringify({ device: l.device }) })).code }) }), auth = { authorization: 'Bearer ' + token };
    let cursor = (await at('/api/channel/updates', { method: 'GET', headers: auth })).cursor;
    return {
      told: async () => { const r = await at(`/api/channel/updates?after=${cursor}&wait=10`, { method: 'GET', headers: auth }); cursor = r.cursor; return r.messages; },
      change: (id, html, what) => fetch(BASE + '/api/channel', { method: 'POST', headers: { ...auth, 'content-type': 'text/html', 'x-page-id': id }, body: html.replace('<title>', `<meta name="tiffin-change" content="${what}"><title>`) }).then(async (r) => [r.status, await r.text()]),
    };
  };

  /** Another AI app of theirs, connected: a call of one of the connector's tools. */
  const agentOf = async (p) => {
    const token = randomBytes(32).toString('base64url'), hash = (t) => createHash('sha256').update(t).digest('hex'), { person: { email } } = await p.j('/api/me');
    const sql = [`INSERT OR IGNORE INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0);`, ...['access', 'refresh'].map((kind) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${hash(token + (kind === 'access' ? '' : kind))}', '${kind}', id, 'c_1', ${Date.now() + 3_600_000} FROM people WHERE email = '${email}';`)].join(' ');
    await run(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "${sql}"`, { cwd: CWD, maxBuffer: 1 << 25 });
    return async (name, args) => { const r = await (await fetch(BASE + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })).json(); if (!r.result || r.result.isError) throw new Error(JSON.stringify(r)); return r.result; };
  };

  const maker = await person(), viewer = await person();
  const open = await maker.put('Night harbour', work('Night harbour', '#10243A', '#F3E9D2')), shut = await maker.put('Glass garden', work('Glass garden', '#20402E', '#EAF5EC'));
  await maker.j(`/api/pages/${open}/remixable`, 'POST', { on: true });
  // Both in the Lounge, where the viewer finds them; its check is not what is tested here.
  await run(`npx wrangler d1 execute DB --local --persist-to ${STATE} --command "UPDATE pages SET lounge_at = ${Date.now()} WHERE id IN ('${open}', '${shut}')"`, { cwd: CWD, maxBuffer: 1 << 25 });
  const go = async (id) => { await viewer.app.goto(`${BASE}/?p=${id}`); await until(async () => (await viewer.stage())?.id === id, 'the work on the stage'); };

  // No Hermes yet, no way to speak to one.
  const mine = await viewer.put('Paper boats', sounding(work('Paper boats', '#F4EAD8', '#23405C')));
  await viewer.play(mine); await viewer.app.waitForTimeout(1200);
  check(await viewer.mic.count() === 0, 'with no Hermes connected there is nothing to speak to');
  const hermes = await hermesOf(viewer);

  // The person's own page, said and changed in place.
  await viewer.play(mine); await viewer.mic.waitFor({ timeout: 8000 }); await viewer.shot('own-1-playing');
  check(await viewer.mic.evaluate((b) => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }), 'the microphone is a whole tap, on the stage');
  await viewer.mic.click(); const voice = viewer.app.getByRole('dialog', { name: 'Speak to your work' }); await voice.waitFor(); await viewer.app.waitForTimeout(700); await voice.getByRole('button', { name: /Continue|Allow/ }).click(); await until(() => viewer.scribe.open && viewer.scribe.sound > 2, 'the sound going to Scribe');
  // How loud the work on the stage leaves its page (src/play/sound.ts).
  const loud = async () => { for (const f of viewer.app.frames().filter((x) => x.url().includes(mine))) { const v = await f.evaluate(() => window.c?.tiffinOut?.gain.value).catch(() => undefined); if (v !== undefined) return v; } return null; };
  check(await until(async () => { const v = await loud(); return v !== null && v < .01; }, 'the work silent'), 'the work plays on without its sound while they speak over it');
  viewer.scribe.hear('partial_transcript', 'Make the sea'); await viewer.app.getByText('Make the sea', { exact: true }).waitFor(); await viewer.shot('own-2-hearing');
  viewer.scribe.hear('committed_transcript', 'Make the sea warmer, like evening');
  let [said] = await hermes.told();
  check(said?.text === 'Make the sea warmer, like evening' && said.page?.id === mine, 'gone quiet, their words go to Hermes by themselves, with the page they were said over');
  check(await until(() => viewer.scribe.done === 1 && !viewer.scribe.open, 'the hearing given back'), 'the microphone is let go and the time not used given back');
  check(await until(async () => await loud() > .99, 'the work heard again'), 'and the work is heard again');
  await viewer.shot('own-3-asked');
  check((await hermes.change(mine, work('Paper boats at dusk', '#C9603C', '#FFF1DC'), 'The sea at dusk'))[0] < 300, 'Hermes changes it');
  await until(async () => (await viewer.stage())?.name === 'Paper boats at dusk', 'the change on the stage');
  check((await viewer.stage()).id === mine, 'what plays is the same page, changed'); await viewer.shot('own-4-changed');

  // An app of theirs changes it: theirs alone until they keep it, said on the stage and over it, where Hermes is spoken to.
  const claude = await agentOf(viewer);
  await viewer.play(mine); await viewer.mic.waitFor({ timeout: 8000 });
  await claude('update_page', { id: mine, html: work('Paper boats at night', '#0D1622', '#F6C667'), change_description: 'Night, and one lamp' });
  await until(async () => (await viewer.stage())?.name === 'Paper boats at night', 'the app\'s change on the stage', 75_000);
  const keepIt = viewer.app.locator('.focus-ask .ask-keep'); await keepIt.waitFor({ timeout: 8000 }); await viewer.app.waitForTimeout(800); await viewer.shot('own-5-held');
  check(await viewer.app.evaluate(() => { const at = (q) => document.querySelector(q).getBoundingClientRect(), says = at('.focus-ask .ask-bar'), mic = at('.focus-say'), more = at('.focus-more'); return says.left >= mic.right - 1 && more.left >= says.right - 1 && more.right <= innerWidth; }), 'Keep, the microphone and the way to the rail stand side by side');
  await viewer.app.locator('.focus-ask .ask-on').click(); const row = viewer.app.locator('.st-talk li', { hasText: 'Yours alone until you keep it' }); await row.waitFor(); await viewer.app.waitForTimeout(700); await viewer.shot('own-6-held-talk');
  check(await row.getByRole('button').allTextContents().then((t) => t.join() === 'Before,Undo,Keep') && await viewer.app.getByRole('textbox', { name: /Ask Hermes/ }).isVisible(), 'over it the same three presses, and the line to Hermes');
  await row.getByRole('button', { name: 'Undo' }).click(); await viewer.app.getByRole('button', { name: 'Bring back' }).last().waitFor(); await until(async () => (await viewer.stage())?.name === 'Paper boats at dusk', 'the page as it was');
  await viewer.app.locator('.st-talk li', { hasText: 'Undone: Night, and one lamp' }).getByRole('button').click(); await until(async () => (await viewer.stage())?.name === 'Paper boats at night', 'brought back');
  await row.getByRole('button', { name: 'Keep' }).click(); await until(async () => (await viewer.j(`/api/pages/${mine}/versions`)).versions.length === 3, 'one more version of the page');
  check(await until(async () => await row.count() === 0, 'nothing waits'), 'kept from there, it is the page');

  // Someone else's work, open to spin-offs.
  await go(open); await viewer.mic.waitFor({ timeout: 8000 }); await viewer.shot('theirs-1-playing');
  await viewer.mic.click(); await until(() => viewer.scribe.open, 'the socket');
  viewer.scribe.hear('committed_transcript', 'Snow on the harbour, and quieter');
  [said] = await hermes.told();
  const copy = said?.page?.id;
  check(said?.text === 'Snow on the harbour, and quieter' && copy && copy !== open, 'the first words make a page of the person\'s own, and are said about that');
  await viewer.app.waitForTimeout(2500);
  check((await viewer.stage())?.id === open, 'the work they were watching plays on meanwhile'); await viewer.shot('theirs-2-asked');
  check((await hermes.change(copy, work('Snow harbour', '#DCE6EE', '#1B2B3C'), 'Snow on the harbour'))[0] < 300, 'Hermes changes theirs');
  await until(async () => (await viewer.stage())?.name === 'Snow harbour', 'their spin-off on the stage');
  check((await viewer.stage()).id === copy && await viewer.app.getByText('Snow on the harbour', { exact: true }).count() > 0, 'their spin-off takes its place, and the talk says what changed'); await viewer.shot('theirs-3-changed');
  await viewer.app.keyboard.press('Control+ArrowLeft'); await until(async () => (await viewer.stage())?.id === open, 'the work it was made from, one page back');
  await viewer.app.keyboard.press('Control+ArrowRight'); await until(async () => (await viewer.stage())?.id === copy, 'theirs again');
  check(true, 'the two are side by side: a page back is the work as it was');
  const line = await viewer.j(`/api/pages/${copy}/line`);
  check(JSON.stringify(line).includes(open), 'it stands in the line of the work it was made from');
  check((await maker.j(`/api/pages/${open}/versions`)).versions.length === 1, 'the work it was made from is as it was');
  // Asked again, and gone home before it is done: told when it has come, and a tap leads there.
  await viewer.app.getByRole('textbox', { name: /Ask Hermes/ }).fill('One lamp lit'); await viewer.app.keyboard.press('Enter');
  [said] = await hermes.told(); check(said.page.id === copy, 'the next words are about that one: no second is made');
  await viewer.app.keyboard.press('Escape'); await viewer.app.waitForTimeout(500); await viewer.app.getByRole('button', { name: 'Close', exact: true }).first().click();
  await until(() => viewer.app.evaluate(() => !document.querySelector('.app').hasAttribute('data-focus')), 'home');
  await hermes.change(copy, work('One lamp', '#0D1622', '#F6C667'), 'One lamp lit');
  const note = viewer.app.getByText('One lamp lit', { exact: true }).last(); await note.waitFor({ timeout: 12_000 }); await viewer.shot('theirs-4-told');
  await note.click(); await until(async () => (await viewer.stage())?.name === 'One lamp', 'the page it told of');
  check(true, 'gone on to something else, they are told when it has come, and a tap plays it');

  // A work its maker keeps to itself.
  await go(shut); await viewer.app.waitForTimeout(1500);
  check(await viewer.mic.count() === 0, 'over a work not open to spin-offs there is no microphone');
  // The microphone refused: said so, and the line is there to type in.
  await viewer.app.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await viewer.play(mine); await viewer.mic.waitFor({ timeout: 8000 });
  await viewer.app.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await viewer.mic.click(); await viewer.app.getByRole('dialog', { name: 'Microphone is off for tiffin' }).waitFor({ timeout: 5000 });
  check(await viewer.app.getByRole('textbox', { name: /Ask Hermes/ }).isVisible(), 'refused, it says so and the words can be typed');
  check(viewer.errors.length === 0 && maker.errors.length === 0, 'nothing threw ' + viewer.errors.join('; '));

  // The place with no agents (staging): the door to their own AIs, and it leads to the field over the work, never to Hermes.
  const there = await person(staging.base), theirs = await there.put('Paper boats', work('Paper boats', '#F4EAD8', '#23405C'));
  check((await there.j('/api/hear')).ok === true, 'staging could hear');
  await there.play(theirs); await there.app.waitForTimeout(2000);
  check((await there.stage())?.id === theirs && await there.app.locator('.focus-say').isVisible() && await there.mic.count() === 0, 'and has the one door over the page it plays, and no microphone');
  await there.app.locator('.focus-say').click(); await there.app.locator('.saying').waitFor({ timeout: 6000 });
  check(await there.app.evaluate(() => document.querySelector('.curtain').dataset.state === 'closed' && !document.querySelector('.st-talk')), 'which opens the field over it, and no curtain');
} finally { await browser.close(); for (const d of servers) try { process.kill(-d.pid); } catch { /* gone */ } }
