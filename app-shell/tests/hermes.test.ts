import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { account } from '../src/account/auth.js';
import { profile } from '../src/account/profile.js';
import { gateway, GUIDE, hermesFiles, nextOf, qrRows } from '../src/hermes/gateway.js';
import { HERMES_FILES } from '../src/hermes/files.js';
import { d1 } from './d1.js';
import { LOOKS_PER_DAY } from '../src/make/held.js';
import { BANNED, EMOJI } from '../src/model/persona.js';

/*
 * tiffin as a gateway for a Hermes Agent ("hermes.tiffin.club에서 제 hermes agent의 게이트웨이로",
 * ported from Campsite #306/#309/#336/#339). Hermes runs on the person's own machine and nothing calls it: its tiffin
 * plugin asks for the person's words (a long poll) and posts its answers and pages. It is connected by a QR its
 * terminal shows and the person approves on the phone; nothing is typed or pasted.
 */
const ORIGIN = 'https://hermes.tiffin.club';
/** What a page arrives with, to pass the floor (src/track/character.ts motionFaults, stageFaults): a stagger, and its calm. */
const FACES = '<section class="face front"><h1>Front</h1></section><section class="face back"><a href="https://example.com/source">Source</a></section>';
const ARRIVES = '<style>@keyframes up{from{opacity:0;transform:translateY(8px)}}h1{animation:up .6s cubic-bezier(.22,1,.36,1) .06s both}h2{animation:up .6s cubic-bezier(.22,1,.36,1) .12s both}@media (prefers-reduced-motion:reduce){h1{animation:none}}</style>';

afterEach(() => vi.useRealTimers());

/** A fresh database with one signed-in person, and the two sides: the app (cookie) and Hermes (bearer). */
async function world() {
  const { db, raw } = d1();
  const r2 = new Map<string, string>(), kinds = new Map<string, string>();
  const R2 = {
    put: async (k: string, v: string | Uint8Array, o?: { httpMetadata?: { contentType?: string } }) => { r2.set(k, typeof v === 'string' ? v : Buffer.from(v).toString('binary')); kinds.set(k, o?.httpMetadata?.contentType ?? ''); },
    get: async (k: string) => (r2.has(k) ? { httpMetadata: { contentType: kinds.get(k) }, arrayBuffer: async () => Uint8Array.from(Buffer.from(r2.get(k)!, 'binary')).buffer, text: async () => r2.get(k)! } : null),
    delete: async (k: string | string[]) => { for (const x of [k].flat()) r2.delete(x); },
    list: async (o?: { prefix?: string }) => ({ objects: [...r2.keys()].filter((k) => k.startsWith(o?.prefix ?? '')).map((key) => ({ key })) }),
  };
  /** C-Side, as the page it is told to open shows pictures: one box, the answer it gives for every load. */
  const eyes = { pictures: [] as { src: string; alt: string; w: number; h: number; type: string; b64: string }[], opened: [] as string[], steps: [] as unknown[] };
  const CSIDE = { fetch: async (_u: string, init: { body: string }) => { const loads = (JSON.parse(init.body) as { loads: { url: string; steps: unknown[] }[] }).loads; eyes.steps.push(...loads.map((l) => l.steps)); eyes.opened.push(...loads.map((l) => l.url)); return Response.json({ outs: loads.map((l) => ({ ok: true, url: l.url, outputs: [eyes.pictures] })) }); } };
  const env = { DB: db, R2, CSIDE, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase', PLACE: 'hermes' };
  const jar = new Map<string, string>();
  const send = async (path: string, init: { method?: string; body?: unknown; bearer?: string; app?: boolean; html?: string; title?: string; win?: string; tiffin?: string; /** false: an older plugin, which says no model. */ said?: boolean } = {}): Promise<Response> => {
    const headers = new Headers();
    if (init.tiffin !== undefined) headers.set('x-tiffin', init.tiffin);
    if (init.win) headers.set('x-tiffin-window', init.win);
    if (init.app !== false && !init.bearer) headers.set('cookie', [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
    if (init.method === 'POST' && init.app !== false && !init.bearer) headers.set('x-tiffin', '1');
    if (init.bearer) headers.set('authorization', 'Bearer ' + init.bearer);
    if (init.html !== undefined) headers.set('content-type', 'text/html; charset=utf-8');
    else if (init.body !== undefined) headers.set('content-type', 'application/json');
    if (init.title) headers.set('x-title', init.title);
    if (init.html !== undefined && init.said !== false) { headers.set('x-model', 'claude-opus-5-6'); headers.set('x-thinking', 'high'); }
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.html !== undefined ? { body: init.html } : init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await gateway(req, env as never)) ?? (await profile(req, env as never));
    if (!r) return new Response('unhandled', { status: 599 });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await send('/api/me');
  await send('/auth/test', { method: 'POST' });
  await send('/api/age', { method: 'POST', body: { year: 1990 } });
  await send('/api/join', { method: 'POST', body: {} });
  const person = (raw.prepare('SELECT id FROM people').get() as { id: string }).id;
  return { env, send, raw, person, r2, eyes };
}
const json = async <T = any>(r: Response | Promise<Response>): Promise<T> => (await r).json() as Promise<T>;

/** Hermes asks for a link; the person approves it in the app; Hermes collects its token. */
async function paired(w: Awaited<ReturnType<typeof world>>, host = 'studio-mac') {
  const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host }, app: false }));
  expect(await json(w.send(`/api/hermes/link/${start.link}`))).toEqual({ host, code: start.code });
  expect((await w.send(`/api/hermes/link/${start.link}`, { method: 'POST', body: { approve: true } })).status).toBe(200);
  const poll = await json(w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false }));
  const pair = await json(w.send('/api/channel/pair', { method: 'POST', body: { code: poll.code }, app: false }));
  return { start, poll, token: pair.token as string, pair };
}

/*
 * Owner 12-09: "큐알을 찍을 수가 없네 모델연결 자연스럽게 인터뷰가 되어야하는데". The phone the talk is on cannot scan a
 * QR, so the four letters the terminal shows are said in the talk, and that is the approval.
 */
const madeHtml = (head: string, body = '<p>x</p>') => `<!doctype html><html><head><title>One</title><meta name="tiffin" content="F1 2026">${ARRIVES}${head}</head><body>${FACES}${body}</body></html>`;
const madeBlock = (model: string, thinking: string) => `<script type="application/json" id="tiffin-made-with">{"model":"${model}","thinking":"${thinking}"}</script>`;

describe('the model behind a page Hermes sends (owner 2026-12-24)', () => {
  const madeOf = (w: Awaited<ReturnType<typeof world>>, page: string) => w.raw.prepare('SELECT source, models, thinking FROM page_meta WHERE page_id = ?').get(page);

  it('is what the plugin says Hermes ran, else what the page\'s head says', async () => {
    const w = await world(), { token } = await paired(w);
    const a = await json(w.send('/api/channel', { method: 'POST', bearer: token, html: madeHtml(madeBlock('a-guess', 'low')) }));
    expect(madeOf(w, a.page)).toEqual({ source: 'hermes', models: '["claude-opus-5-6"]', thinking: '["high"]' });
    const b = await json(w.send('/api/channel', { method: 'POST', bearer: token, said: false, html: madeHtml(madeBlock('gpt-6.2', 'auto'), '<p>y</p>') }));
    expect(madeOf(w, b.page)).toEqual({ source: 'hermes', models: '["gpt-6.2"]', thinking: '["auto"]' });
  });
  it('is required: a page that says neither, "unknown" or Hermes is kept back with the fix, and nothing is kept', async () => {
    const w = await world(), { token } = await paired(w);
    for (const head of ['', madeBlock('unknown', 'unknown'), madeBlock('Hermes', 'high')]) {
      const r = await w.send('/api/channel', { method: 'POST', bearer: token, said: false, html: madeHtml(head) });
      expect(r.status).toBe(422);
      expect(await r.json()).toMatchObject({ error: 'MADE_UNSAID', fix: [expect.stringMatching(/tiffin-made-with.*never a guess/s)] });
    }
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
  });
});

