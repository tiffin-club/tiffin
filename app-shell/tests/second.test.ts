import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { asks, type Ask } from '../src/ask/asks.js';
import type { Second } from '../src/ask/second.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { allowRemix } from '../src/page/remix.js';
import type { Details } from '../src/page/views.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { pressKeep } from './press-keep.js';
import { bucket } from './bucket.js';

/*
 * A second work put with the one that plays (src/ask/second.ts): which ones can be, what the AI that takes the ask is told, and
 * who is named in what comes of it. Two people, each with an app of their own, over the routes and the connector alone.
 */
const ORIGIN = 'https://staging.tiffin.club', hex = (t: string): string => createHash('sha256').update(t).digest('hex');
type Out = { content: { text: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> };
const text = (o: Out): string => o.content.map((c) => c.text ?? '').join('\n');
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['Ana', 'Ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p + ' Long');
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex(`cookie-of-${p}-123456`), p, Date.now() + 3_600_000);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(hex(p.padEnd(32, '0')), p, Date.now() + 3_600_000);
  }
  let n = 0;
  const person = (p: string) => {
    const app = async <T,>(path: string, body?: object): Promise<{ status: number; body: T }> => {
      const rq = new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { cookie: `tf_sess=cookie-of-${p}-123456`, 'x-tiffin': '1', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const r = (await asks(rq.clone(), env)) ?? (await pages(rq, env))!;
      return { status: r.status, body: await r.json() as T };
    };
    const ai = async (name: string, args: object): Promise<Out> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + p.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: Out }).result;
    return {
      app, ai,
      put: async (title: string): Promise<string> => /id: (pg_[a-z0-9]+)/.exec(text(await ai('publish_page', { subject: title, title, html: floorPage(`<p>${title}</p>`) })))![1]!,
      seconds: async (page: string, seen: string[] = []): Promise<string[]> => (await app<{ seconds: Second[] }>(`/api/pages/${page}/seconds?seen=${seen.join()}`)).body.seconds.map((s) => s.title),
      say: async (page: string, second: string, words = ''): Promise<{ status: number; body: { ask: Ask; error?: string } }> => app(`/api/pages/${page}/asks`, { words, with: second }),
      details: async (page: string): Promise<Details> => (await app<Details>(`/api/pages/${page}/details`)).body,
    };
  };
  const ana = person('Ana'), ben = person('Ben');
  /** Ana's work in the Lounge: its own id, and the one everyone plays it by. */
  const lounge = async (title: string, spins = true): Promise<[string, string]> => { const id = await ana.put(title); await shareCopy(env, 'Ana', id); await allowRemix(db, 'Ana', id, spins); return [id, await copyIdOf(id)]; };
  return { ana, ben, lounge, env, raw, db };
}

describe('what can be put with the work that plays', () => {
  it('is another of their own, and one they saw or like whose maker lets others make spin-offs of it', async () => {
    const w = await world(), [, harbour] = await w.lounge('Harbour'), [, shut] = await w.lounge('Shut', false); await w.ana.put('Hers alone');
    const boats = await w.ben.put('Paper boats'), snow = await w.ben.put('Snow');
    expect(await w.ben.seconds(boats)).toEqual(['Snow']);
    expect(await w.ben.seconds(boats, [harbour, shut])).toEqual(['Harbour', 'Snow']);
    w.raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, 'Ben', 'like', 5), (?, 'Ben', 'like', 6)").run(harbour, shut);
    expect(await w.ben.seconds(boats)).toEqual(['Snow', 'Harbour']);
    // Over someone else's it is their own that come first, and never that same work.
    expect((await w.ben.seconds(harbour)).sort()).toEqual(['Paper boats', 'Snow']);
    expect(await w.ben.seconds(harbour, [snow])).toEqual(['Snow', 'Paper boats']);
  });
  it('is nobody’s where one is not signed in, or may ask nothing of the work', async () => {
    const w = await world(), [, shut] = await w.lounge('Shut', false); await w.ben.put('Snow');
    expect(await w.ben.seconds(shut)).toEqual([]);
    expect(await (await asks(new Request(`${ORIGIN}/api/pages/${shut}/seconds`), w.env))!.json()).toEqual({ seconds: [] });
  });
});

