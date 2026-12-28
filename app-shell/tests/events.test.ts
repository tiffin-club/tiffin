import { execFileSync } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROPOSED } from '../src/ask/proposed.js';
import { askTicket } from '../src/ask/ticket.js';
import { asks, QUIET_MS, type Ask } from '../src/ask/asks.js';
import { calledOf } from '../src/connector/calls.js';
import { DIRECTIVES } from '../src/connector/directives.js';
import { tellAsk } from '../src/connector/events.js';
import { connector } from '../src/connector/routes.js';
import { team } from '../src/connector/team.js';
import { waitFor } from '../src/connector/wait.js';
import { mcp } from '../src/connector/mcp.js';
import { connected, switchApp } from '../src/connector/oauth.js';
import { pages } from '../src/page/bundle.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * What a person says in tiffin reaches an AI of theirs that asked to hear it (src/connector/events.ts): MCP Events by
 * webhook, as ChatGPT asks for them. The receiver here reads the signature on its own, with Node's hmac.
 */
const ORIGIN = 'https://staging.tiffin.club', URL_A = 'https://hooks.example.com/a', URL_B = 'https://hooks.example.com/b';
const hex = (t: string): string => createHash('sha256').update(t).digest('hex');
const key = (n: number): string => 'whsec_' + Buffer.alloc(32, n).toString('base64');
const nap = async (): Promise<void> => undefined;
type Got = { url: string; body: Record<string, never> & { type?: string; challenge?: string; eventId?: string; name?: string; timestamp?: string; data?: Record<string, unknown>; cursor?: null }; raw: string; h: Headers; init: RequestInit };

async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), enc = (s: string): Uint8Array => new TextEncoder().encode(s);
  const R2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: k }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: k, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o), json: async () => JSON.parse(new TextDecoder().decode(o)), body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null), delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((k) => ({ key: k, size: kept.get(k)!.byteLength, etag: k })), truncated: false }),
  } as unknown as R2Bucket;
  const env = { DB: db, R2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0), ('c_2', 'ChatGPT', '[]', 0)").run();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('Ana', 'Ana@x', 'Ana Long', '', 0)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex('cookie-of-Ana-123456'), 'Ana', Date.now() + 3_600_000);
  for (const [app, id] of [['Claude', 'c_1'], ['ChatGPT', 'c_2']]) for (const kind of ['access', 'refresh']) raw.prepare('INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, ?, ?, ?, ?)').run(hex(`${kind}-${app}`.padEnd(32, '0')), kind, 'Ana', id!, Date.now() + 3_600_000);

  /** What the addresses were sent, and what each answers next (200 where nothing is said). */
  const got: Got[] = [], next = new Map<string, (number | 'down')[]>();
  const get = (async (url: string, init: RequestInit) => {
    const raw = String(init.body), body = JSON.parse(raw) as Got['body'];
    got.push({ url, body, raw, h: new Headers(init.headers), init });
    const say = next.get(url)?.shift() ?? 200;
    if (say === 'down') throw new TypeError('connection refused');
    return say !== 200 ? new Response(say === 204 ? null : 'no', { status: say, headers: say === 302 ? { location: URL_B } : {} }) : body.type === 'verification' ? Response.json({ challenge: body.challenge }) : new Response(null, { status: 202 });
  }) as unknown as typeof fetch;
  let n = 0;
  const rpc = async (method: string, params: object = {}, app = 'ChatGPT', at: object = env): Promise<{ result?: Record<string, unknown> & { content?: { text: string }[]; isError?: boolean }; error?: { code: number; message: string; data?: { reason?: string } } }> =>
    await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `access-${app}`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) }), at as never, get as never)).json();
  const ai = async (name: string, args: object, app = 'ChatGPT') => (await rpc('tools/call', { name, arguments: args }, app)).result!;
  const page = /id: (pg_[a-z0-9]+)/.exec((await ai('publish_page', { subject: 'Boats', title: 'Paper boats', html: floorPage('<p>boats</p>') })).content![0]!.text)![1]!;
  const app = async <T,>(path: string, body?: object): Promise<T> => {
    const rq = new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { cookie: 'tf_sess=cookie-of-Ana-123456', 'x-tiffin': '1', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return await ((await asks(rq.clone(), env, get, nap)) ?? (await pages(rq, env))!).json() as T;
  };
  const say = async (words: string, to?: string): Promise<Ask> => (await app<{ ask: Ask }>(`/api/pages/${page}/asks`, { words, ...(to ? { to } : {}) })).ask;
  const mine = async (): Promise<Ask[]> => (await app<{ mine: Ask[] }>(`/api/pages/${page}/asks`)).mine;
  const hear = (url = URL_A, more: object = {}, secret = key(1), as = 'ChatGPT') => rpc('events/subscribe', { name: 'ask.created', arguments: {}, delivery: { mode: 'webhook', url, secret }, cursor: null, ...more }, as);
  /** The events alone, without the challenges. */
  const events = (): Got[] => got.filter((g) => g.body.eventId);
  return { env, raw, db, rpc, ai, app, page, say, mine, hear, got, events, next, get };
}
const signed = (g: Got, secret: string): string => 'v1,' + createHmac('sha256', Buffer.from(secret.slice(6), 'base64')).update(`${g.h.get('webhook-id')}.${g.h.get('webhook-timestamp')}.${g.raw}`).digest('base64');