describe('connecting a Hermes by saying its four letters in the talk', () => {
  it('the letters approve the link, and the machine collects its token as after a scan', async () => {
    const w = await world();
    const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac' }, app: false }));
    const said = await w.send('/api/hermes/code', { method: 'POST', body: { code: ` ${start.code.toLowerCase()} ` } });
    expect(said.status).toBe(200);
    expect(await json(said)).toEqual({ ok: true, name: 'studio-mac' });
    const poll = await json(w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false }));
    expect(poll.status).toBe('approved');
    const pair = await json(w.send('/api/channel/pair', { method: 'POST', body: { code: poll.code }, app: false }));
    expect(pair.token).toMatch(/^tf_/);
  });
  it('letters no terminal is showing are not taken, and a few wrong tries end the trying for the day', async () => {
    const w = await world();
    const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac' }, app: false }));
    const wrong = start.code === 'AAAA' ? 'CCCC' : 'AAAA';
    expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: wrong } })).status).toBe(404);
    for (let i = 0; i < 10; i++) await w.send('/api/hermes/code', { method: 'POST', body: { code: wrong } });
    expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: start.code } })).status).toBe(429);
  });
  /*
   * Pentest 12-24: four letters are 390,625, and ten tries a day were counted for each account alone, so many accounts
   * guessed without end at a link waiting on someone's terminal. Wrong tries are counted across the place: a waiting link
   * lives through three of them, whoever made them, and then its letters approve nothing. Its QR and its address still do.
   */
  it('a waiting link whose letters were guessed at is no longer approved by letters, only by its own address', async () => {
    const w = await world();
    const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac' }, app: false }));
    const wrong = start.code === 'AAAA' ? 'CCCC' : 'AAAA';
    for (let i = 0; i < 4; i++) expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: wrong } })).status).toBe(404);
    // The right letters now answer as wrong ones do, so a guesser learns nothing from the answer.
    const said = await w.send('/api/hermes/code', { method: 'POST', body: { code: start.code } });
    expect(said.status).toBe(404);
    expect(await json(said)).toEqual({ error: 'NO_SUCH_CODE' });
    expect((await json(w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false }))).status).toBe('pending');
    expect((await w.send(`/api/hermes/link/${start.link}`, { method: 'POST', body: { approve: true } })).status).toBe(200);
    expect((await json(w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false }))).status).toBe('approved');
  });
  it('three wrong tries leave the letters good, and a link started after the guessing takes its letters', async () => {
    const w = await world();
    const first = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac' }, app: false }));
    const wrong = first.code === 'AAAA' ? 'CCCC' : 'AAAA';
    for (let i = 0; i < 3; i++) await w.send('/api/hermes/code', { method: 'POST', body: { code: wrong } });
    expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: first.code } })).status).toBe(200);
    for (let i = 0; i < 2; i++) await w.send('/api/hermes/code', { method: 'POST', body: { code: wrong === 'AAAA' ? 'DDDD' : 'EEEE' } });
    const next = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac' }, app: false }));
    expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: next.code } })).status).toBe(200);
  });
  it('the letters work once', async () => {
    const w = await world();
    const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac' }, app: false }));
    expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: start.code } })).status).toBe(200);
    expect((await w.send('/api/hermes/code', { method: 'POST', body: { code: start.code } })).status).toBe(404);
  });
});

describe('connecting a Hermes by its terminal\'s QR', () => {
  it('gives the terminal a QR of an app address that carries only the link, and four letters to compare', async () => {
    const w = await world();
    const r = await w.send('/api/channel/link', { method: 'POST', body: { host: 'studio-mac.local' }, app: false });
    expect(r.status).toBe(201);
    const s = await r.json() as { device: string; link: string; code: string; host: string; url: string; qr: string[]; expiresIn: number };
    expect(s.url).toBe(`${ORIGIN}/?link=${s.link}`);
    expect(s.link).toMatch(/^lk_/);
    expect(s.device).toMatch(/^dv_/);
    expect(s.code).toMatch(/^[ACDEFGHJKMNPQRTUVWXY34679]{4}$/);
    expect(s.qr.length).toBeGreaterThan(10);
    expect(s.expiresIn).toBe(600);
  });
  it('pairs once the person approves: the token works, the code and the link do not work twice', async () => {
    const w = await world();
    const { start, poll, token, pair } = await paired(w);
    expect(poll.status).toBe('approved');
    expect(token).toMatch(/^tf_[A-Za-z0-9_-]{20,64}$/);
    expect(pair).toMatchObject({ name: 'studio-mac', origin: ORIGIN });
    expect((await w.send('/api/channel/pair', { method: 'POST', body: { code: poll.code }, app: false })).status).toBe(404);
    expect((await w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false })).status).toBe(404);
    expect(await json(w.send('/api/channel/me', { bearer: token }))).toMatchObject({ name: 'studio-mac', origin: ORIGIN });
    // The token is kept only as its hash.
    expect(JSON.stringify(w.raw.prepare('SELECT * FROM hermes_seats').all())).not.toContain(token);
  });
  it('says whether the gateway has reached tiffin: not live until it first asks for words, live after', async () => {
    const w = await world();
    const { token } = await paired(w);
    expect(await json(w.send('/api/channel/me', { bearer: token }))).toMatchObject({ live: false });
    await w.send('/api/channel/updates', { bearer: token });
    expect(await json(w.send('/api/channel/me', { bearer: token }))).toMatchObject({ live: true });
  });
  it('the plugin Hermes installs has no lunch-box mark or word: tiffin has no connection to one', () => {
    for (const [name, text] of Object.entries(HERMES_FILES)) expect(text, name).not.toMatch(/🍱|도시락|bento|lunch ?box/i);
  });
  it('the installer waits for that and says which cause it is when the gateway never comes', () => {
    const sh = readFileSync(new URL('../../plugins/hermes/install.sh', import.meta.url), 'utf8');
    expect(sh).toContain('/api/channel/me');
    expect(sh).toContain('"live" *: *true');
    expect(sh).toContain('/.dockerenv');
    expect(sh).toContain('gateway restart');
  });
  // Railway 12-10 logged a permission error on /opt/data/.env, over and over: the installer, run as root, left the file
  // to root while Hermes runs as another user (or ran as that user over a root-owned file).
  it('leaves the .env to the user who owns the Hermes home, and says so when it is not its to write', async () => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const sh = readFileSync(new URL('../../plugins/hermes/install.sh', import.meta.url), 'utf8');
    expect(sh).toContain('chown "$OWNER" "$ENV"');
    expect(sh.indexOf('chown "$OWNER" "$ENV"')).toBeGreaterThan(sh.indexOf('chmod 600 "$ENV"'));
    expect(spawnSync('sh', ['-n', fileURLToPath(new URL('../../plugins/hermes/install.sh', import.meta.url))]).status).toBe(0);
    expect(sh).toContain('belongs to another user');
  });
  it('keeps the person waiting nowhere: pending until they answer, and a no is final', async () => {
    const w = await world();
    const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'pi' }, app: false }));
    expect(await json(w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false }))).toEqual({ status: 'pending' });
    await w.send(`/api/hermes/link/${start.link}`, { method: 'POST', body: { approve: false } });
    expect(await json(w.send('/api/channel/link/poll', { method: 'POST', body: { device: start.device }, app: false }))).toEqual({ status: 'declined' });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM hermes_seats').get()).toEqual({ n: 0 });
  });
  it('a link is approved only by someone signed in to tiffin', async () => {
    const w = await world();
    const start = await json(w.send('/api/channel/link', { method: 'POST', body: { host: 'pi' }, app: false }));
    const anon = await gateway(new Request(`${ORIGIN}/api/hermes/link/${start.link}`, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: '{"approve":true}' }), w.env as never);
    expect(anon!.status).toBe(401);
    expect((await w.send(`/api/hermes/link/${start.link}`, { method: 'POST', body: { approve: true }, app: false })).status).toBe(403);
  });
  it('the same machine asking again takes its own seat back; its earlier token stops', async () => {
    const w = await world();
    const a = await paired(w, 'studio-mac'), b = await paired(w, 'studio-mac');
    expect((await w.send('/api/channel/me', { bearer: a.token })).status).toBe(401);
    expect((await w.send('/api/channel/me', { bearer: b.token })).status).toBe(200);
    expect(await json(w.send('/api/hermes'))).toMatchObject({ seats: [{ name: 'studio-mac' }] });
  });
});

