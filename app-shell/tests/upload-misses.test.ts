import { describe, expect, it } from 'vitest';
import { profile } from '../src/account/profile.js';
import { keepMiss, missesTick, MISSES_A_DAY, MISSES_DAYS, noteOf, noting, reasonOf } from '../src/connector/misses.js';
import { finishWith, mayStill } from '../src/connector/mcp/send.js';
import { mcp } from '../src/connector/mcp.js';
import { SAID as WORDS } from '../src/connector/mcp/refusals.js';
import { switchApp } from '../src/connector/oauth.js';
import { connector } from '../src/connector/routes.js';
import { runDrop } from '../src/connector/uploads.js';
import type { DropMsg } from '../src/connector/drop.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';

/*
 * An upload that does not go up leaves one row saying when, which app, which tool, why and how large (src/connector/
 * misses.ts), whichever way it came: a call, a put_url, a drop in the browser, or begun and never finished. What was sent
 * is in none of them.
 */
const ORIGIN = 'https://hermes.tiffin.club', T = 'a'.repeat(32), NARROW = 'b'.repeat(32), DAY = 86_400_000, HOUR = 3_600_000;
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
interface Row { at: number; person_id: string; app: string; tool: string; reason: string; size: number | null; place: string | null }

async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: DropMsg[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Gemini', '[]', 0)").run();
  for (const [t, scope] of [[T, null], [NARROW, 'comments']] as const) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, scope) VALUES (?, 'access', 'p1', 'c_1', ?, ?)").run(await sha(t), Date.now() + HOUR, scope);
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : enc(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o), body: new Blob([o]).stream() } : null; },
    list: async (o: { prefix: string; startAfter?: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix) && k > (o.startAfter ?? '')).sort().map((key) => ({ key, size: kept.get(key)!.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, PLACE: 'hermes', RUNS: { send: async (m: DropMsg) => { sent.push(m); } } };
  const post = (body: string, key = T): Promise<Response> => mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json', 'content-length': String(body.length) }, body }), env as never);
  const mine = async (name: string, args: unknown, key = T): Promise<string> => ((await (await post(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: stated(name, args) } }), key)).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text;
  const put = (url: string, body: Uint8Array, h: Record<string, string> = {}) => connector(new Request(url, { method: 'PUT', body, headers: { 'content-length': String(body.length), ...h } }), env as never).then((r) => r!);
  const queue = async () => { for (const m of sent.splice(0)) await runDrop(r2, m, noting(env, finishWith(env as never)), Date.now(), mayStill(env as never), noteOf(env)); };
  const rows = (): Row[] => raw.prepare('SELECT at, person_id, app, tool, reason, size, place FROM upload_misses ORDER BY id').all() as unknown as Row[];
  return { db, raw, r2, env, post, mine, put, queue, rows, kept };
}
const urlOf = (said: string): string => said.match(/put_url: (\S+)/)![1]!;
const row = (o: Partial<Row>): unknown => expect.objectContaining({ person_id: 'p1', app: 'Gemini', place: 'hermes', ...o });
const LONG = 'An over-long title '.repeat(20);