describe('an app that asks to hear what they say', () => {
  it('is told that tiffin has events, and which, where keys can be kept', async () => {
    const w = await world();
    expect((await w.rpc('initialize')).result!.capabilities).toMatchObject({ tools: {}, events: {} });
    const [e, ...more] = (await w.rpc('events/list')).result!.events as { name: string; delivery: string[]; inputSchema: object; payloadSchema: { required: string[] } }[];
    expect(more).toEqual([]);
    expect(e).toMatchObject({ name: 'ask.created', delivery: ['webhook'], inputSchema: { type: 'object', additionalProperties: false }, payloadSchema: { required: ['ask', 'page', 'words'] } });
    const bare = { ...w.env, VAULT_SECRET: undefined };
    expect((await w.rpc('initialize', {}, 'ChatGPT', bare)).result!.capabilities).not.toHaveProperty('events');
    expect((await w.rpc('events/list', {}, 'ChatGPT', bare)).error?.code).toBe(-32601);
  });

  it('answers a signed challenge first, and is then sent what they say, once', async () => {
    const w = await world(), r = await w.hear();
    expect(r.result).toMatchObject({ id: expect.stringMatching(/^sub_[0-9a-f]{24}$/), cursor: null, truncated: false });
    expect(Date.parse(r.result!.refreshBefore as string)).toBeGreaterThan(Date.now());
    const [c] = w.got;
    expect(c).toMatchObject({ url: URL_A, body: { type: 'verification' } });
    expect(c!.init.redirect).toBe('manual');
    expect(c!.h.get('webhook-signature')).toBe(signed(c!, key(1)));
    const a = await w.say('Snow on the boats');
    expect(w.events()).toHaveLength(1);
    const [g] = w.events();
    expect(g!.body).toEqual({ eventId: a.id.replace('ak_', 'evt_'), name: 'ask.created', timestamp: new Date(a.at).toISOString(), data: { ask: a.id, page: w.page, words: 'Snow on the boats' }, cursor: null });
    expect(g!.h.get('webhook-id')).toBe(g!.body.eventId);
    expect(g!.h.get('x-mcp-subscription-id')).toBe(r.result!.id);
    expect(g!.h.get('webhook-signature')).toBe(signed(g!, key(1)));
    // It has it; it has not taken it.
    expect((await w.mine())[0]).toMatchObject({ state: 'waiting', told: { app: 'ChatGPT', at: expect.any(Number) } });
    await w.ai('take_ask', { id: a.id });
    const [taken] = await w.mine();
    expect(taken).toMatchObject({ state: 'taken', app: 'ChatGPT' }); expect(taken).not.toHaveProperty('told');
  });

  it('is asked again under the same name: one row, a new key, and both keys for a while', async () => {
    const w = await world(), one = await w.hear(), two = await w.hear(URL_A, {}, key(2));
    expect(two.result!.id).toBe(one.result!.id);
    expect(w.got.filter((g) => g.body.type === 'verification')).toHaveLength(1);
    await w.say('Snow');
    expect(w.events()).toHaveLength(1);
    expect(w.events()[0]!.h.get('webhook-signature')!.split(' ')).toEqual([signed(w.events()[0]!, key(2)), signed(w.events()[0]!, key(1))]);
    expect(w.raw.prepare('SELECT ct FROM event_subs').all().map((x) => JSON.stringify(x)).join()).not.toContain('hooks.example.com');
  });

  it('is given no longer than it asked for, and is not sent anything past it', async () => {
    const w = await world(), t = Date.now(), r = await w.hear(URL_A, { ttlMs: 3_600_000 });
    expect(Date.parse(r.result!.refreshBefore as string) - t).toBeLessThanOrEqual(3_601_000);
    expect((await w.hear(URL_B, { ttlMs: null })).result!.refreshBefore).toBeNull();
    await w.rpc('events/unsubscribe', { name: 'ask.created', arguments: {}, delivery: { mode: 'webhook', url: URL_B } });
    w.raw.prepare('UPDATE event_subs SET until = ?').run(t - 1);
    await w.say('Snow');
    expect(w.events()).toEqual([]);
  });

  it('is let go when it says so, twice over, and when they disconnect it', async () => {
    const w = await world(), off = () => w.rpc('events/unsubscribe', { name: 'ask.created', arguments: {}, delivery: { mode: 'webhook', url: URL_A } });
    await w.hear();
    expect((await off()).result).toEqual({}); expect((await off()).result).toEqual({});
    await w.say('Snow'); expect(w.events()).toEqual([]);
    await w.hear(); await switchApp(w.db, 'Ana', 'ChatGPT', 'off');
    await w.say('Rain'); expect(w.events()).toEqual([]);
    await switchApp(w.db, 'Ana', 'ChatGPT', 'on'); await w.say('Hail'); expect(w.events()).toHaveLength(1);
    await switchApp(w.db, 'Ana', 'ChatGPT', 'disconnect');
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM event_subs').get()).toEqual({ n: 0 });
  });

  it('is refused where the address is not one on the open web, does not answer, or the key is no key', async () => {
    const w = await world();
    for (const url of ['http://hooks.example.com/a', 'https://127.0.0.1/a', 'https://10.0.0.8/a', 'https://localhost/a', 'https://me:pw@hooks.example.com/a', 'https://hooks.example.com/a#x', 'nothing']) expect((await w.hear(url)).error?.code, url).toBe(-32602);
    for (const secret of ['whsec_short', 'x'.repeat(40), 'whsec_' + Buffer.alloc(80).toString('base64')]) expect((await w.hear(URL_A, {}, secret)).error?.code, secret).toBe(-32602);
    expect((await w.hear(URL_A, { name: 'page.made' })).error?.code).toBe(-32602);
    expect((await w.hear(URL_A, { arguments: { page: 'pg_1' } })).error?.code).toBe(-32602);
    expect(w.got).toEqual([]);
    for (const [say, reason] of [[302, 'challenge_failed'], [204, 'challenge_failed'], [404, 'http_4xx'], [500, 'http_5xx'], ['down', 'connection_refused']] as const) { w.next.set(URL_A, [say]); expect((await w.hear()).error, String(say)).toMatchObject({ code: -32015, data: { reason } }); }
    expect(w.got.every((g) => g.url === URL_A)).toBe(true);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM event_subs').get()).toEqual({ n: 0 });
  });

  it('may do so only where it may make or change pages', async () => {
    const w = await world(); w.raw.prepare("UPDATE app_tokens SET scope = 'comments'").run();
    expect((await w.rpc('events/list')).result!.events).toEqual([]);
    expect((await w.hear()).error?.code).toBe(-32024);
  });
});

