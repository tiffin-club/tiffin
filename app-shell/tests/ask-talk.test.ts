import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { asks, type Ask } from '../src/ask/asks.js';
import { didOf, type Line } from '../src/ask/talk.js';
import { waitFor } from '../src/connector/wait.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * What is said back and forth over an ask (src/ask/talk.ts): the AI that took it answers in its own words, what it does here is seen
 * as it does it, and what the person adds reaches it with its next call. One person with two apps, over the routes and the connector.
 */
const ORIGIN = 'https://staging.tiffin.club', hex = (t: string): string => createHash('sha256').update(t).digest('hex');
function bucket() {
  const kept = new Map<string, Uint8Array>(), enc = (s: string): Uint8Array => new TextEncoder().encode(s), dec = (b: Uint8Array): string => new TextDecoder().decode(b);
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}
type Out = { content: { text: string }[]; isError?: boolean };
const text = (o: Out): string => o.content.map((c) => c.text ?? '').join('\n');
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0), ('c_2', 'ChatGPT', '[]', 0)").run();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('Ana', 'a@x', 'Ana Long', '', 0)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex('cookie-of-Ana-123456'), 'Ana', Date.now() + 3_600_000);
  for (const [app, id] of [['Claude', 'c_1'], ['ChatGPT', 'c_2']]) for (const kind of ['access', 'refresh']) raw.prepare('INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, ?, ?, ?, ?)').run(hex(`Ana-${app}`.padEnd(32, '0') + (kind === 'access' ? '' : 'r')), kind, 'Ana', id!, Date.now() + 3_600_000);
  let n = 0;
  const app = async <T,>(path: string, body?: object): Promise<{ status: number; body: T }> => {
    const rq = new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { cookie: 'tf_sess=cookie-of-Ana-123456', 'x-tiffin': '1', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const r = (await asks(rq.clone(), env)) ?? (await pages(rq, env))!;
    return { status: r.status, body: await r.json() as T };
  };
  const ai = async (name: string, args: object, who = 'Claude'): Promise<Out> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `Ana-${who}`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env))!.json()) as { result: Out }).result;
  const put = async (title: string): Promise<string> => /id: (pg_[a-z0-9]+)/.exec(text(await ai('publish_page', { subject: title, title, html: floorPage(`<p>${title}</p>`) })))![1]!;
  const say = async (page: string, words: string): Promise<Ask> => (await app<{ ask: Ask }>(`/api/pages/${page}/asks`, { words })).body.ask;
  const talk = async (page: string, i = 0): Promise<Line[]> => (await app<{ mine: Ask[] }>(`/api/pages/${page}/asks`)).body.mine[i]?.talk ?? [];
  return { app, ai, put, say, talk, env, raw, db };
}