describe('a call that puts nothing up', () => {
  it('keeps one row: the app, the tool, the reason and the size, in this place', async () => {
    const w = await world(), html = floorPage('<p>끝</p>');
    await w.mine('publish_page', { subject: 'S', title: LONG, html });
    expect(w.rows()).toEqual([row({ tool: 'publish_page', reason: 'BAD_TITLE', size: enc(html).length })]);
  });
  it('and none of what was sent, in any column', async () => {
    const w = await world();
    await w.mine('publish_page', { subject: 'marker-subject', title: 'marker-title', html: '<p>marker-html', assets: [{ name: 'marker-file.png', upload_id: 'marker-upload' }] });
    await w.mine('update_page', { id: 'marker-id', html: '<p>marker-html' });
    await w.post(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'marker_tool', arguments: { html: 'marker-html' } } }));
    expect(w.rows().map((r) => r.reason)).toEqual(['NO_UPLOAD', 'NO_CHANGE_NOTE']);
    expect(JSON.stringify(w.raw.prepare('SELECT * FROM upload_misses').all())).not.toContain('marker');
  });
  it('says a tool the person did not allow, a chunk that is no chunk, and a body that is no JSON', async () => {
    const w = await world();
    await w.mine('publish_page', { title: 'T' }, NARROW);
    await w.mine('append_page_chunk', { upload_id: 'up_x', index: 0, chunk: 'abc' });
    expect((await w.post('{"jsonrpc":"2.0","method":"tools/call","params":{"html":"<p')).status).toBe(400);
    expect(w.rows()).toEqual([row({ tool: 'publish_page', reason: 'SCOPE' }), row({ tool: 'append_page_chunk', reason: 'NO_UPLOAD', size: 3 }), row({ tool: 'unread', reason: 'NOT_JSON', size: 59 })]);
  });
  it('says a call that broke', async () => {
    const w = await world();
    w.r2.get = async () => { throw new Error('R2 is away'); };
    await expect(w.mine('publish_page', { subject: 'S', title: 'T', upload_id: 'up_' + Date.now().toString(36).padStart(9, '0') + 'a'.repeat(16) })).rejects.toThrow();
    expect(w.rows()).toEqual([row({ tool: 'publish_page', reason: 'BROKE' })]);
  });
  it('keeps nothing for a page that went up, nor for a tool that uploads nothing', async () => {
    const w = await world();
    expect(await w.mine('publish_page', { subject: 'S', title: 'T', html: floorPage() })).toContain('id: pg_');
    await w.mine('get_page_source', { id: 'pg_none' });
    expect(w.rows()).toEqual([]);
  });
  it('keeps nothing for a call without its page: it is answered a link, not refused', async () => {
    const w = await world();
    expect(await w.mine('publish_page', { subject: 'S', title: 'T' })).toMatch(/\/mcp\/upload\/up_/);
    expect(w.rows()).toEqual([]);
  });
  it('is answered though its row cannot be kept', async () => {
    const w = await world();
    w.raw.exec('DROP TABLE upload_misses');
    expect(await w.mine('publish_page', { subject: 'S', title: LONG, html: floorPage() })).toBe(WORDS.BAD_TITLE);
  });
});

describe('a put_url that takes no file, or whose page does not go up', () => {
  const start = (w: Awaited<ReturnType<typeof world>>, args: object = {}): Promise<string> => w.mine('start_page_upload', { kind: 'html', ...args }).then(urlOf);
  it('says too large, with its size, and empty', async () => {
    const w = await world(), url = await start(w);
    expect((await w.put(url, enc('x'), { 'content-length': String(99 << 20) })).status).toBe(413);
    expect((await w.put(url, enc(''))).status).toBe(400);
    expect(w.rows()).toEqual([row({ tool: 'put_url', reason: 'UPLOAD_TOO_BIG', size: 99 << 20 }), row({ tool: 'put_url', reason: 'UPLOAD_EMPTY', size: 0 })]);
  });
  it('keeps nothing for a wrong key or an id nobody started: anyone can send those', async () => {
    const w = await world(), url = await start(w);
    expect((await w.put(url.replace(/k=.*/, 'k=' + '0'.repeat(64)), enc('x'))).status).toBe(403);
    expect((await w.put(`${ORIGIN}/mcp/upload/up_${Date.now().toString(36).padStart(9, '0')}${'z'.repeat(16)}?k=1`, enc('x'))).status).toBe(404);
    expect(w.rows()).toEqual([]);
  });
  it('says an app the person ended', async () => {
    const w = await world(), url = await start(w);
    await switchApp(w.db, 'p1', 'Gemini', 'disconnect');
    expect((await w.put(url, enc('<p>'))).status).toBe(403);
    expect(w.rows()).toEqual([row({ tool: 'put_url', reason: 'APP_NOT_CONNECTED', size: 3 })]);
  });
  it('says why its own call was refused, sent by curl or put there by the person', async () => {
    const w = await world(), then = { tool: 'publish_page', arguments: { subject: 'S', title: LONG } };
    expect((await w.put(await start(w, { then }), enc(floorPage()))).status).toBe(200);
    await w.put(await start(w, { then }), enc(floorPage()), { 'x-tiffin-drop': '1' });
    await w.queue();
    expect(w.rows()).toEqual([row({ tool: 'publish_page', reason: 'BAD_TITLE' }), row({ tool: 'publish_page', reason: 'BAD_TITLE' })]);
  });
});