describe('an ask reaches one AI', () => {
  it('is told where a work proposed the words (with the button\'s own name, where it gave one), what they may be used for, and nothing more of a person\'s own', async () => {
    const w = await world(); await w.hear(URL_A);
    await w.app(`/api/pages/${w.page}/asks`, { words: 'Make the next chapter.', ticket: await askTicket(w.env as never, w.page, 'Ana'), label: 'Next chapter' }); await w.say('Warmer');
    const [theirs, own] = w.events().map((e) => e.body.data!);
    expect(theirs).toMatchObject({ words: 'Make the next chapter.', proposed_by: 'work', note: PROPOSED, label: 'Next chapter' }); expect(Object.keys(own!).sort()).toEqual(['ask', 'page', 'words']);
    // What is sent is what the event says it holds.
    const e = ((await w.rpc('events/list')).result!.events as { payloadSchema: { properties: object } }[])[0]!;
    expect(Object.keys(e.payloadSchema.properties)).toEqual(expect.arrayContaining(Object.keys(theirs!)));
  });
  it('a viewer who is not the maker wakes only their own AI: the maker’s agent is told nothing of what someone else asked', async () => {
    const w = await world();
    await w.hear(URL_A); // Ana's ChatGPT hears what Ana says
    w.raw.prepare('UPDATE pages SET remix_ok = 1, lounge_at = ? WHERE id = ?').run(Date.now(), w.page);
    // Ben, another signed-in person with a ChatGPT of his own.
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('Ben', 'Ben@x', 'Ben Long', '', 0)").run();
    w.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex('cookie-of-Ben-123456'), 'Ben', Date.now() + 3_600_000);
    w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'Ben', 'c_2', ?)").run(hex('Ben-access'.padEnd(32, '0')), Date.now() + 3_600_000);
    const benAsk = async (words: string): Promise<Ask> => {
      const rq = new Request(ORIGIN + `/api/pages/${w.page}/asks`, { method: 'POST', headers: { cookie: 'tf_sess=cookie-of-Ben-123456', 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify({ words }) });
      const r = (await asks(rq, w.env, w.get, nap))!; expect(r.status).toBe(201);
      return ((await r.json()) as { ask: Ask }).ask;
    };
    const said = await benAsk('Angle A');
    expect(w.raw.prepare('SELECT person_id FROM asks WHERE id = ?').get(said.id)).toEqual({ person_id: 'Ben' });
    // Ana's webhook and call addresses are not touched, once or however often Ben taps it.
    expect(w.events()).toEqual([]);
    expect((await benAsk('Angle A')).id).toBe(said.id);
    expect(w.events()).toEqual([]);
    // Ben's own AI takes it, and Ana's does not.
    const ben = async (tool: string, args: object) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + 'Ben-access'.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }) }), w.env, w.get as never)).json() as { result: { content: { text: string }[] } }).result.content[0]!.text;
    expect(await ben('take_ask', {})).toContain(said.id);
    expect(await w.ai('take_ask', {})).not.toContain(said.id);
    // What Ana herself says later reaches her agent once, as before.
    const her = await w.say('Angle A');
    expect(w.events()).toHaveLength(1);
    expect(w.events()[0]!.body.data).toMatchObject({ ask: her.id, page: w.page, words: 'Angle A' });
  });
  it('goes to the one that asked to hear last, and to the other only where that one cannot be reached', async () => {
    const w = await world(); await w.hear(URL_A); w.raw.prepare('UPDATE event_subs SET made_at = made_at - 1000').run(); await w.hear(URL_B, {}, key(2));
    await w.say('Snow'); expect(w.events().map((g) => g.url)).toEqual([URL_B]);
    w.next.set(URL_B, ['down', 500, 503]); const a = await w.say('Rain');
    const rain = w.events().slice(1);
    expect(rain.map((g) => g.url)).toEqual([URL_B, URL_B, URL_B, URL_A]);
    expect(new Set(rain.map((g) => g.body.eventId))).toEqual(new Set([a.id.replace('ak_', 'evt_')]));
  });

  it('is not sent again once an AI has it, or they stopped it, or its address says it is gone', async () => {
    const w = await world(); await w.hear();
    w.next.set(URL_A, [413]); await w.say('Too much'); expect(w.events()).toHaveLength(1);
    w.next.set(URL_A, [500]); const a = await w.say('Snow'); expect(w.events()).toHaveLength(3);
    w.raw.prepare("UPDATE asks SET state = 'stopped', told_at = NULL WHERE id = ?").run(a.id);
    await tellAsk(w.env, 'Ana', a, w.get, nap); expect(w.events()).toHaveLength(3);
    // Gone for one of them, it is not tried again for that, and is asked for the next.
    w.next.set(URL_A, [410]); await w.say('Rain'); expect(w.events()).toHaveLength(4); await w.say('Hail');
    expect(w.events()).toHaveLength(5); expect((await connected(w.db, 'Ana')).some((x) => x.hears === 'on')).toBe(true);
  });

  it('is shown as heard only while it is: once the app knows of it, and while an address answers', async () => {
    const w = await world(), of = async () => (await connected(w.db, 'Ana')).find((x) => x.name === 'ChatGPT')!.hears;
    expect(await of()).toBeUndefined();
    await w.rpc('events/list'); expect(await of()).toBe('can');
    await w.hear(); expect(await of()).toBe('on');
    w.next.set(URL_A, ['down', 'down', 'down']); await w.say('Snow'); expect(await of()).toBe('can');
    expect((await w.mine())[0]).not.toHaveProperty('told');
    await w.say('Rain'); expect(await of()).toBe('on');
  });

  it('tells when each app last called, so that the one in use can be named first', async () => {
    const w = await world(), of = async (name: string) => (await connected(w.db, 'Ana')).find((x) => x.name === name)!.at;
    w.raw.prepare('UPDATE app_steps SET at = 1000').run(); expect(await of('ChatGPT')).toBe(1000);
    // A key renewed by itself, or turned away, is no call.
    w.raw.prepare("INSERT INTO app_steps (person_id, app_id, origin, step, at, n, note) SELECT person_id, app_id, origin, 'renewed', 9000, 1, '' FROM app_steps WHERE step = 'allowed'").run(); expect(await of('ChatGPT')).toBe(1000);
    await w.ai('my_tiffins', {}); expect(Date.now() - (await of('ChatGPT'))!).toBeLessThan(5000);
  });

  it('that one AI is making is not taken by another, till it has gone quiet; made, it is not made over', async () => {
    const w = await world(), a = await w.say('Snow'), html = floorPage('<p>snow</p>');
    await w.ai('take_ask', { id: a.id }, 'Claude');
    expect((await w.ai('take_ask', { id: a.id })).content![0]!.text).toContain('Another AI of theirs is making this');
    expect((await w.ai('take_ask', { id: a.id, cannot: 'No' })).isError).toBe(true);
    expect((await w.ai('update_page', { id: w.page, ask: a.id, html, change_description: 'Snow' })).content![0]!.text).toContain('Another AI of theirs is making this');
    expect((await w.mine())[0]).toMatchObject({ state: 'taken', app: 'Claude' });
    w.raw.prepare('UPDATE asks SET heard_at = ? WHERE id = ?').run(Date.now() - QUIET_MS - 1, a.id);
    expect((await w.ai('take_ask', { id: a.id })).isError).toBeFalsy();
    expect((await w.ai('update_page', { id: w.page, ask: a.id, html, change_description: 'It snows' })).isError).toBeFalsy();
    // Claude comes back with its own, late: nothing is written over.
    expect((await w.ai('update_page', { id: w.page, ask: a.id, html: floorPage('<p>late</p>'), change_description: 'Late' }, 'Claude')).content![0]!.text).toContain('That ask is over');
    // And a second chat of the same app reads what came first before its own goes up.
    expect((await w.ai('update_page', { id: w.page, ask: a.id, html: floorPage('<p>twice</p>'), change_description: 'Twice' })).content![0]!.text).toContain('the page moved on');
    expect((await w.mine())[0]).toMatchObject({ state: 'done', said: 'It snows' });
  });
});