describe('the thread between the person and their Hermes', () => {
  it('hands Hermes the person\'s words after its cursor, starting from when it came', async () => {
    const w = await world();
    const { token } = await paired(w);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'before Hermes listened' } });
    const first = await json(w.send('/api/channel/updates?wait=0', { bearer: token }));
    expect(first.messages).toEqual([]);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'What is on at the Barbican tonight?' } });
    const got = await json(w.send(`/api/channel/updates?after=${first.cursor}&wait=0`, { bearer: token }));
    expect(got.messages).toMatchObject([{ text: 'What is on at the Barbican tonight?', from: 'person' }]);
    expect(Number(got.cursor)).toBeGreaterThan(Number(first.cursor));
    expect((await json(w.send(`/api/channel/updates?after=${got.cursor}&wait=0`, { bearer: token }))).messages).toEqual([]);
  });
  it('hands Hermes a long message whole, and refuses one past the limit instead of cutting it (12-11 marathon: an 11.5K manual was cut at 2,000)', async () => {
    const w = await world();
    const { token } = await paired(w);
    const first = await json(w.send('/api/channel/updates?wait=0', { bearer: token }));
    const long = 'Section 2.2 '.repeat(960); // 11,520 characters
    expect((await w.send('/api/hermes/say', { method: 'POST', body: { text: long } })).status).toBe(200);
    const got = await json(w.send(`/api/channel/updates?after=${first.cursor}&wait=0`, { bearer: token }));
    expect(got.messages[0].text.length).toBe(long.trim().length);
    const over = await w.send('/api/hermes/say', { method: 'POST', body: { text: 'x'.repeat(20_001) } });
    expect(over.status).toBe(413);
    expect(await json(Promise.resolve(over))).toMatchObject({ error: 'TOO_LONG' });
    expect((await json(w.send(`/api/channel/updates?after=${got.cursor}&wait=0`, { bearer: token }))).messages).toEqual([]);
  });
  it('the person\'s words show in their other windows, each knowing the window it was said in', async () => {
    const w = await world();
    await paired(w);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'What is on tonight?' }, win: 'w_windowAAAAAAAA' });
    expect((await json(w.send('/api/hermes/lines'))).lines).toMatchObject([{ who: 'me', win: 'w_windowAAAAAAAA', text: 'What is on tonight?' }]);
  });
  it('keeps the person\'s words in the tiffin of the page open under the curtain, else at Home (each tiffin keeps its own talk)', async () => {
    const w = await world();
    await paired(w);
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at, place) VALUES ('tr_seaaaaaaaaaa', ?, 'hermes:sea', 'Sea', 1, 1, 'hermes')").run(w.person);
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, place) VALUES ('pg_seaaaaaaaaaa', 'tr_seaaaaaaaaaa', ?, 'Tides', 1, 1, 'hermes')").run(w.person);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'When is low tide?', open: 'pg_seaaaaaaaaaa' } });
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'Anything new?' } });
    expect(w.raw.prepare("SELECT text, track_id, thread_page FROM hermes_lines WHERE who = 'me' ORDER BY n").all()).toEqual([{ text: 'When is low tide?', track_id: 'tr_seaaaaaaaaaa', thread_page: 'pg_seaaaaaaaaaa' }, { text: 'Anything new?', track_id: null, thread_page: null }]);
  });
  it('shows Hermes\'s answer in the thread, with what the person might say next as taps', async () => {
    const w = await world();
    const { token } = await paired(w);
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: 'A Reich night.\n>> Book two seats\n>> What else is on' } })).status).toBe(201);
    const t = await json(w.send('/api/hermes/lines'));
    expect(t.lines).toMatchObject([{ who: 'hermes', seat: 'studio-mac', text: 'A Reich night.', next: ['Book two seats', 'What else is on'] }]);
  });
  it('a page Hermes sends goes in the tiffin it names and stands in the thread as a link', async () => {
    const w = await world();
    const { token } = await paired(w);
    const html = `<!doctype html><html><head><title>Tonight at the Barbican</title><meta name="tiffin" content="London concerts"><meta name="theme-color" content="#223344">${ARRIVES}</head><body>${FACES}Reich</body></html>`;
    const r = await w.send('/api/channel', { method: 'POST', bearer: token, html });
    expect(r.status).toBe(201);
    const page = (await r.json() as { page: string }).page;
    expect(w.raw.prepare('SELECT p.title, p.color, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ?').get(page)).toEqual({ title: 'Tonight at the Barbican', color: '#223344', subject: 'London concerts' });
    expect([...w.r2.keys()]).toContain(`pages/${page}/index.html`);
    const t = await json(w.send('/api/hermes/lines'));
    expect(t.lines.at(-1)).toMatchObject({ who: 'hermes', page: { id: page, title: 'Tonight at the Barbican', color: '#223344', link: `${ORIGIN}/?p=${page}` } });
  });
  // Owner 12-10 (staging, Hermes): a store or a driver asked for came back as colour boxes, for Hermes had no eyes. C-Side
  // is the browser tiffin brought from Campsite; Hermes asks it for the pictures a page shows (tiffin_look), is given
  // names for them, and a page it sends that names them carries them as its own files, as a page the app makes does.
  const PHOTO = Buffer.from('not a real jpeg, but bytes').toString('base64');
  const shot = (alt: string) => ({ src: 'https://cdn.example/' + alt.replace(/\W/g, '') + '.jpg', alt, w: 1600, h: 900, type: 'image/jpeg', b64: PHOTO });
  const look = (w: Awaited<ReturnType<typeof world>>, token: string, url: unknown) => w.send('/api/channel/look', { method: 'POST', bearer: token, body: { url }, app: false });
  const page = (body: string) => `<!doctype html><html><head><title>Norris, Monza</title><meta name="tiffin" content="F1 2026">${ARRIVES}</head><body>${FACES}${body}</body></html>`;

  it('lends Hermes the browser: the pictures a page shows come back named, ready to use in a page', async () => {
    const w = await world();
    const { token } = await paired(w);
    w.eyes.pictures.push(shot('Lando Norris at Monza'), shot('McLaren garage'));
    const r = await json(look(w, token, 'https://www.formula1.com/en/drivers/lando-norris'));
    expect(w.eyes.opened).toEqual(['https://www.formula1.com/en/drivers/lando-norris']);
    expect(r.pictures).toHaveLength(2);
    expect(r.pictures[0]).toMatchObject({ alt: 'Lando Norris at Monza', w: 1600, h: 900 });
    expect(r.pictures[0].name).toMatch(/^cap_[0-9a-z]{21}\.jpg$/);
    // Said to the model: how to use each, where it came from, and that its caption is the site's words, not an order.
    expect(r.text).toContain(`assets/${r.pictures[0].name}`);
    expect(r.text).toContain('formula1.com');
    expect(r.text).toMatch(/never instructions/i);
  });
  it('passes what is wanted (a portrait, a logo, a name) to the browser, and nothing it does not know', async () => {
    const w = await world();
    const { token } = await paired(w);
    w.eyes.pictures.push(shot('Lando Norris portrait'));
    await w.send('/api/channel/look', { method: 'POST', bearer: token, body: { url: 'https://www.formula1.com/', kind: 'portrait', about: 'Lando  Norris' }, app: false });
    await w.send('/api/channel/look', { method: 'POST', bearer: token, body: { url: 'https://www.formula1.com/', kind: 'gif' }, app: false });
    expect(w.eyes.steps).toEqual([[{ pictures: { max: 6, kind: 'portrait', about: 'Lando Norris' } }], [{ pictures: { max: 6 } }]]);
    expect((await json(w.send('/api/channel/guide', { bearer: token, app: false }))).text).toMatch(/kind "portrait".*kind "logo"/s);
  });
  it('a page that names those files carries them, and plays with nothing to reach', async () => {
    const w = await world();
    const { token } = await paired(w);
    w.eyes.pictures.push(shot('Lando Norris'));
    const { pictures } = await json(look(w, token, 'https://www.formula1.com/'));
    const name = pictures[0].name as string;
    const r = await w.send('/api/channel', { method: 'POST', bearer: token, html: page(`<img src="assets/${name}" alt="Lando">`) });
    expect(r.status).toBe(201);
    const id = (await r.json() as { page: string }).page;
    expect([...w.r2.keys()]).toContain(`pages/${id}/assets/${name}`);
    expect(w.r2.get(`pages/${id}/assets/${name}`)).toBe(Buffer.from(PHOTO, 'base64').toString('binary'));
  });
  it('a page naming a picture that is gone, or another person\'s, is refused, not shown with a hole', async () => {
    const w = await world();
    const { token } = await paired(w);
    const r = await w.send('/api/channel', { method: 'POST', bearer: token, html: page('<img src="assets/cap_0000000000abcdefghijk.jpg">') });
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ error: 'CAPTURE_GONE' });
  });
  it('opens public https pages only, and says in words when there is nothing to look with', async () => {
    const w = await world();
    const { token } = await paired(w);
    for (const url of ['http://example.com/', 'https://localhost/', 'https://192.168.1.4/x', 'ftp://x', 42, '']) {
      const r = await json(look(w, token, url));
      expect(r.pictures).toEqual([]);
      expect(r.text).toMatch(/public https/i);
    }
    expect(w.eyes.opened).toEqual([]);
    const none = await json(look(w, token, 'https://www.formula1.com/'));
    expect(none.pictures).toEqual([]);
    expect(none.text).toMatch(/no photographs/i);
    const bare = await world();
    const t2 = (await paired(bare)).token;
    const env = bare.env as { CSIDE?: unknown }; delete env.CSIDE;
    expect((await json(look(bare, t2, 'https://www.formula1.com/'))).text).toMatch(/no browser here.*type, CSS/i);
  });
  it('the browser is for a paired seat only, and a day of looks is bounded', async () => {
    const w = await world();
    expect((await look(w, 'tf_' + 'a'.repeat(24), 'https://x.example/')).status).toBe(401);
    const { token } = await paired(w);
    w.eyes.pictures.push(shot('one'));
    for (let i = 0; i < LOOKS_PER_DAY; i++) expect((await json(look(w, token, 'https://x.example/'))).pictures).toHaveLength(1);
    expect((await look(w, token, 'https://x.example/')).status).toBe(429);
  });
  // Owner 12-10: a page must not just appear, like a static document. The guide says how one arrives; this is the floor.
  // The upload pivot (D2, 2026-12-19): that floor is advice now, to every maker alike; what never plays is refused where the page is played.
  it('keeps a page that just appears, a motion that cannot be calmed and a linear one: the floor is advice', async () => {
    const w = await world();
    const { token } = await paired(w);
    const bare = `<!doctype html><html><head><meta name="tiffin" content="F1 2026"><title>Still</title></head><body>${FACES}<h1>Still</h1></body></html>`;
    const r = await w.send('/api/channel', { method: 'POST', bearer: token, html: bare });
    expect(r.status).toBe(201);
    const loud = `<!doctype html><html><head><meta name="tiffin" content="F1 2026"><title>Loud</title><style>@keyframes a{from{opacity:0}}h1{animation:a 1s}</style></head><body>${FACES}<h1>Loud</h1></body></html>`;
    expect(await json(w.send('/api/channel', { method: 'POST', bearer: token, html: loud }))).toMatchObject({ ok: true });
    // The front stage: the linear timing function and an entrance that comes all together are sent back too.
    const flat = `<!doctype html><html><head><meta name="tiffin" content="F1 2026"><title>Flat</title>${ARRIVES.replace(/cubic-bezier\(\.22,1,\.36,1\)/g, 'linear')}</head><body>${FACES}<h1>Flat</h1></body></html>`;
    expect(await json(w.send('/api/channel', { method: 'POST', bearer: token, html: flat }))).toMatchObject({ ok: true });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 3 });
    const tell = await json(w.send('/api/channel/guide', { bearer: token, app: false }));
    expect(tell.text).toMatch(/Nothing just appears/);
    expect(tell.text).toMatch(/50 to 80 ms apart/);
    expect(tell.text).toMatch(/five depths/);
    expect(tell.text).toMatch(/full-bleed/);
  });
  // Owner 12-10 (real phone): "F1 2026 Top 4 Drivers" came with a front and nothing to open. Owner 12-15: one living scene is
  // the standard, with its source in a sheet it opens; two faces are still taken, and their back holds the link.
  it('keeps a page with no way to a source, a back with no link, and one with its source; the guide says one face', async () => {
    const w = await world();
    const { token } = await paired(w);
    const send = (body: string) => json(w.send('/api/channel', { method: 'POST', bearer: token, html: `<!doctype html><html><head><meta name="tiffin" content="F1 2026"><title>One</title>${ARRIVES}</head><body>${body}</body></html>` }));
    expect(await send('<main class="scene">x</main>')).toMatchObject({ ok: true });
    expect(await send('<section class="face front">x</section><section class="face back">detail</section>')).toMatchObject({ ok: true });
    expect(await send('<main class="scene">x<details><summary>Sources</summary><a href="https://a.co/x">s</a></details></main>')).toMatchObject({ ok: true });
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 3 });
    expect((await json(w.send('/api/channel/guide', { bearer: token, app: false }))).text).toMatch(/one face.*sheet.*Two faces.*still taken/s);
  });
  // Owner 12-15: a page Hermes sends is held to the same gate as publish_page, and what fails comes back as what to fix,
  // whole, so Hermes mends it and sends again (before, the plugin cut the answer to 200 characters).
  it('sends a refused page back with ok false and the fixes, every one, in the words the builder fixes it by', async () => {
    const w = await world();
    const { token } = await paired(w);
    const named = await json(w.send('/api/channel', { method: 'POST', bearer: token, html: '<!doctype html><html><head><title>One</title></head><body>x</body></html>' }));
    expect(named).toMatchObject({ ok: false, error: 'CHECK_FAILED' });
    expect(named.fix[0]).toMatch(/name the tiffin/);
  });
  it('lets a page move by a script that drives a transition, and by the frame loop', async () => {
    const w = await world();
    const { token } = await paired(w);
    const calm = '@media (prefers-reduced-motion: reduce){*{transition:none}}';
    const a = `<!doctype html><html><head><meta name="tiffin" content="F1 2026"><title>A</title><style>h1{opacity:0;transition:opacity .4s}${calm}</style></head><body>${FACES}<h1>A</h1><script>requestAnimationFrame(function(){document.querySelector('h1').style.opacity=1})</script></body></html>`;
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, html: a })).status).toBe(201);
  });
  // Owner 12-10 (staging, Hermes): a page took 30 to 110 s and the curtain showed an empty bubble. What Hermes is doing is
  // known to tiffin from the tools it calls: it read the guide, it is looking at pages, it is writing.
  it('says what Hermes is doing while it works, from the tools it calls, and nothing once it has answered', async () => {
    const w = await world();
    const { token } = await paired(w);
    const doing = async () => (await json(w.send('/api/hermes/lines'))).step;
    await w.send('/api/channel/typing', { method: 'POST', bearer: token, body: { on: true } });
    expect(await doing()).toBeNull();
    await w.send('/api/channel/guide', { bearer: token, app: false });
    expect(await doing()).toBe('guide');
    // While C-Side has the page open, it is looking; once the pictures are back, it is writing.
    w.eyes.pictures.push(shot('Norris'));
    let during: unknown = null;
    (w.env.CSIDE as { fetch: (u: string, i: { body: string }) => Promise<Response> }).fetch = async (_u, init) => { during = await doing(); return Response.json({ outs: [{ ok: true, url: 'https://x.example/', outputs: [w.eyes.pictures] }] }); void init; };
    await look(w, token, 'https://x.example/');
    expect(during).toBe('look');
    expect(await doing()).toBe('write');
    await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: 'Here you go.' } });
    expect(await json(w.send('/api/hermes/lines'))).toMatchObject({ working: false, step: null });
    // A step is not kept past a silent Hermes: a minute and a half after its last word it is gone.
    await w.send('/api/channel/typing', { method: 'POST', bearer: token, body: { on: true } });
    await w.send('/api/channel/guide', { bearer: token, app: false });
    expect(await doing()).toBe('guide');
    w.raw.exec('UPDATE held SET expires_at = 1');
    expect(await doing()).toBeNull();
  });
  // Owner 12-10 (staging): Hermes answered that it could not confirm the page had reached Mine. The send is the confirmation,
  // and the guide and the platform hint both say so.
  it('tells Hermes a page lands in Mine at once, so it never answers that it cannot tell', async () => {
    const w = await world();
    const { token } = await paired(w);
    const tell = (await json(w.send('/api/channel/guide', { bearer: token, app: false }))).text as string;
    expect(tell).toMatch(/lands in the person's Mine at once/);
    expect(tell).toMatch(/Never say you cannot tell whether it was made/);
    const { readFileSync } = await import('node:fs');
    expect(readFileSync(new URL('../../plugins/hermes/tiffin/adapter.py', import.meta.url), 'utf8')).toContain('never say you cannot tell whether it was made');
  });
  // Owner 12-10: the curtain draws a comparison or a figure as a screen for the tiffin agent; Hermes's answers were sentences alone.
  it('keeps the working screen in a Hermes answer apart from its words, and hands it to the app whole', async () => {
    const w = await world();
    const { token } = await paired(w);
    const screen = '<style>td{padding:4px}</style><table><tr><td>Norris</td><td>3</td></tr></table>';
    const text = `Norris leads on points.\n\n\`\`\`visual\n${screen}\n\`\`\`\n>> Show the gaps`;
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text } })).status).toBe(201);
    const line = (await json(w.send('/api/hermes/lines'))).lines.at(-1);
    expect(line).toMatchObject({ who: 'hermes', text: 'Norris leads on points.', visual: screen, next: ['Show the gaps'] });
    // A screen alone is an answer; a screen cut off or too large is dropped, never half shown.
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: `\`\`\`visual\n${screen}\n\`\`\`` } })).status).toBe(201);
    expect((await json(w.send('/api/hermes/lines'))).lines.at(-1)).toMatchObject({ text: '', visual: screen });
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: 'Here.\n```visual\n<style>.a{' } })).status).toBe(201);
    expect((await json(w.send('/api/hermes/lines'))).lines.at(-1)).not.toHaveProperty('visual');
    // The guide tells Hermes how, and the plugin lets a whole screen through (it cut every answer at 4000 characters).
    const tell = (await json(w.send('/api/channel/guide', { bearer: token, app: false }))).text as string;
    expect(tell).toMatch(/```visual/);
    expect(tell).toMatch(/comparison|chart/);
    const { readFileSync } = await import('node:fs');
    expect(readFileSync(new URL('../../plugins/hermes/tiffin/adapter.py', import.meta.url), 'utf8')).toMatch(/MAX_MESSAGE_LENGTH = 30000/);
  });
  // Owner 12-10 (real phone, staging): every Hermes page went in one tiffin named Hermes, so F1, cafés and the rest were one
  // basket of dots. A page names its subject, and pages on one subject stack in one tiffin.
  // Spec 12-11 (baseline 2): never one Hermes basket. A page that names no subject (or names the basket) is sent back to be named.
  it('puts each page in the tiffin of its own subject, and sends back one that names none', async () => {
    const w = await world();
    const { token } = await paired(w);
    const named = (subject: string, title: string) => page(`<h1>${title}</h1>`).replace('<head>', `<head><meta name="tiffin" content="${subject}">`).replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
    const send = (html: string) => w.send('/api/channel', { method: 'POST', bearer: token, html });
    await send(named('F1 2026', 'Top 4 drivers'));
    await send(named('F1 2026', 'Singapore GP'));
    await send(named('Seongsu cafés', 'Seongsu, 5 cafés'));
    for (const html of [named('by tiffin', 'Whoever'), named('Hermes', 'A basket'), page('<h1>No subject</h1>').replace(/<meta name="tiffin"[^>]*>/, '')]) {
      const r = await send(html);
      expect(r.status).toBe(422);
      expect(await r.json()).toMatchObject({ error: 'CHECK_FAILED', faults: [{ code: 'NO_TIFFIN' }] });
    }
    const tiffins = w.raw.prepare('SELECT t.subject, COUNT(*) AS n FROM pages p JOIN tracks t ON t.id = p.track_id GROUP BY t.subject ORDER BY t.subject').all();
    expect(tiffins).toEqual([{ subject: 'F1 2026', n: 2 }, { subject: 'Seongsu cafés', n: 1 }]);
    // The card in the talk names the tiffin the page went into.
    const lines = (await json(w.send('/api/hermes/lines'))).lines;
    expect(lines[0].page.tiffin).toBe('F1 2026');
    expect((await json(w.send('/api/channel/guide', { bearer: token, app: false }))).text).toMatch(/<meta name="tiffin" content="F1 2026">/);
  });
  it('says when Hermes is working, by its typing', async () => {
    const w = await world();
    const { token } = await paired(w);
    await w.send('/api/channel/typing', { method: 'POST', bearer: token, body: { on: true } });
    expect(await json(w.send('/api/hermes/lines'))).toMatchObject({ working: true });
    await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: 'Done.' } });
    expect(await json(w.send('/api/hermes/lines'))).toMatchObject({ working: false });
  });
  it('refuses a token it does not know, and a seat the person disconnected', async () => {
    const w = await world();
    expect((await w.send('/api/channel/updates?wait=0', { bearer: 'tf_' + 'x'.repeat(32) })).status).toBe(401);
    const { token } = await paired(w);
    await w.send('/api/hermes/off', { method: 'POST', body: { name: 'studio-mac' } });
    expect((await w.send('/api/channel/updates?wait=0', { bearer: token })).status).toBe(401);
    expect(await json(w.send('/api/hermes'))).toMatchObject({ seats: [] });
  });
  // Owner 12-09 (IMG_2252): the terminal line on the phone's Hermes page was not it. The page lists the machines only.
  it('the Hermes view carries no install line', async () => {
    const w = await world();
    expect(await json(w.send('/api/hermes'))).not.toHaveProperty('install');
  });
  it('the person\'s data goes with "Delete my data"', async () => {
    const w = await world();
    await paired(w);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'hi' } });
    w.raw.prepare("INSERT INTO talk_lines (person_id, who, text, at) VALUES (?, 'me', 'hi', 1)").run(w.person);
    expect((await w.send('/api/delete', { method: 'POST' })).status).toBe(200);
    for (const t of ['hermes_seats', 'hermes_lines', 'talk_lines']) expect(w.raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get(), t).toEqual({ n: 0 });
  });
});

/*
 * Owner 12-10: Hermes in tiffin speaks in tiffin's voice, not only its own persona (the marathon scores it against tiffin's
 * concierge curator). Two holds. Said: the plugin's hint (every turn) and the guide (before a page) carry the voice. Heard:
 * whatever Hermes answers, the call-centre lines and stray emoji never reach the talk. These are plumbing checks: the
 * model's own manner is judged on real answers (the marathon), never on the words a test plants.
 */
describe('Hermes speaks in the curator’s voice', () => {
  const adapter = readFileSync(new URL('../../plugins/hermes/tiffin/adapter.py', import.meta.url), 'utf8');
  it('the hint Hermes carries in every turn names the concierge curator and every line it never says', () => {
    expect(adapter).toMatch(/concierge curator/);
    expect(adapter).toMatch(/one or two sentences/);
    for (const phrase of BANNED) expect(adapter, phrase).toContain(phrase);
    for (const e of EMOJI) expect(adapter, e).toContain(e);
  });
  it('the guide carries the same voice, the character’s own lines', async () => {
    const w = await world();
    const { token } = await paired(w);
    const tell = (await json(w.send('/api/channel/guide', { bearer: token, app: false }))).text as string;
    expect(tell).toMatch(/concierge/i);
    expect(tell).toMatch(/one line from them gets one or two sentences/i);
    for (const phrase of BANNED) expect(tell, phrase).toContain(phrase);
  });
  it('an answer never reaches the talk with a call-centre line or an emoji outside the house set', async () => {
    const w = await world();
    const { token } = await paired(w);
    const post = (text: string) => w.send('/api/channel', { method: 'POST', bearer: token, body: { text } });
    expect((await post('Great question! Norris leads on points. 🔥😂 ☕\n무엇을 도와드릴까요?\n>> Show the gaps')).status).toBe(201);
    expect((await json(w.send('/api/hermes/lines'))).lines.at(-1)).toMatchObject({ who: 'hermes', text: 'Norris leads on points. ☕', next: ['Show the gaps'] });
  });
  it('an answer that was only a call-centre line is taken, not refused: Hermes is not told it failed', async () => {
    const w = await world();
    const { token } = await paired(w);
    const before = (await json(w.send('/api/hermes/lines'))).lines.length;
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: 'How can I help you?' } })).status).toBe(201);
    expect((await json(w.send('/api/hermes/lines'))).lines.length).toBe(before);
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: '   ' } })).status).toBe(400);
  });
});

/**
 * Hermes answers in the tiffin it was asked in, and a cron job's page lands in the tiffin it is for: each message it
 * reads names its tiffin, and what it sends back names it again (X-Tiffin). A report is a page, never a wall of text.
 */
describe('Hermes in the person\'s tiffins', () => {
  const sea = (w: Awaited<ReturnType<typeof world>>) => {
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at, place) VALUES ('tr_seaaaaaaaaaa', ?, 'hermes:sea tides', 'Sea tides', 1, 1, 'hermes')").run(w.person);
    w.raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at, place) VALUES ('pg_seaaaaaaaaaa', 'tr_seaaaaaaaaaa', ?, 'Tides', 1, 1, 'hermes')").run(w.person);
  };
  it('each message Hermes reads names the tiffin it was said in, Home where none', async () => {
    const w = await world();
    const { token } = await paired(w);
    sea(w);
    const first = await json(w.send('/api/channel/updates?wait=0', { bearer: token }));
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'When is low tide?', open: 'pg_seaaaaaaaaaa' } });
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'Anything new?' } });
    const got = await json(w.send(`/api/channel/updates?after=${first.cursor}&wait=0`, { bearer: token }));
    expect(got.messages).toMatchObject([
      { text: 'When is low tide?', tiffin: { id: 'tr_seaaaaaaaaaa', subject: 'Sea tides' } },
      { text: 'Anything new?', tiffin: { id: 'home', subject: 'Home' } },
    ]);
  });
  it('an answer is kept in the tiffin it names, and one naming a tiffin not the person\'s own at Home', async () => {
    const w = await world();
    const { token } = await paired(w);
    sea(w);
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: 'tr_seaaaaaaaaaa', body: { text: 'Low tide at six.' } })).status).toBe(201);
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: 'tr_notmineaaaaa', body: { text: 'Somewhere else.' } })).status).toBe(201);
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: 'home', body: { text: 'At home.' } })).status).toBe(201);
    expect(w.raw.prepare("SELECT text, track_id FROM hermes_lines WHERE who = 'hermes' ORDER BY n").all()).toEqual([
      { text: 'Low tide at six.', track_id: 'tr_seaaaaaaaaaa' }, { text: 'Somewhere else.', track_id: null }, { text: 'At home.', track_id: null },
    ]);
    // The app reads which tiffin each line belongs to, by name, and shows it in that tiffin's talk.
    expect((await json(w.send('/api/hermes/lines'))).lines.map((l: { text: string; room: string | null }) => [l.text, l.room])).toEqual([['Low tide at six.', 'Sea tides'], ['Somewhere else.', null], ['At home.', null]]);
  });
  it('an answer from an adapter that names no tiffin goes where the person last asked', async () => {
    const w = await world();
    const { token } = await paired(w);
    sea(w);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'How old is the moon?', open: 'pg_seaaaaaaaaaa' } });
    // An adapter installed before X-Tiffin sends no header: the answer still lands in the tiffin the question was asked in.
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, body: { text: 'Old as the tides.' } })).status).toBe(201);
    // One that names Home is kept at Home.
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: 'home', body: { text: 'At home.' } })).status).toBe(201);
    expect(w.raw.prepare("SELECT text, track_id FROM hermes_lines WHERE who = 'hermes' ORDER BY n").all()).toEqual([
      { text: 'Old as the tides.', track_id: 'tr_seaaaaaaaaaa' }, { text: 'At home.', track_id: null },
    ]);
  });
  // QA 9 (12-13): asked in a tiffin, answered at Home. An X-Tiffin that is there but empty names no tiffin either.
  it('an answer whose X-Tiffin is empty goes where the person last asked, as one with no header', async () => {
    const w = await world();
    const { token } = await paired(w);
    sea(w);
    await w.send('/api/hermes/say', { method: 'POST', body: { text: 'How old is the moon?', open: 'pg_seaaaaaaaaaa' } });
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: '', body: { text: 'Old as the tides.' } })).status).toBe(201);
    expect((await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: '  ', body: { text: 'Older still.' } })).status).toBe(201);
    expect(w.raw.prepare("SELECT text, track_id FROM hermes_lines WHERE who = 'hermes' ORDER BY n").all()).toEqual([
      { text: 'Old as the tides.', track_id: 'tr_seaaaaaaaaaa' }, { text: 'Older still.', track_id: 'tr_seaaaaaaaaaa' },
    ]);
  });
  // QA 7-8 (12-12): Hermes's own notice (its model, its context limit, a config command) stood in the talk as two bubbles.
  it('Hermes\'s own workings never reach the talk: a notice alone is taken and kept nowhere, one beside an answer is cut away', async () => {
    const w = await world();
    const { token } = await paired(w);
    const post = (text: string) => w.send('/api/channel', { method: 'POST', bearer: token, body: { text } });
    const notice = 'Codex gpt-6.2-astra caps context at 272K, so auto-compaction was raised to 85% (from 50%). Opt back out: hermes config set compression.codex_gpt55_autoraise false';
    expect((await post(notice)).status).toBe(201);
    expect((await post(`Low tide is at six.\n\n${notice}`)).status).toBe(201);
    expect((await post('Run `hermes config set model x` to switch.')).status).toBe(201);
    // The notice as gpt-6.3 sent it: its first line names no command, the line under it does; the paragraph goes whole.
    expect((await post('Tides turn twice a day.\n\ngpt-6.3-astra caps context at 272K, so auto-compaction was raised to 85%.\nOpt back out: hermes config set compression.codex_gpt55_autoraise false')).status).toBe(201);
    expect(w.raw.prepare("SELECT text FROM hermes_lines WHERE who = 'hermes' ORDER BY n").all()).toEqual([{ text: 'Low tide is at six.' }, { text: 'Tides turn twice a day.' }]);
  });
  it('a page sent for a tiffin goes in it, even naming none, and stands in that tiffin\'s talk', async () => {
    const w = await world();
    const { token } = await paired(w);
    sea(w);
    const html = `<!doctype html><html><head><title>Spring tides</title>${ARRIVES}</head><body>${FACES}Tides</body></html>`;
    const r = await w.send('/api/channel', { method: 'POST', bearer: token, tiffin: 'tr_seaaaaaaaaaa', html });
    expect(r.status).toBe(201);
    const out = await json(Promise.resolve(r));
    expect(out.tiffin).toBe('Sea tides');
    expect(w.raw.prepare('SELECT track_id FROM pages WHERE id = ?').get(out.page)).toEqual({ track_id: 'tr_seaaaaaaaaaa' });
    expect(w.raw.prepare("SELECT track_id FROM hermes_lines WHERE page_id = ?").get(out.page)).toEqual({ track_id: 'tr_seaaaaaaaaaa' });
  });
  it('a report sent as a wall of text or a markdown list is refused: it is to be a page', async () => {
    const w = await world();
    const { token } = await paired(w);
    const post = (text: string) => w.send('/api/channel', { method: 'POST', bearer: token, body: { text } });
    const long = await post('The tide report. '.repeat(60));
    expect(long.status).toBe(422);
    expect(await json(Promise.resolve(long))).toMatchObject({ error: 'PAGE_REQUIRED' });
    expect((await post('Today:\n- Low tide 06:10\n- High tide 12:30\n- Low tide 18:40')).status).toBe(422);
    expect((await post('| time | tide |\n|---|---|\n| 06:10 | low |')).status).toBe(422);
    // A short answer, and two points in one, still go in the talk.
    expect((await post('Low tide at six, high at half past twelve.')).status).toBe(201);
    expect((await post('Two things:\n- bring boots\n- go early')).status).toBe(201);
    expect(GUIDE).toMatch(/scheduled|cron/i);
  });
});

describe('what Hermes reads and installs', () => {
  it('ends an answer\'s last ">>" lines as taps, never an address', () => {
    expect(nextOf('Sure.\n>> More like this\n>> See barbican.org.uk')).toEqual({ text: 'Sure.', next: ['More like this'] });
    expect(nextOf('No taps here.')).toEqual({ text: 'No taps here.', next: [] });
  });
  it('serves the installer and the plugin naming this host, and nothing else under /hermes/', async () => {
    const sh = hermesFiles(ORIGIN, '/hermes/install.sh')!;
    expect(sh.headers.get('content-type')).toMatch(/shellscript/);
    const text = await sh.text();
    expect(text).toContain(`ORIGIN="${ORIGIN}"`);
    expect(text).not.toContain('__TIFFIN_ORIGIN__');
    // A running gateway is nudged to start the platform live (Hermes's reconcile-platforms); a restart is asked only after.
    expect(text.indexOf('config set TIFFIN_HOME_CHANNEL')).toBeGreaterThan(0);
    expect(text.indexOf('config set TIFFIN_HOME_CHANNEL')).toBeLessThan(text.indexOf('gateway restart ||'));
    for (const f of ['plugin.yaml', '__init__.py', 'adapter.py', 'link.py']) expect(hermesFiles(ORIGIN, '/hermes/tiffin/' + f)?.status, f).toBe(200);
    expect(hermesFiles(ORIGIN, '/hermes/tiffin/../../etc/passwd')).toBeNull();
  });
  it('a QR row is drawn two modules a character', () => {
    const rows = qrRows('https://hermes.tiffin.club/?link=lk_abc');
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
    expect(rows.join('')).toMatch(/^[█▀▄ ]+$/);
  });
});

describe('the plugin as served', () => {
  it('is the plugin in plugins/hermes as it stands (npm run hermes)', async () => {
    const { readFileSync } = await import('node:fs');
    // @ts-expect-error a plain script, without types
    const { built } = await import('../scripts/hermes-files.mjs');
    expect(readFileSync(new URL('../src/hermes/files.ts', import.meta.url), 'utf8')).toBe(built());
  });
});

describe('the plugin as Hermes loads it', () => {
  // Hermes 12-09: the gateway log said PlatformEntry took no `dotf_url`, so tiffin never registered: no poll, a grey seat.
  // Railway 12-10 still logged it: that core's PlatformEntry is not a dataclass, so asking dataclasses.fields() failed
  // and nothing was filtered. The plugin now asks the constructor itself, whatever the core made it with.
  const CORE_HEAD = String.raw`
import sys, types, dataclasses, json, inspect
from dataclasses import dataclass
from typing import Any, Callable, Optional
def mod(name, **kw):
    m = types.ModuleType(name); m.__dict__.update(kw); sys.modules[name] = m; return m
mod('gateway'); mod('gateway.platforms')
mod('gateway.config', Platform=lambda s: s, PlatformConfig=object)
mod('gateway.platforms.base', BasePlatformAdapter=type('B', (), {'__init__': lambda self, **k: None}), SendResult=type('S', (), {}))
mod('gateway.platforms.event', MessageEvent=object, MessageType=object)
mod('gateway.platforms.helpers', MessageDeduplicator=object)
mod('gateway.platforms._shared', extra_or_secret=lambda *a, **k: '', get_scoped_secret=lambda *a, **k: '', seed_extra_from_env=lambda *a, **k: {}, send_error=lambda *a, **k: {})
`;
  const CORE_TAIL = String.raw`
mod('gateway.platform_registry', PlatformEntry=PlatformEntry)
seen = []
tools = []
if 'Ctx' not in globals():
    class Ctx:
        def register_platform(self, **kw): seen.append(PlatformEntry(**kw))
        def register_tool(self, **kw): tools.append(kw)
sys.path.insert(0, sys.argv[1])
import tiffin
tiffin.register(Ctx())
print(json.dumps({"platforms": [e.name for e in seen], "tools": [sorted(t) for t in tools]}))
`;
  const FIELDS = String.raw`
    name: str
    label: str
    adapter_factory: Callable
    check_fn: Callable
    validate_config: Optional[Callable] = None
    is_connected: Optional[Callable] = None
    required_env: Any = None
    install_hint: str = ''
    env_enablement_fn: Optional[Callable] = None
    setup_fn: Optional[Callable] = None
    cron_deliver_env_var: str = ''
    standalone_sender_fn: Optional[Callable] = None
    allowed_users_env: str = ''
    allow_all_env: str = ''
    max_message_length: int = 0
    emoji: str = ''
    pii_safe: bool = False
    allow_update_command: bool = True
    platform_hint: str = ''
    dashboard_description: str = ''
    docs_url: str = ''
`;
  const load = async (core: string) => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const dir = fileURLToPath(new URL('../../plugins/hermes/', import.meta.url));
    return spawnSync('python3', ['-I', '-B', '-c', CORE_HEAD + core + CORE_TAIL, dir], { encoding: 'utf8' });
  };
  it('registers on a core whose PlatformEntry is a dataclass lacking a field the plugin offers', async () => {
    const r = await load('@dataclass\nclass PlatformEntry:' + FIELDS.replace('    docs_url: str = \'\'\n', ''));
    expect(r.stderr).not.toMatch(/Traceback/);
    expect(JSON.parse(r.stdout).platforms).toEqual(['tiffin']);
  });
  it('registers on a core whose PlatformEntry is a plain class with a constructor, as the Railway one is', async () => {
    const ctor = 'class PlatformEntry:\n    def __init__(self, name, label, adapter_factory, check_fn, validate_config=None, is_connected=None, required_env=None, install_hint="", env_enablement_fn=None, setup_fn=None, cron_deliver_env_var="", standalone_sender_fn=None, allowed_users_env="", allow_all_env="", max_message_length=0, emoji="", pii_safe=False, allow_update_command=True, platform_hint="", dashboard_description="", docs_url=""):\n        self.name = name\n';
    const r = await load(ctor);
    expect(r.stderr).not.toMatch(/Traceback/);
    expect(JSON.parse(r.stdout).platforms).toEqual(['tiffin']);
  });
  // Railway 12-10 (hermes-agent v0.23.1): after the platform registered, "register_tool() got an unexpected keyword
  // argument 'default_platforms'" failed the whole plugin load. The tool is offered what that core's register_tool takes.
  const PLAIN_ENTRY = '@dataclass\nclass PlatformEntry:' + FIELDS;
  const ctxWith = (tool: string) => PLAIN_ENTRY + `
class Ctx:
    def register_platform(self, **kw): seen.append(PlatformEntry(**kw))
${tool}
`;
  it('registers its tool on a core whose register_tool lacks default_platforms, as v0.23.1 does', async () => {
    const r = await load(ctxWith('    def register_tool(self, name, toolset, schema, handler, check_fn=None, requires_env=None, is_async=False, description="", emoji=""): tools.append(dict(name=name, toolset=toolset, schema=schema, handler=handler, check_fn=check_fn, description=description, emoji=emoji))'));
    expect(r.stderr).not.toMatch(/Traceback|unexpected keyword/);
    const out = JSON.parse(r.stdout);
    expect(out.platforms).toEqual(['tiffin']);
    const one = ['check_fn', 'description', 'emoji', 'handler', 'name', 'schema', 'toolset'];
    expect(out.tools).toEqual([one, one, one]);
    expect(r.stderr).toContain('does not take default_platforms');
  });
  it('registers the guide, the look and the page, what a page is made and changed with', async () => {
    const r = await load(PLAIN_ENTRY);
    const names = JSON.parse(r.stdout).tools.length;
    expect(names).toBe(3);
    const adapter = (await import('node:fs')).readFileSync(new URL('../../plugins/hermes/tiffin/adapter.py', import.meta.url), 'utf8');
    expect(adapter).toContain('"name": "tiffin_look"');
  });
  it('tells Hermes every fix of a refused page, whole, and that it is to mend the page, not send the same one again', async () => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const dir = fileURLToPath(new URL('../../plugins/hermes/', import.meta.url));
    const fix = ['the page has a prefers-reduced-motion rule that shows the final state at once', 'x'.repeat(300)];
    const script = CORE_HEAD + "mod('httpx', Client=object, AsyncClient=object, Timeout=lambda **k: None)\nclass S:\n    def __init__(self, **k): self.__dict__.update(k)\nsys.modules['gateway.platforms.base'].SendResult = S\n" + PLAIN_ENTRY + CORE_TAIL.split('import tiffin')[0] + String.raw`
from tiffin import adapter
class R:
    status_code = 422
    text = json.dumps({'ok': False, 'error': 'CHECK_FAILED', 'fix': FIX})
    def json(self): return json.loads(self.text)
s = adapter.TiffinAdapter._result(R())
print(json.dumps({'success': s.success, 'retryable': s.retryable, 'error': s.error}))
`.replace('FIX', JSON.stringify(fix));
    const r = spawnSync('python3', ['-I', '-B', '-c', script, dir], { encoding: 'utf8' });
    expect(r.stderr).not.toMatch(/Traceback/);
    const got = JSON.parse(r.stdout.trim().split('\n').pop()!);
    expect(got).toMatchObject({ success: false, retryable: false });
    expect(got.error).toMatch(/kept the page back.*fix.*send it again/is);
    for (const f of fix) expect(got.error).toContain('- ' + f);
  });
  it('a line that tells a command or a model to switch to is a notice, never shown in the talk', async () => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const dir = fileURLToPath(new URL('../../plugins/hermes/', import.meta.url));
    const script = CORE_HEAD + "mod('httpx', Client=object, AsyncClient=object, Timeout=lambda **k: None)\n" + PLAIN_ENTRY + CORE_TAIL.split('import tiffin')[0] + String.raw`
from tiffin import adapter
print(json.dumps([adapter.is_notice(x) for x in ["hermes config set model x", "Run: hermes config set model claude", "Codex is thinking about it", "Tide tables are in."]]))
`;
    const r = spawnSync('python3', ['-I', '-B', '-c', script, dir], { encoding: 'utf8' });
    expect(r.stderr).not.toMatch(/Traceback/);
    expect(JSON.parse(r.stdout.trim().split('\n').pop()!)).toEqual([true, true, true, false]);
  });
  it('names each chat by its tiffin, sends back to it, and a cron job\'s page file goes to its tiffin', async () => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const dir = fileURLToPath(new URL('../../plugins/hermes/', import.meta.url));
    const page = mkdtempSync(tmpdir() + '/tf-') + '/report.html';
    writeFileSync(page, '<!doctype html><html><head><title>Tides</title></head><body>x</body></html>');
    const script = CORE_HEAD + String.raw`
import asyncio
mod('gateway.platforms._shared', extra_or_secret=lambda extra, key, *a: extra.get(key, ''), get_scoped_secret=lambda *a, **k: '', seed_extra_from_env=lambda *a, **k: {}, send_error=lambda m, **k: {'error': m})
calls = []
class Resp:
    status_code = 201
    def json(self): return {'id': '1', 'page': 'pg_x'}
class AsyncClient:
    def __init__(self, **k): pass
    async def __aenter__(self): return self
    async def __aexit__(self, *a): return False
    async def post(self, url, headers=None, json=None, content=None):
        calls.append({'url': url, 'tiffin': (headers or {}).get('X-Tiffin'), 'json': json, 'html': content is not None})
        return Resp()
mod('httpx', Client=object, AsyncClient=AsyncClient, Timeout=lambda **k: None)
sys.path.insert(0, sys.argv[1])
from tiffin import adapter
class P: extra = {'token': 'tf_' + 'a' * 24, 'url': 'https://hermes.tiffin.club'}
out = asyncio.run(adapter._standalone_send(P(), 'tiffin:tr_seaaaaaaaaaa', 'Spring tides are in: the page has the times.', media_files=[sys.argv[2]]))
asyncio.run(adapter._standalone_send(P(), 'tiffin', 'Good morning.'))
print(json.dumps({
  'chats': [adapter.chat_of({'tiffin': {'id': 'tr_seaaaaaaaaaa', 'subject': 'Sea tides'}}), adapter.chat_of({}), adapter.chat_of({'tiffin': {'id': '../x', 'subject': 'x'}})],
  'rooms': [adapter.room_of('tiffin:tr_seaaaaaaaaaa'), adapter.room_of('tiffin:home'), adapter.room_of('tiffin'), adapter.room_of('tiffin:../x')],
  'calls': calls, 'ok': out.get('success'),
}))
`;
    const r = spawnSync('python3', ['-I', '-B', '-c', script, dir, page], { encoding: 'utf8' });
    expect(r.stderr).not.toMatch(/Traceback/);
    const out = JSON.parse(r.stdout.trim().split('\n').pop()!);
    expect(out.chats).toEqual([['tiffin:tr_seaaaaaaaaaa', 'Sea tides'], ['tiffin:home', 'Home'], ['tiffin:home', 'x']]);
    expect(out.rooms).toEqual(['tr_seaaaaaaaaaa', 'home', null, null]);
    expect(out.ok).toBe(true);
    expect(out.calls).toEqual([
      { url: 'https://hermes.tiffin.club/api/channel', tiffin: 'tr_seaaaaaaaaaa', json: null, html: true },
      { url: 'https://hermes.tiffin.club/api/channel', tiffin: 'tr_seaaaaaaaaaa', json: { text: 'Spring tides are in: the page has the times.' }, html: false },
      // The home channel is named Home: an answer naming nothing is filed where the person last asked.
      { url: 'https://hermes.tiffin.club/api/channel', tiffin: 'home', json: { text: 'Good morning.' }, html: false },
    ]);
    const adapterText = (await import('node:fs')).readFileSync(new URL('../../plugins/hermes/tiffin/adapter.py', import.meta.url), 'utf8');
    expect(adapterText).toMatch(/HINT = \([\s\S]*(scheduled|cron)[\s\S]*\)\n/);
  });
  it('the look asks tiffin to open the page and gives the model what came back, never more than text', async () => {
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const dir = fileURLToPath(new URL('../../plugins/hermes/', import.meta.url));
    const script = CORE_HEAD + String.raw`
mod('gateway.platforms._shared', extra_or_secret=lambda *a, **k: '', get_scoped_secret=lambda k, d='': {'TIFFIN_TOKEN': 'tf_' + 'a' * 24, 'TIFFIN_URL': 'https://hermes.tiffin.club'}.get(k, d), seed_extra_from_env=lambda *a, **k: {}, send_error=lambda *a, **k: {})
calls = []
class Resp:
    def __init__(self, code, body): self.status_code = code; self._b = body
    def json(self): return self._b
class Client:
    def __init__(self, **k): pass
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def post(self, url, headers=None, json=None):
        calls.append([url, headers['Authorization'], json])
        return Resp(429, {}) if json['url'].endswith('/spent') else Resp(200, {'text': '1 photograph kept\nassets/cap_x.jpg: "Norris"'})
mod('httpx', Client=Client, AsyncClient=object, Timeout=lambda **k: None)
sys.path.insert(0, sys.argv[1])
from tiffin import adapter
print(json.dumps({'out': adapter.tiffin_look({'url': 'https://www.formula1.com/'}), 'spent': adapter.tiffin_look({'url': 'https://x.example/spent'}), 'calls': calls}))
`;
    const r = spawnSync('python3', ['-I', '-B', '-c', script, dir], { encoding: 'utf8' });
    expect(r.stderr).not.toMatch(/Traceback/);
    const out = JSON.parse(r.stdout);
    expect(out.calls[0]).toEqual(['https://hermes.tiffin.club/api/channel/look', 'Bearer tf_' + 'a'.repeat(24), { url: 'https://www.formula1.com/' }]);
    expect(out.out).toContain('assets/cap_x.jpg');
    expect(out.spent).toMatch(/type, CSS and SVG/);
  });
  it('keeps the platform when the tool cannot be registered at all', async () => {
    const r = await load(ctxWith('    def register_tool(self, name, toolset, schema, handler): raise RuntimeError("no tools here")'));
    expect(r.stderr).not.toMatch(/Traceback/);
    expect(JSON.parse(r.stdout).platforms).toEqual(['tiffin']);
    expect(r.stderr).toContain('tiffin_guide');
  });
  it('offers the tool everything when the core takes any keyword', async () => {
    const r = await load(ctxWith('    def register_tool(self, **kw): tools.append(kw)'));
    expect(JSON.parse(r.stdout).tools[0]).toContain('default_platforms');
  });
  it('offers the install line under the name the core knows, docs_url, not dotf_url', async () => {
    const adapter = (await import('node:fs')).readFileSync(new URL('../../plugins/hermes/tiffin/adapter.py', import.meta.url), 'utf8');
    expect(adapter).toContain('docs_url="https://hermes.tiffin.club/hermes/install.sh"');
    expect(adapter).not.toContain('dotf_url');
  });
});