describe('an upload begun and never finished', () => {
  it('is kept once, a day on, by whether its file ever came; one whose page went up is not', async () => {
    const w = await world(), now = Date.now();
    await w.mine('start_page_upload', { kind: 'html' });
    const part = (await w.mine('start_page_upload', { kind: 'html' })).match(/up_[0-9a-z]+/)![0];
    await w.mine('append_page_chunk', { upload_id: part, index: 0, chunk: '<p>half' });
    const done = await w.mine('start_page_upload', { kind: 'html', then: { tool: 'publish_page', arguments: { subject: 'S', title: 'T' } } });
    await w.put(urlOf(done), enc(floorPage()));
    const env = { DB: w.db, R2: w.r2 };
    expect(await missesTick(env, now + HOUR)).toBe(0);
    await missesTick(env, now + 23.5 * HOUR);
    await missesTick(env, now + 23.9 * HOUR);
    expect(w.rows().sort((a, b) => a.reason.localeCompare(b.reason))).toEqual([row({ tool: 'start_page_upload', reason: 'NOT_PUBLISHED', size: 7, place: null }), row({ tool: 'start_page_upload', reason: 'NOTHING_SENT', size: null, place: null })]);
    expect(w.rows().every((r) => r.at >= now && r.at < now + 60_000)).toBe(true);
  });
});

describe('how many are kept', () => {
  it('goes no further than a day\'s number for one person', async () => {
    const w = await world();
    for (let i = 0; i < MISSES_A_DAY + 5; i++) await keepMiss(w.env, { person: 'p1', tool: 'put_url', reason: 'TOO_MANY' });
    await keepMiss(w.env, { person: 'p2', tool: 'put_url', reason: 'TOO_MANY' });
    expect(w.raw.prepare('SELECT person_id, COUNT(*) AS n FROM upload_misses GROUP BY 1 ORDER BY 1').all()).toEqual([{ person_id: 'p1', n: MISSES_A_DAY }, { person_id: 'p2', n: 1 }]);
  });
  it('and lets go of what is past its keeping', async () => {
    const w = await world(), now = Date.now();
    for (const at of [now - (MISSES_DAYS + 1) * DAY, now - DAY]) await keepMiss(w.env, { person: 'p1', tool: 'put_url', reason: 'TOO_MANY', at });
    await missesTick({ DB: w.db }, now);
    expect(w.rows().map((r) => r.at)).toEqual([now - DAY]);
  });
  it('goes with the account', async () => {
    const w = await world();
    w.raw.prepare("INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, 'p1', ?)").run(await sha('session-token-p1'), Date.now() + HOUR);
    await keepMiss(w.env, { person: 'p1', tool: 'put_url', reason: 'TOO_MANY' });
    await keepMiss(w.env, { person: 'p2', tool: 'put_url', reason: 'TOO_MANY' });
    const r = await profile(new Request(ORIGIN + '/api/delete', { method: 'POST', headers: { cookie: 'tf_sess=session-token-p1', 'x-tiffin': '1', 'content-type': 'application/json' }, body: '{}' }), { DB: w.db });
    expect(r!.status).toBe(200);
    expect(w.rows().map((x) => x.person_id)).toEqual(['p2']);
  });
});

describe('the reason, read back from the words', () => {
  it('is the code of every refusal tiffin says', () => {
    for (const [code, words] of Object.entries(WORDS)) expect(reasonOf(words), code).toBe(code);
  });
  it('adds the first fault of a page that failed its check, and nothing of what the fault says', () => {
    expect(reasonOf(`${WORDS.CHECK_FAILED}\nfix this one line first: SECRET words\nSCRIPT_HOST at line 3: their own words`)).toBe('CHECK_FAILED:SCRIPT_HOST');
    // Worst first, numbered (mcp refusedWith): the code after the number is read the same.
    expect(reasonOf(`${WORDS.CHECK_FAILED}\n1. SECRET at html:3: file line 3 holds an API key; take it out\n2. AI_SLOP_ESSAY at html: 2,000 characters of prose`)).toBe('CHECK_FAILED:SECRET');
    expect(reasonOf('Words nobody listed, with theirs in it')).toBe('OTHER');
  });
});