describe('an ask said to one AI by name', () => {
  const said = (o: { content?: { text: string }[] }): string => o.content![0]!.text;

  it('is sent to that one alone, even where another asked to hear last', async () => {
    const w = await world(); await w.hear(URL_A, {}, key(1), 'Claude'); w.raw.prepare('UPDATE event_subs SET made_at = made_at - 1000').run(); await w.hear(URL_B, {}, key(2), 'ChatGPT');
    const a = await w.say('Snow', 'Claude'); expect(a).toMatchObject({ state: 'waiting', for: 'Claude' });
    expect(w.events().map((g) => g.url)).toEqual([URL_A]);
    expect((await w.mine())[0]).toMatchObject({ for: 'Claude', told: { app: 'Claude' } });
    // It cannot be reached: it waits for that one, and goes to no other.
    w.next.set(URL_A, ['down', 'down', 'down']); await w.say('Rain', 'Claude');
    expect(w.events().filter((g) => g.url === URL_B)).toHaveLength(0);
    expect((await w.mine())[0]).not.toHaveProperty('told');
  });

  it('is listed to, taken by, answered by and refused by that one alone', async () => {
    const w = await world(), a = await w.say('Snow', 'Claude'), html = floorPage('<p>snow</p>');
    expect(said(await w.ai('take_ask', {}))).not.toContain(a.id); expect(said(await w.ai('my_tiffins', {}))).not.toContain(a.id);
    expect(said(await w.ai('take_ask', {}, 'Claude'))).toContain(a.id); expect(said(await w.ai('my_tiffins', {}, 'Claude'))).toContain(a.id);
    const no = await w.ai('take_ask', { id: a.id }); expect(no.isError).toBe(true); expect(said(no)).toContain('They said this to Claude');
    expect((await w.ai('take_ask', { id: a.id, cannot: 'No' })).isError).toBe(true);
    expect(said(await w.ai('update_page', { id: w.page, ask: a.id, html, change_description: 'Snow' }))).toContain('They said this to Claude');
    // Its own change of the page, under no ask, is its own: it does not pass for what they asked of the other.
    expect((await w.ai('update_page', { id: w.page, html, change_description: 'Bigger type' })).isError).toBeFalsy();
    expect((await w.mine())[0]).toMatchObject({ state: 'waiting', for: 'Claude' });
    expect((await w.ai('take_ask', { id: a.id }, 'Claude')).isError).toBeFalsy();
    expect((await w.ai('update_page', { id: w.page, ask: a.id, html: floorPage('<p>more snow</p>'), change_description: 'It snows' }, 'Claude')).isError).toBeFalsy();
    expect((await w.mine())[0]).toMatchObject({ state: 'done', app: 'Claude', said: 'It snows' });
  });

  it('is said only to one they have connected and that is on', async () => {
    const w = await world(), to = (name: unknown) => w.app<{ ask?: Ask; error?: string }>(`/api/pages/${w.page}/asks`, { words: 'Snow', to: name });
    expect(await to('Grok')).toEqual({ error: 'NOT_CONNECTED' }); expect(await to(7)).toEqual({ error: 'NOT_CONNECTED' });
    await switchApp(w.db, 'Ana', 'Claude', 'off'); expect(await to('Claude')).toEqual({ error: 'NOT_CONNECTED' });
    // One that may only read could never make it.
    w.raw.prepare("UPDATE app_tokens SET scope = 'comments' WHERE app_id = 'c_2'").run(); expect(await to('ChatGPT')).toEqual({ error: 'NOT_CONNECTED' });
    expect(await w.mine()).toEqual([]);
  });

  it('is said to another instead while the first has not taken it, or went quiet; what the first then sends does not end it', async () => {
    const w = await world(); await w.hear(URL_B, {}, key(2), 'ChatGPT');
    const a = await w.say('Snow', 'Claude'), to = (name?: string) => w.app<{ ask?: Ask; error?: string }>(`/api/asks/${a.id}/to`, name ? { to: name } : {});
    expect(w.events()).toHaveLength(0);
    expect(await to('Grok')).toEqual({ error: 'NOT_CONNECTED' });
    expect((await to('ChatGPT')).ask).toMatchObject({ state: 'waiting', for: 'ChatGPT' }); expect(w.events().map((g) => g.url)).toEqual([URL_B]);
    await w.ai('take_ask', { id: a.id });
    // It is on it: it is let go first, or left to it.
    expect(await to('Claude')).toEqual({ error: 'TAKEN' });
    w.raw.prepare('UPDATE asks SET heard_at = ? WHERE id = ?').run(Date.now() - QUIET_MS - 1, a.id);
    const back = (await to('Claude')).ask!; expect(back).toMatchObject({ state: 'waiting', for: 'Claude' }); for (const k of ['app', 'taken', 'heard', 'told']) expect(back).not.toHaveProperty(k);
    expect(said(await w.ai('update_page', { id: w.page, ask: a.id, html: floorPage('<p>late</p>'), change_description: 'Late' }))).toContain('They said this to Claude');
    // To none by name again: whichever comes for it.
    expect((await to()).ask).not.toHaveProperty('for'); expect((await w.ai('take_ask', { id: a.id })).isError).toBeFalsy();
    await w.app(`/api/asks/${a.id}/stop`, {}); expect(await to('Claude')).toEqual({ error: 'NOT_FOUND' });
  });
});