describe('an AI that has an ask', () => {
  it('answers in its own words, where the person said it, and the first word takes it', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    const taken = await w.ai('take_ask', { id: a.id, say: 'Dusk rather than noon,\n  and the type stays.' });
    expect(text(taken)).toContain('"Warmer light"'); expect(taken.isError).toBeFalsy();
    expect((await w.talk(id)).filter((l) => l.who === 'ai')).toMatchObject([{ who: 'ai', app: 'Claude', words: 'Dusk rather than noon,\nand the type stays.' }]);
    // Once it has it, a word is only that: what it was given the first time is not sent again.
    const next = await w.ai('take_ask', { id: a.id, say: 'The sea is done.' });
    expect(text(next)).not.toContain('"Warmer light"'); expect(text(next)).toMatch(/They read it where they are/);
    expect((await w.talk(id)).filter((l) => l.who === 'ai').map((l) => l.words)).toEqual(['Dusk rather than noon,\nand the type stays.', 'The sea is done.']);
  });
  it('is asked to say first what it takes the words to mean', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    expect(text(await w.ai('take_ask', { id: a.id }))).toMatch(/Before you begin, call this again with say/);
    expect(text(await w.ai('take_ask', { id: a.id }))).toMatch(/with say/);
  });
  it('is seen at what it does here, each thing once in a row, and never at what it did for another page', async () => {
    const w = await world(), id = await w.put('Paper boats'), other = await w.put('Night harbour'), a = await w.say(id, 'Warmer light');
    await w.ai('take_ask', { id: a.id }); await w.ai('get_page_source', { id }); await w.ai('get_page_source', { id }); await w.ai('get_page_source', { id: other });
    expect((await w.talk(id)).map((l) => [l.who, l.words])).toEqual([['did', 'read']]);
    await w.ai('find_in_lounge', { q: 'sea' });
    expect((await w.talk(id)).map((l) => l.words)).toEqual(['read', 'studied']);
    expect([didOf('preview_page'), didOf('update_page'), didOf('publish_page'), didOf('my_tiffins'), didOf('take_ask')]).toEqual(['played', 'sent', 'sent', null, null]);
  });
  it('says nothing over what another has, or what was stopped', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    await w.ai('take_ask', { id: a.id }); expect((await w.ai('take_ask', { id: a.id, say: 'Mine now' }, 'ChatGPT')).isError).toBe(true);
    await w.app(`/api/asks/${a.id}/stop`, {}); expect((await w.ai('take_ask', { id: a.id, say: 'Nearly there' })).isError).toBe(true);
    expect((await w.talk(id)).filter((l) => l.who === 'ai')).toEqual([]);
  });
});

describe('what the person adds', () => {
  it('reaches the AI with its next call, whatever that is, once, and is seen to have', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    await w.ai('take_ask', { id: a.id });
    const more = await w.app<{ ask: Ask }>(`/api/asks/${a.id}/more`, { words: 'And  slower' });
    expect(more.status).toBe(200); expect(more.body.ask.talk).toMatchObject([{ who: 'person', words: 'And slower' }]); expect(more.body.ask.talk![0]!.told).toBeUndefined();
    expect(text(await w.ai('get_page_source', { id }, 'ChatGPT'))).not.toContain('And slower');
    expect(text(await w.ai('get_page_source', { id }))).toContain('"And slower"');
    expect((await w.talk(id)).find((l) => l.who === 'person')!.told).toBeGreaterThan(0);
    expect(text(await w.ai('get_page_source', { id }))).not.toContain('And slower');
  });
  it('is given with the words themselves where none has taken them yet', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    await w.app(`/api/asks/${a.id}/more`, { words: 'And slower' });
    const taken = text(await w.ai('take_ask', { id: a.id }));
    expect(taken).toContain('"Warmer light"'); expect(taken.split('"And slower"')).toHaveLength(2);
  });
  it('said as the page was being sent, is heard with the answer to that', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    await w.ai('take_ask', { id: a.id }); await w.app(`/api/asks/${a.id}/more`, { words: 'And slower' });
    const up = text(await w.ai('update_page', { id, ask: a.id, html: floorPage('<p>dusk</p>'), change_description: 'Dusk' }));
    expect(up).toContain('"And slower"'); expect((await w.talk(id)).map((l) => l.words)).toEqual(['And slower', 'sent']);
  });
  it('ends the wait of an app that waits at its address', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    const at = /\/mcp\/wait\/[0-9a-f]{64}/.exec(text(await w.ai('take_ask', { wait: true })))![0];
    await w.ai('take_ask', { id: a.id }); await w.app(`/api/asks/${a.id}/more`, { words: 'And slower' });
    const r = (await waitFor(new Request(ORIGIN + at), w.env, async () => undefined, 2))!;
    expect(r.status).toBe(200); expect(await r.text()).toContain('"And slower"');
  });
  it('is only for an ask of theirs that is not over, and has words', async () => {
    const w = await world(), id = await w.put('Paper boats'), a = await w.say(id, 'Warmer light');
    expect((await w.app(`/api/asks/${a.id}/more`, { words: '  ' })).status).toBe(400);
    await w.app(`/api/asks/${a.id}/stop`, {});
    expect((await w.app(`/api/asks/${a.id}/more`, { words: 'And slower' })).status).toBe(404);
  });
});