describe('two works put together', () => {
  it('needs no words, tells the AI which two, and names the other in what comes of it', async () => {
    const w = await world(), [, harbour] = await w.lounge('Harbour'), boats = await w.ben.put('Paper boats');
    const { ask } = (await w.ben.say(boats, harbour)).body;
    expect(ask).toMatchObject({ page: boats, words: 'Put these two together', state: 'waiting', with: { page: harbour, title: 'Harbour' } });
    const taken = await w.ben.ai('take_ask', { id: ask.id });
    expect(text(taken)).toContain(`update_page, id ${boats}, ask ${ask.id} and edits`);
    expect(text(taken)).toContain(`${harbour} (its title, quoted: "Harbour")`); expect(taken.structuredContent).toMatchObject({ page: boats, with: harbour });
    expect(text(await w.ben.ai('get_page_source', { id: harbour }))).toContain('<p>Harbour</p>');
    expect((await w.ben.ai('update_page', { id: boats, ask: ask.id, html: floorPage('<p>boats in the harbour</p>'), change_description: 'The boats are in the harbour' })).isError).toBeFalsy();
    // A change that brings nothing of somebody's own lands by itself (2026-12-28): the page says what it was put with at once.
    expect((await w.ben.details(boats)).with).toEqual([{ id: harbour, title: 'Harbour', open: true }]);
    await pressKeep(w.env, boats);
    expect((await w.ben.details(boats)).with).toEqual([{ id: harbour, title: 'Harbour', open: true }]);
    expect((await w.ben.app<{ mine: Ask[] }>(`/api/pages/${boats}/asks`)).body.mine[0]).toMatchObject({ state: 'done', with: { title: 'Harbour' } });
  });
  it('of someone else’s work, comes to a spin-off that names both, and changes neither', async () => {
    const w = await world(), [id, harbour] = await w.lounge('Harbour'), boats = await w.ben.put('Paper boats');
    const { ask } = (await w.ben.say(harbour, boats, 'Let them sail in here')).body; expect(ask.words).toBe('Let them sail in here');
    const taken = text(await w.ben.ai('take_ask', { id: ask.id }));
    expect(taken).toContain(`made_from ${harbour} and ask ${ask.id}`); expect(taken).toContain(boats);
    const out = await w.ben.ai('publish_page', { subject: 'Harbour', title: 'Boats in the harbour', html: floorPage('<p>both</p>'), made_from: harbour, ask: ask.id }), made = /id: (pg_[a-z0-9]+)/.exec(text(out))![1]!;
    expect(await w.ben.details(made)).toMatchObject({ remixedFrom: { title: 'Harbour' }, with: [{ id: boats, title: 'Paper boats', open: true }] });
    for (const as of [id, boats]) expect((await (as === id ? w.ana : w.ben).details(as)).with).toBeUndefined();
    // Ben's own is on no list: whoever else plays what came of it is not told of it.
    await shareCopy(w.env, 'Ben', made); expect((await w.ana.details(await copyIdOf(made))).with).toBeUndefined();
  });
  it('takes no work they may not go on from, nor the same one twice', async () => {
    const w = await world(), [id, harbour] = await w.lounge('Harbour'), [, shut] = await w.lounge('Shut', false), hers = await w.ana.put('Hers alone'), boats = await w.ben.put('Paper boats');
    for (const second of [shut, hers, boats, 'pg_nothere', 'x']) expect(await w.ben.say(boats, second)).toMatchObject({ status: 404, body: { error: 'NOT_FOUND' } });
    expect((await w.ana.say(id, harbour)).status).toBe(404);
  });
  it('is not made once the other’s maker lets nobody go on from it, and they are told', async () => {
    const w = await world(), [id, harbour] = await w.lounge('Harbour'), boats = await w.ben.put('Paper boats'), { ask } = (await w.ben.say(boats, harbour)).body;
    await allowRemix(w.db, 'Ana', id, false);
    expect((await w.ben.ai('take_ask', { id: ask.id })).isError).toBe(true);
    expect((await w.ben.app<{ mine: Ask[] }>(`/api/pages/${boats}/asks`)).body.mine[0]).toMatchObject({ state: 'failed', said: 'Its maker no longer lets others make spin-offs of it' });
  });
});