/** The bell of bell/src/index.ts, without its runtime: its lines, and how often it was held and rung. */
function belfry() {
  const lines = new Map<string, Set<EventTarget>>(), n = { held: 0, rung: 0 };
  const of = (id: string) => lines.get(id) ?? lines.set(id, new Set()).get(id)!;
  return { n, open: (id = 'Ana') => of(id).size, cut: (id = 'Ana') => { for (const l of of(id)) l.dispatchEvent(new Event('close')); }, BELL: { idFromName: (x: string) => x, get: (id: string) => ({
    fetch: async () => { n.held++; const l = Object.assign(new EventTarget(), { accept: () => undefined, close: () => { of(id).delete(l); } }); of(id).add(l); return { webSocket: l }; },
    ring: async () => { n.rung++; for (const l of of(id)) l.dispatchEvent(new Event('message')); return of(id).size; },
  }) } as never };
}

describe('an app that cannot be called waits', () => {
  const said = (o: { content?: { text: string }[] }): string => o.content![0]!.text, HEAR = /https:\/\/\S+\/mcp\/hear\/[0-9a-f]{64}/, OVER = 'no longer opens';
  /** The address it was given, and what it answers, held for `held` ms: '' where nothing was said. */
  const waits = async (w: Awaited<ReturnType<typeof world>>, app = 'Claude', bell: object = {}) => {
    const o = await w.ai('take_ask', { wait: true }, app), at = HEAR.exec(said(o))![0], env = { ...w.env, ...bell };
    const open = async (held = 40, url = at): Promise<Response> => (await waitFor(new Request(url), env, undefined, held))!;
    return { o, at, open, ask: async (held?: number): Promise<string> => (await (await open(held)).text()).trim() };
  };

  it('is told what they say as they say it, once, and takes it as any app does', async () => {
    const w = await world(), b = belfry(); Object.assign(w.env, { BELL: b.BELL }); const a = await waits(w);
    expect(said(a.o)).toContain('Nothing they said in tiffin waits for you'); expect(said(a.o)).toContain('curl');
    expect(await a.ask()).toBe('');
    const r = await a.open(60_000); expect(r.status).toBe(200); expect(r.headers.get('cache-control')).toBe('no-store');
    const told = r.text(), k = await w.say('Snow'), t = await told; expect(t).toContain(k.id); expect(t).toContain('"Snow"');
    // Sent, and not taken by that.
    expect((await w.mine())[0]).toMatchObject({ state: 'waiting', told: { app: 'Claude' } });
    expect((await w.ai('take_ask', { id: k.id }, 'Claude')).isError).toBeFalsy();
    expect(await a.ask()).toBe(''); expect(b.open()).toBe(0);
  });

  it('is asked nothing and asks nothing while nobody speaks, however many wait', async () => {
    const w = await world(), b = belfry(); Object.assign(w.env, { BELL: b.BELL });
    let reads = 0; const db = w.db, prepare = db.prepare.bind(db);
    const all = await Promise.all(Array.from({ length: 10 }, () => waits(w))), told = await Promise.all(all.map(async (a) => (await a.open(60_000)).text()).map((p) => ({ p })));
    await new Promise((r) => setTimeout(r, 30)); expect(b.open()).toBe(10);
    (db as { prepare: typeof prepare }).prepare = (q: string) => { reads++; return prepare(q); };
    await new Promise((r) => setTimeout(r, 300)); expect(reads).toBe(0); expect(b.n.rung).toBe(0);
    // One of them has it, and the others wait on.
    const k = await w.say('Snow'); await Promise.any(told.map((x) => x.p.then((t) => { if (!t.includes(k.id)) throw new Error('not this one'); })));
    await new Promise((r) => setTimeout(r, 30)); expect(b.open()).toBe(9);
  });

  it('is let go the moment they switch it off, and hears nothing said after', async () => {
    const w = await world(), b = belfry(); Object.assign(w.env, { BELL: b.BELL }); const a = await waits(w), told = (await a.open(60_000)).text();
    await connector(new Request(ORIGIN + '/api/connectors', { method: 'POST', headers: { cookie: 'tf_sess=cookie-of-Ana-123456', 'x-tiffin': '1' }, body: JSON.stringify({ name: 'Claude', on: false }) }), w.env as never);
    expect(await told).toContain(OVER); expect(b.open()).toBe(0);
    const k = await w.say('Snow'); expect(await a.ask()).not.toContain(k.id);
  });

  it('looks for itself where the bell is gone, and is heard all the same', async () => {
    const w = await world(), b = belfry(), nap = (): Promise<unknown> => new Promise((r) => setTimeout(r, 5)), a = await waits(w);
    const r = (await waitFor(new Request(a.at), { ...w.env, BELL: b.BELL }, nap, 5000))!, told = r.text(); b.cut();
    const k = await w.say('Snow'); expect(await told).toContain(k.id);
    const none = (await waitFor(new Request((await waits(w)).at), w.env, nap, 5000))!.text(), l = await w.say('Rain'); expect(await none).toContain(l.id);
  });

  it('is given the way as it asks what waits, unless it asks for the list alone', async () => {
    const w = await world(), k = await w.say('Snow'), first = said(await w.ai('take_ask', {}, 'Claude'));
    expect(first).toContain(k.id); expect(first).toMatch(HEAR);
    // Only told of it: another of theirs that waits is not kept from it, and neither is this one once it listens.
    expect((await w.mine())[0]).not.toHaveProperty('told');
    const at = HEAR.exec(first)![0], ask = async (): Promise<string> => (await waitFor(new Request(at), w.env, undefined, 30))!.text(); expect(await ask()).toContain(k.id);
    expect(said(await w.ai('take_ask', { wait: false }, 'Claude'))).not.toMatch(HEAR);
    expect(DIRECTIVES.filter((d) => /command running in the background/.test(d) && /take_ask/.test(d))).toHaveLength(1);
    // However often they only look at the list, the one that listens keeps its place.
    for (let i = 0; i < 12; i++) await w.ai('take_ask', {}, 'ChatGPT');
    expect(await ask()).not.toContain(OVER);
  });

  it('is told of it with what it puts up, for as long as it does not hear them', async () => {
    const w = await world(), up = async (title: string): Promise<string> => said(await w.ai('publish_page', { subject: title, title, html: floorPage(`<p>${title}</p>`) }, 'Claude'));
    expect(await up('Lake')).toContain('take_ask');
    const a = await waits(w); await a.ask(); expect(await up('Hill')).not.toContain('take_ask');
  });

  it('is told again, once, where it comes back without having taken it: the answer may never have reached it', async () => {
    const w = await world(), a = await waits(w), b = await waits(w), k = await w.say('Snow');
    expect(await a.ask()).toContain(k.id);
    // Another session of the same app is not told what this one was.
    expect(await b.ask()).toBe('');
    expect(await a.ask()).toContain(k.id); expect(await a.ask()).toBe('');
    expect((await w.mine())[0]).toMatchObject({ state: 'waiting', told: { app: 'Claude' } });
  });

  it('is told of what they said to it, or to none by name, and never of what they said to another', async () => {
    const w = await world(), a = await waits(w), k = await w.say('Snow', 'ChatGPT');
    expect(await a.ask()).toBe('');
    await w.app(`/api/asks/${k.id}/to`, { to: 'Claude' }); expect(await a.ask()).toContain(k.id);
    // Said to another and back again: it hears of it again.
    await w.app(`/api/asks/${k.id}/to`, { to: 'ChatGPT' }); expect(await a.ask()).toBe('');
    await w.app(`/api/asks/${k.id}/to`, { to: 'Claude' }); expect(await a.ask()).toContain(k.id);
  });

  it('and one that was sent it elsewhere has it alone', async () => {
    const w = await world(), a = await waits(w); await w.hear();
    await w.say('Snow'); expect(w.events()).toHaveLength(1); expect(await a.ask()).toBe('');
  });

  it('opens for the one it was given to, while it may act for them; a day after it was last listened at, and thirty in all', async () => {
    const w = await world(), a = await waits(w), gone = async (url = a.at): Promise<boolean> => (await (await a.open(20, url)).text()).includes(OVER);
    expect(await gone(a.at.slice(0, -1) + (a.at.endsWith('0') ? '1' : '0'))).toBe(true); expect(await gone()).toBe(false);
    expect(JSON.stringify(w.raw.prepare('SELECT * FROM ask_waits').all())).not.toContain(a.at.split('/').at(-1)!);
    await switchApp(w.db, 'Ana', 'Claude', 'off'); expect(await gone()).toBe(true); await switchApp(w.db, 'Ana', 'Claude', 'on'); expect(await gone()).toBe(false);
    const day = 24 * 60 * 60_000; w.raw.prepare('UPDATE ask_waits SET until = ?').run(Date.now() + 1000); expect(await gone()).toBe(false);
    expect((w.raw.prepare('SELECT until FROM ask_waits').get() as { until: number }).until).toBeGreaterThan(Date.now() + day - 5000);
    w.raw.prepare('UPDATE ask_waits SET made_at = ?').run(Date.now() - 30 * day + 60_000); await gone(); expect((w.raw.prepare('SELECT until FROM ask_waits').get() as { until: number }).until).toBeLessThan(Date.now() + 61_000);
    w.raw.prepare('UPDATE ask_waits SET until = ?').run(Date.now() - 1); expect(await gone()).toBe(true);
    const b = await waits(w); await switchApp(w.db, 'Ana', 'Claude', 'disconnect'); expect(await gone(b.at)).toBe(true);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM ask_waits').get()).toEqual({ n: 0 });
    // An address from before (/mcp/wait/…): no longer an address at all.
    expect(await waitFor(new Request(a.at.replace('/hear/', '/wait/')), w.env, undefined, 20)).toBeNull();
  });

  it('is shown as hearing them while it does, and for the little while in which it comes again', async () => {
    const w = await world(), b = belfry(); Object.assign(w.env, { BELL: b.BELL }); const of = async () => (await connected(w.db, 'Ana')).find((x) => x.name === 'Claude')!.hears;
    const a = await waits(w); expect(await of()).toBeUndefined();
    const told = (await a.open(60_000)).text(); expect(await of()).toBe('on'); await w.say('Snow'); await told; expect(await of()).toBe('on');
    w.raw.prepare('UPDATE ask_waits SET seen_at = ?').run(Date.now() - 3 * 60_000); expect(await of()).toBeUndefined();
  });

  it('its command ends when there is something to say, and goes on over an empty answer and a dropped line', async () => {
    const w = await world(), a = await waits(w), line = said(a.o).split('\n').find((l) => l.includes('curl'))!;
    const dir = mkdtempSync(join(tmpdir(), 'wait-'));
    writeFileSync(join(dir, 'curl'), `#!/bin/sh\nn=$(cat ${dir}/n 2>/dev/null || echo 0); echo $((n+1)) > ${dir}/n\ncase $n in 0) printf '\\n\\n';; 1) printf '\\n'; exit 7;; 2) exit 22;; *) printf '\\n\\nThey said "Snow"\\n';; esac\n`, { mode: 0o755 });
    writeFileSync(join(dir, 'sleep'), '#!/bin/sh\n', { mode: 0o755 });
    for (const sh of ['bash', 'sh']) { rmSync(join(dir, 'n'), { force: true }); expect(execFileSync(sh, ['-c', line], { env: { PATH: `${dir}:/usr/bin:/bin` }, timeout: 5000 }).toString().trim()).toBe('They said "Snow"'); expect(readFileSync(join(dir, 'n'), 'utf8').trim()).toBe('4'); }
  });
});

describe('what is known of each AI of theirs', () => {
  const of = async (w: Awaited<ReturnType<typeof world>>, name = 'Claude') => (await team(w.db, 'Ana', '')).find((x) => x.name === name)!;

  it('says it is at work only once it took what they said, on which work, and until it is not heard from', async () => {
    const w = await world(), k = await w.say('Snow');
    expect((await of(w)).doing).toBeUndefined();
    await w.ai('take_ask', { id: k.id }, 'Claude');
    expect((await of(w)).doing).toEqual([{ ask: k.id, page: w.page, as: w.page, title: 'Paper boats', words: 'Snow', since: expect.any(Number) }]);
    expect((await of(w, 'ChatGPT')).doing).toBeUndefined();
    w.raw.prepare('UPDATE asks SET heard_at = ?').run(Date.now() - QUIET_MS); expect((await of(w)).doing).toBeUndefined();
  });

  it('says the last it put up, of what is still there, in its own words', async () => {
    const w = await world(), k = await w.say('Snow');
    expect((await of(w)).did).toBeUndefined(); expect((await of(w, 'ChatGPT')).did).toMatchObject({ page: w.page, title: 'Paper boats' });
    await w.ai('take_ask', { id: k.id }, 'Claude'); await w.ai('update_page', { id: w.page, ask: k.id, html: floorPage('<p>boats in snow</p>'), change_description: 'It snows on the sea' }, 'Claude'); await pressKeep(w.env, w.page);
    expect(await of(w)).toMatchObject({ did: { page: w.page, title: 'Paper boats', said: 'It snows on the sea', at: expect.any(Number) } }); expect((await of(w)).doing).toBeUndefined();
    w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(w.page); expect((await of(w)).did).toBeUndefined();
  });

  it('says the model it last said it was, as it took an ask or as it sent a page, and never one it did not say', async () => {
    const w = await world(), k = await w.say('Snow');
    expect((await of(w)).runs).toBeUndefined();
    await w.ai('take_ask', { id: k.id, model: 'claude-opus-5-6', thinking: 'medium' }, 'Claude');
    expect((await of(w)).runs).toEqual({ model: 'claude-opus-5-6', thinking: 'medium', at: expect.any(Number) }); expect((await of(w, 'ChatGPT')).runs?.model).not.toBe('claude-opus-5-6');
    // What sent it is what made it, where that is another.
    await w.ai('update_page', { id: w.page, ask: k.id, html: floorPage('<p>boats in snow</p>'), change_description: 'It snows on the sea', model: 'claude-sonnet-5-6' }, 'Claude');
    expect((await of(w)).runs).toEqual({ model: 'claude-sonnet-5-6', at: expect.any(Number) });
  });

  it('is what the app is told of them, and of someone signed out nothing', async () => {
    const w = await world(), at = async (cookie: string) => (await (await connector(new Request(ORIGIN + '/api/connectors', { headers: { cookie } }), w.env as never))!.json() as { apps: { name: string; did?: object }[] }).apps;
    expect((await at('tf_sess=cookie-of-Ana-123456')).find((a) => a.name === 'ChatGPT')!.did).toBeDefined(); expect(await at('')).toEqual([]);
  });
});

describe('an app whose own address starts work', () => {
  const URL_C = 'https://api.example.com/run/1', KEY = 'sk-run-0123456789abcdef', form = (o: Record<string, string>) => new URLSearchParams(o);
  const world2 = async () => {
    const w = await world(), cookie = { cookie: 'tf_sess=cookie-of-Ana-123456' };
    const see = async (): Promise<string> => (await (await connector(new Request(ORIGIN + '/mcp/doctor', { headers: cookie }), w.env as never))!.text());
    const press = async (o: Record<string, string>): Promise<Response> => { const csrf = /name="csrf" value="([^"]+)"/.exec(await see())![1]!; return (await connector(new Request(ORIGIN + '/mcp/doctor', { method: 'POST', headers: cookie, body: form({ csrf, app: 'c_1', ...o }) }), w.env as never))!; };
    const heard = async () => (await connected(w.db, 'Ana')).find((x) => x.name === 'Claude')!.hears;
    return { ...w, see, press, heard, calls: () => w.got.filter((g) => g.url === URL_C) };
  };

  it('is called once with their words, the moment they say them, and is said to hear from then on', async () => {
    const w = await world2(); expect(await w.see()).toContain('Call it when I speak');
    expect((await w.press({ act: 'call', call: `${URL_C}\n${KEY}` })).status).toBe(303); expect(await w.heard()).toBeUndefined(); expect(w.calls()).toHaveLength(0);
    const k = await w.say('Snow', 'Claude'), [c, ...more] = w.calls(); expect(more).toEqual([]);
    expect(c!.h.get('authorization')).toBe('Bearer ' + KEY); expect(c!.init.redirect).toBe('manual'); expect(c!.body).toMatchObject({ ask: k.id, words: 'Snow' }); expect((c!.body as { text?: string }).text).toContain(k.id);
    expect((await w.mine())[0]).toMatchObject({ state: 'waiting', told: { app: 'Claude' } }); expect(await w.heard()).toBe('on');
    // The key is on no page and in no row as it is.
    expect(await w.see()).not.toMatch(/sk-run|api\.example/); expect(JSON.stringify(w.raw.prepare('SELECT * FROM event_subs').all())).not.toMatch(/sk-run|api\.example/);
  });

  it('is not called for what they said to another, nor once it is off, let go or disconnected', async () => {
    const w = await world2(), set = () => w.press({ act: 'call', call: `${URL_C} ${KEY}` }), put = (on: boolean) => switchApp(w.db, 'Ana', 'Claude', on ? 'on' : 'off');
    await set(); await w.say('Rain', 'ChatGPT'); expect(w.calls()).toHaveLength(0);
    await put(false); await w.say('Snow'); expect(w.calls()).toHaveLength(0); await put(true);
    await w.press({ act: 'uncall' }); await w.say('Hail'); expect(w.calls()).toHaveLength(0);
    await set(); await switchApp(w.db, 'Ana', 'Claude', 'disconnect'); await w.say('Fog'); expect(w.calls()).toHaveLength(0);
    // Gone with the connection, and there is no setting one for an app that is not theirs.
    await set(); expect(w.raw.prepare('SELECT COUNT(*) AS n FROM event_subs').get()).toEqual({ n: 0 });
  });

  it('is never called twice for the same words, and is let go where it does not answer three times', async () => {
    const w = await world2(); await w.press({ act: 'call', call: `${URL_C} ${KEY}` });
    w.next.set(URL_C, ['down', 500, 302]);
    for (const [i, x] of ['Snow', 'Rain', 'Hail'].entries()) { const k = await w.say(x, 'Claude'); expect(w.calls()).toHaveLength(i + 1); expect(k.id).toBeTruthy(); expect((await w.mine())[0]).not.toHaveProperty('told'); }
    expect(w.got.some((g) => g.url === URL_B)).toBe(false);
    await w.say('Fog', 'Claude'); expect(w.calls()).toHaveLength(3); expect(await w.heard()).toBeUndefined();
  });

  it('reads the address and the key however they were copied, and nothing that is not on the open web', () => {
    const both = { url: URL_C, key: KEY };
    for (const x of [`${URL_C}\n${KEY}`, `${KEY} ${URL_C}`, `curl -X POST '${URL_C}' \\\n  -H "Authorization: Bearer ${KEY}" \\\n -H "Content-Type: application/json" -d '{"text":"hello"}'`, `URL: ${URL_C}\nKey: ${KEY}`]) expect(calledOf(x), x).toEqual(both);
    for (const x of [URL_C, KEY, `http://api.example.com/x ${KEY}`, `https://127.0.0.1/x ${KEY}`, `https://localhost/x ${KEY}`, `https://10.0.0.1/ ${KEY}`, `https://a:b@api.example.com/ ${KEY}`, `https://api.example.com:8443/ ${KEY}`, '']) expect(calledOf(x), x).toBeNull();
  });
});
