import { createHash } from 'node:crypto';
import { PROPOSED } from '../src/ask/proposed.js';
import { describe, expect, it } from 'vitest';
import { asks, ASKS_A_MINUTE, LEFT, PAGE_ASKS_A_MINUTE, QUIET_MS, WAITING_TTL, type Ask, type Beside } from '../src/ask/asks.js';
import { askTicket } from '../src/ask/ticket.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { linkKey } from '../src/page/link.js';
import { allowRemix } from '../src/page/remix.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * What a person says to a work while it plays (src/ask/asks.ts): it waits for an AI of theirs, which takes it and sends the
 * page it comes to. Two people, each with an app of their own, over the routes and the connector alone.
 */
const ORIGIN = 'https://staging.tiffin.club';
const hex = (t: string): string => createHash('sha256').update(t).digest('hex');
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
type Out = { content: { text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0), ('c_2', 'ChatGPT', '[]', 0)").run();
  for (const p of ['Ana', 'Ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p + ' Long');
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex(`cookie-of-${p}-123456`), p, Date.now() + 3_600_000);
    for (const [app, id] of [['Claude', 'c_1'], ['ChatGPT', 'c_2']]) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, ?, ?)").run(hex(`${p}-${app}`.padEnd(32, '0')), p, id!, Date.now() + 3_600_000);
  }
  let n = 0;
  /** A person, in the app, and with an AI of theirs. */
  const person = (p: string) => ({
    app: async <T,>(path: string, body?: object): Promise<{ status: number; body: T }> => {
      const rq = new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { cookie: `tf_sess=cookie-of-${p}-123456`, 'x-tiffin': '1', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const r = (await asks(rq.clone(), env)) ?? (await pages(rq, env))!;
      return { status: r.status, body: await r.json() as T };
    },
    ai: async (name: string, args: object, app = 'Claude', at = env): Promise<Out> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `${p}-${app}`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), at)).json()) as { result: Out }).result,
  });
  const ana = person('Ana'), ben = person('Ben');
  const put = async (who: typeof ana, title: string, more: object = {}): Promise<string> => /id: (pg_[a-z0-9]+)/.exec((await who.ai('publish_page', { subject: title, title, html: floorPage(`<p>${title}</p>`), ...more })).content[0]!.text)![1]!;
  const say = async (who: typeof ana, page: string, words: string): Promise<Ask> => (await who.app<{ ask: Ask }>(`/api/pages/${page}/asks`, { words })).body.ask;
  const on = async (who: typeof ana, page: string): Promise<{ mine: Ask[]; beside: Beside[]; shown: Ask[] }> => (await who.app<{ mine: Ask[]; beside: Beside[]; shown: Ask[] }>(`/api/pages/${page}/asks`)).body;
  /** Ana's work in the Lounge, open to spin-offs: its own id, and the one everyone plays it by. */
  const open = async (title: string): Promise<[string, string]> => { const id = await put(ana, title); await shareCopy(env, 'Ana', id); await allowRemix(db, 'Ana', id, true); return [id, await copyIdOf(id)]; };
  return { ana, ben, put, say, on, open, env, raw, db };
}
/** The same database a moment away, as it is where it runs: two calls at once then stand between each other's steps. */
const late = (db: D1Database): D1Database => {
  const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 2));
  const of = (st: D1PreparedStatement): D1PreparedStatement => new Proxy(st, { get: (t, k) => (k === 'bind' ? (...a: unknown[]) => of(t.bind(...a)) : k === 'first' || k === 'all' || k === 'run' ? async (...a: unknown[]) => { await pause(); const out = await (t[k] as (...x: unknown[]) => Promise<unknown>)(...a); await pause(); return out; } : Reflect.get(t, k))});
  return new Proxy(db, { get: (t, k) => (k === 'prepare' ? (q: string) => of(t.prepare(q)) : typeof Reflect.get(t, k) === 'function' ? (Reflect.get(t, k) as (...x: unknown[]) => unknown).bind(t) : Reflect.get(t, k)) });
};
const text = (o: Out): string => o.content.map((c) => c.text ?? '').join('\n');

describe('said to a page of their own', () => {
  it('waits, is taken by the AI that calls for it, and is done when the page it sends is up', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    const said = await w.say(w.ana, id, '  Make the sea   warmer ');
    expect(said).toMatchObject({ page: id, words: 'Make the sea warmer', state: 'waiting' }); expect(said.app).toBeUndefined();
    // Any AI of theirs finds it, by the list it already reads too.
    expect(text(await w.ana.ai('take_ask', {}))).toContain(`${said.id}, on ${id}`);
    expect(text(await w.ana.ai('my_tiffins', {}))).toContain('"Make the sea warmer"');
    expect((await w.on(w.ana, id)).mine[0]!.state).toBe('waiting');
    const taken = await w.ana.ai('take_ask', { id: said.id, model: 'claude-opus-5-6', thinking: 'medium' });
    expect(text(taken)).toContain('"Make the sea warmer"'); expect(text(taken)).toContain(`update_page, id ${id}, ask ${said.id} and edits`);
    expect((await w.on(w.ana, id)).mine[0]).toMatchObject({ state: 'taken', app: 'Claude', model: 'claude-opus-5-6', thinking: 'medium' });
    const up = await w.ana.ai('update_page', { id, ask: said.id, html: floorPage('<p>dusk</p>'), change_description: 'The sea at dusk' });
    expect(up.isError).toBeFalsy();
    // A change that brings nothing of somebody's own lands by itself (2026-12-28): the ask is done at once, no keep to wait for.
    expect((await w.on(w.ana, id)).mine).toMatchObject([{ state: 'done', app: 'Claude', model: 'claude-opus-5-6', made: { page: id, version: 2, before: 1 }, said: 'The sea at dusk' }]);
    await pressKeep(w.env, id);
    expect((await w.on(w.ana, id)).mine).toMatchObject([{ state: 'done', made: { page: id, version: 2, before: 1 } }]);
    expect(text(await w.ana.ai('take_ask', { id: said.id }))).toContain('That ask is over');
  });
  it('said over an earlier version of it, tells the AI which one they had on the stage, and that one is what it reads', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    await w.ana.ai('update_page', { id, html: floorPage('<p>night</p>'), change_description: 'Night' }); await pressKeep(w.env, id);
    const over = async (from: unknown, page = id, who = w.ana): Promise<Ask> => (await who.app<{ ask: Ask }>(`/api/pages/${page}/asks`, { words: 'Two more boats', from })).body.ask;
    const first = await over(1); expect(first).toMatchObject({ from: 1 });
    const taken = await w.ana.ai('take_ask', { id: first.id });
    expect(text(taken)).toContain(`${id}@1: start from that one`); expect(text(taken)).toContain(`update_page, id ${id}, ask ${first.id} and edits`);
    expect(text(await w.ana.ai('get_page_source', { id: `${id}@1` }))).toContain('<p>Paper boats</p>');
    // What changes of it, sent alone, goes into that one too.
    expect(text(await w.ana.ai('update_page', { id, ask: first.id, change_description: 'More', edits: [{ find: '<p>Paper boats</p>', put: '<p>More boats</p>' }] }))).toMatch(/is changed under the same link/);
    expect(text(await w.ana.ai('get_page_source', { id, find: ['boats</p>'] }))).toContain('<p>More boats</p>');
    // The one everyone has (the version it is now), one that is not there, and no number at all: the page as it is, and nothing said of versions.
    const latest = (w.raw.prepare('SELECT MAX(version) AS v FROM page_versions WHERE page_id = ?').get(id) as { v: number }).v;
    for (const from of [latest, 9, '1', null]) { const a = await over(from); expect(a.from).toBeUndefined(); expect(text(await w.ana.ai('take_ask', { id: a.id }))).not.toContain('start from that one'); }
  });
  it('said to someone else’s work, never names a version of it: what it was before is its maker’s', async () => {
    const w = await world(), [id, pub] = await w.open('Harbour');
    await w.ana.ai('update_page', { id, html: floorPage('<p>night</p>'), change_description: 'Night' }); await pressKeep(w.env, id);
    const said = (await w.ben.app<{ ask: Ask }>(`/api/pages/${pub}/asks`, { words: 'Snow', from: 1 })).body.ask;
    expect(said.words).toBe('Snow'); expect(said.from).toBeUndefined(); expect(text(await w.ben.ai('take_ask', { id: said.id }))).not.toContain('@1');
  });
  it('says whose hands the page has been in, to its maker alone: whose draft it was, and who took it over', async () => {
    const w = await world(), hands = async (who: typeof w.ana, id: string) => (await who.app<{ hands?: { v: number; app: string }[] }>(`/api/pages/${id}/asks`)).body.hands;
    const [id] = await w.open('Tide');
    expect(await hands(w.ana, id)).toEqual([{ v: 1, app: 'Claude' }]);
    for (const [app, words] of [['Claude', 'Calmer'], ['ChatGPT', 'Alive'], ['ChatGPT', 'Slower']] as const) {
      await w.ana.ai('update_page', { id, html: floorPage(`<p>${words}</p>`), change_description: words }, app); await pressKeep(w.env, id);
    }
    expect(await hands(w.ana, id)).toEqual([{ v: 1, app: 'Claude' }, { v: 3, app: 'ChatGPT' }]);
    expect(await hands(w.ben, id)).toBeUndefined();
  });
  it('is known by the page alone, for an app whose list of tools is from before', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), said = await w.say(w.ana, id, 'Snow');
    expect(text(await w.ana.ai('tiffin_pages', { tiffin: said.id }, 'ChatGPT'))).toContain('"Snow"');
    await w.ana.ai('publish_page', { tiffin: `${id} update: It snows`, title: 'Paper boats', html: floorPage('<p>snow</p>') }, 'ChatGPT');
    expect((await w.on(w.ana, id)).mine).toMatchObject([{ state: 'done', app: 'ChatGPT', said: 'It snows' }]);
  });
  it('two at once do not write over each other: the second reads the first’s change before its own goes up', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), a = await w.say(w.ana, id, 'Warmer'), b = await w.say(w.ana, id, 'Slower');
    await w.ana.ai('take_ask', { id: a.id }); await w.ana.ai('take_ask', { id: b.id }, 'ChatGPT');
    await w.ana.ai('update_page', { id, ask: a.id, html: floorPage('<p>warm</p>'), change_description: 'Warmer' });
    const late = { id, ask: b.id, html: floorPage('<p>slow</p>'), change_description: 'Slower' };
    const told = await w.ana.ai('update_page', late, 'ChatGPT');
    expect(told.isError).toBe(true); expect(text(told)).toContain('the page moved on since you took this ask ("Warmer")');
    expect((await w.on(w.ana, id)).mine.map((x) => x.state).sort()).toEqual(['done', 'taken']);
    expect((await w.ana.ai('update_page', { ...late, html: floorPage('<p>warm and slow</p>') }, 'ChatGPT')).isError).toBeFalsy();
    // Each is its own version, in the order they landed: the first went up before the second was read again.
    await pressKeep(w.env, id);
    expect((await w.on(w.ana, id)).mine.map((x) => x.made?.version).sort()).toEqual([2, 3]);
  });
});

describe('said to someone else’s work', () => {
  it('makes nothing until their AI sends it, and then their own spin-off, of the version it read', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour');
    const said = await w.say(w.ben, seen, 'Snow on the harbour');
    expect(said).toMatchObject({ page: id, state: 'waiting' });
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM pages WHERE made_by = 'Ben'").get()).toEqual({ n: 0 });
    const taken = text(await w.ben.ai('take_ask', { id: said.id }));
    expect(taken).toContain(`publish_page, made_from ${seen} and ask ${said.id}`);
    expect(text(await w.ben.ai('get_page_source', { id: seen }))).toContain('Night harbour');
    // Its maker changes it meanwhile: Ben's is of what his AI read, and both stand.
    await w.ana.ai('update_page', { id, html: floorPage('<p>lamps</p>'), change_description: 'Lamps lit' }); await pressKeep(w.env, id);
    const mine = await w.put(w.ben, 'Snow harbour', { made_from: seen, ask: said.id, change_description: 'Snow, and quieter' });
    expect(w.raw.prepare('SELECT remixed_from AS f, remixed_version AS v FROM pages WHERE id = ?').get(mine)).toEqual({ f: id, v: 1 });
    for (const page of [seen, mine]) expect((await w.on(w.ben, page)).mine).toMatchObject([{ state: 'done', made: { page: mine, version: 1 }, said: 'Snow, and quieter' }]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(id)).toEqual({ n: 2 });
  });
  it('is answered from an old list too, the ask where the tiffin’s id goes', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour'), said = await w.say(w.ben, seen, 'Snow');
    expect(text(await w.ben.ai('tiffin_pages', { tiffin: said.id }, 'ChatGPT'))).toContain(`publish_page, tiffin "${said.id}"`);
    expect((await w.ben.ai('publish_page', { tiffin: said.id, title: 'Snow harbour', html: floorPage('<p>snow</p>') }, 'ChatGPT')).isError).toBeFalsy();
    expect((await w.on(w.ben, seen)).mine).toMatchObject([{ state: 'done', app: 'ChatGPT' }]);
    expect(w.raw.prepare("SELECT remixed_from AS f FROM pages WHERE made_by = 'Ben'").get()).toEqual({ f: id });
  });
  it('is not taken of a work that is not open, and says so where they said it when it is shut meanwhile', async () => {
    const w = await world(), shut = await w.put(w.ana, 'Diary');
    expect((await w.ben.app(`/api/pages/${shut}/asks`, { words: 'Snow' })).status).toBe(404);
    const [id, seen] = await w.open('Night harbour'), said = await w.say(w.ben, seen, 'Snow');
    await allowRemix(w.db, 'Ana', id, false);
    expect(text(await w.ben.ai('take_ask', { id: said.id }))).toContain('no longer lets others');
    expect((await w.on(w.ben, seen)).mine).toMatchObject([{ state: 'failed', said: 'Its maker no longer lets others make spin-offs of it' }]);
  });
  it('played by a link, is read by the AI that takes the ask, for as long as the link lives and the ask is open', async () => {
    const w = await world(), id = await w.put(w.ana, 'Night harbour'); await allowRemix(w.db, 'Ana', id, true);
    const k = await linkKey(w.env, id, 1);
    expect((await w.ben.ai('get_page_source', { id })).isError).toBe(true);
    const said = (await w.ben.app<{ ask: Ask }>(`/api/pages/${id}/asks?k=${k}`, { words: 'Snow' })).body.ask;
    await w.ben.ai('take_ask', { id: said.id });
    expect((await w.ben.ai('get_page_source', { id })).isError).toBeFalsy();
    w.raw.prepare('UPDATE pages SET link_gen = -1 WHERE id = ?').run(id);
    expect((await w.ben.ai('get_page_source', { id })).isError).toBe(true);
    w.raw.prepare('UPDATE pages SET link_gen = 1 WHERE id = ?').run(id);
    await w.ben.app(`/api/asks/${said.id}/stop`, {});
    expect((await w.ben.ai('get_page_source', { id })).isError).toBe(true);
  });
  it('played by a link alone, comes to a spin-off that tells its maker which work it is of, and no one else, for as long as that link lives', async () => {
    const w = await world(), id = await w.put(w.ana, 'Night harbour'); await allowRemix(w.db, 'Ana', id, true);
    const said = (await w.ben.app<{ ask: Ask }>(`/api/pages/${id}/asks?k=${await linkKey(w.env, id, 1)}`, { words: 'Snow' })).body.ask;
    const up = await w.ben.ai('publish_page', { subject: 'Snow harbour', title: 'Snow harbour', html: floorPage('<p>snow</p>'), made_from: id, ask: said.id, change_description: 'Snow, and quieter' });
    const mine = up.structuredContent!.page as string;
    type Node = { handle: string; made_from: string | null };
    const from = async (who: typeof w.ana, page = mine): Promise<unknown> => (await who.app<{ remixedFrom?: unknown }>(`/api/pages/${page}/details`)).body.remixedFrom;
    const line = async (): Promise<{ nodes: Node[]; from?: unknown }> => (await w.ben.app<{ nodes: Node[]; from?: unknown }>(`/api/pages/${mine}/line`)).body;
    const card = async () => (await w.ben.ai('open_page', { page: mine })).structuredContent as { picture?: string; line?: { nodes: (Node & { picture?: string })[]; from?: unknown } };
    // By its name, with no way there: they hold no key to it any more.
    const named = { id, title: 'Night harbour' };
    expect(up.structuredContent!.made_from).toContain(id);
    expect(await from(w.ben)).toEqual(named);
    expect(await line()).toMatchObject({ from: named, nodes: [{ handle: `${mine}@1`, made_from: id }] }); expect((await line()).nodes).toHaveLength(1);
    expect((await card()).line).toMatchObject({ from: named, nodes: [{ made_from: id }] });
    // tiffin's picture of a work just put up comes a moment after it: the line has where it will be, as the card has.
    const fresh = await card(); expect(fresh.picture).toContain(`/mcp/picture/${mine}/1/`); expect(fresh.line!.nodes[0]!.picture).toBe(fresh.picture);
    // Whoever they give theirs to is told of no work that its maker sent by a link.
    const k = await linkKey(w.env, mine, 1), seen = JSON.stringify(await Promise.all(['details', 'line'].map(async (at) => (await pages(new Request(`${ORIGIN}/api/pages/${mine}/${at}?k=${k}`), w.env))!.json())));
    expect(seen).toContain('"name":"Ben"'); expect(seen).not.toContain(id); expect(seen).not.toContain('Night harbour');
    // Another work of theirs, that did not come of it, says nothing.
    expect(await from(w.ben, await w.put(w.ben, 'Paper boats'))).toBeUndefined();
    // The link stopped, and a new one made since: neither is the link they came by.
    for (const gen of [-1, 2]) {
      w.raw.prepare('UPDATE pages SET link_gen = ? WHERE id = ?').run(gen, id);
      expect(await from(w.ben)).toBeUndefined();
      expect(await line()).not.toHaveProperty('from'); expect((await line()).nodes[0]!.made_from).toBeNull();
      expect(await card()).not.toHaveProperty('line');
    }
    // In the Lounge it is told to anyone, and stands in the line itself.
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    expect(await from(w.ben)).toEqual({ ...named, open: true });
    expect((await line()).nodes.map((n) => [n.handle, n.made_from])).toEqual([[id, null], [`${mine}@1`, id]]); expect(await line()).not.toHaveProperty('from');
  });
  it('is known to the others there while an AI is at it: who, and with which, never what they said', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour'), said = await w.say(w.ben, seen, 'Snow, for my mother');
    // Waiting is not being made: nothing is shown until an AI has it.
    expect((await w.on(w.ana, id)).beside).toEqual([]);
    await w.ben.ai('take_ask', { id: said.id });
    const beside = await w.on(w.ana, id);
    expect(beside).toMatchObject({ mine: [], beside: [{ name: 'Ben', app: 'Claude' }] });
    expect(JSON.stringify(beside)).not.toContain('mother');
    // Not heard from for a while, it is not said to be at it.
    w.raw.prepare('UPDATE asks SET heard_at = heard_at - ?').run(QUIET_MS + 1);
    expect((await w.on(w.ana, id)).beside).toEqual([]);
    // Any call of that app's is word from it.
    await w.ben.ai('find_capabilities', { about: 'snow' });
    expect((await w.on(w.ana, id)).beside).toHaveLength(1);
  });
  it('of words a work proposed, says so to the AI that takes it, with the ticket the page was served with, and keeps them to a length read at a glance', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    const put = (words: string, ticket?: unknown) => w.ana.app<{ ask: Ask; error?: string }>(`/api/pages/${id}/asks`, { words, ...(ticket === undefined ? {} : { ticket }) });
    const own = (await put('Warmer')).body.ask, theirs = (await put('Make the\nnext chapter.', await askTicket(w.env, id, 'Ana'))).body.ask;
    expect(own).not.toHaveProperty('proposed'); expect(theirs).toMatchObject({ words: 'Make the next chapter.', proposed: true });
    expect(text(await w.ana.ai('take_ask', {}))).toContain(`${theirs.id}, on ${id} ("Paper boats"), proposed by the work: "Make the next chapter."`);
    const took = await w.ana.ai('take_ask', { id: theirs.id });
    expect(text(took)).toContain(PROPOSED); expect(text(took)).not.toContain('They said this'); expect(took.structuredContent).toMatchObject({ proposed_by: 'work', note: PROPOSED });
    const mine = await w.ana.ai('take_ask', { id: own.id });
    expect(text(mine)).toContain('They said this'); expect(text(mine)).not.toContain(PROPOSED); expect(mine.structuredContent).not.toHaveProperty('proposed_by');
    // The person's own words keep their length; a work's do not go past what the sheet shows whole.
    expect((await put('x'.repeat(301), await askTicket(w.env, id, 'Ana'))).body.error).toBe('BAD_WORDS'); expect((await put('x'.repeat(300), await askTicket(w.env, id, 'Ana'))).body.ask.words).toHaveLength(300);
    expect((await put('y'.repeat(4000))).body.ask.words).toHaveLength(4000);
  });
  it('of words a work proposed, is the work\'s only with the ticket this work served that viewer for the day: a bare boolean or another\'s ticket is the person\'s own', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), other = await w.put(w.ana, 'Paper reed');
    const put = (page: string, words: string, extra: object = {}) => w.ana.app<{ ask: Ask; error?: string }>(`/api/pages/${page}/asks`, { words, ...extra });
    // A caller's own word is no proof: the words stay the person's.
    expect((await put(id, 'Make the next chapter.', { proposed: true })).body.ask).not.toHaveProperty('proposed');
    expect((await put(id, 'Make it rain.', { ticket: await askTicket(w.env, id, 'Ben') })).body.ask).not.toHaveProperty('proposed');
    expect((await put(id, 'Make it dusk.', { ticket: await askTicket(w.env, id, 'Ana', Date.now() - 2 * 86_400_000) })).body.ask).not.toHaveProperty('proposed');
    // The ticket a page served is the same all its day, so the page is served the same bytes however often it is read.
    const t = await askTicket(w.env, id, 'Ana');
    expect(await askTicket(w.env, id, 'Ana', Date.now() + 60_000)).toBe(t);
    expect(await askTicket(w.env, id, 'Ana', Date.now() + 86_400_000)).not.toBe(t);
    // On another work, or another viewer's, it proves nothing; on its own work, each ask it carries is the work's words.
    expect((await put(other, 'Make it snow.', { ticket: t })).body.ask).not.toHaveProperty('proposed');
    expect((await put(id, 'Make it warm.', { ticket: t })).body.ask).toMatchObject({ proposed: true });
    expect((await put(id, 'Make it cold.', { ticket: t })).body.ask).toMatchObject({ proposed: true });
    // A viewer's ticket, served signed out, opens for whoever signs in and sends the work's words.
    expect((await put(id, 'Make it gold.', { ticket: await askTicket(w.env, id, null) })).body.ask).toMatchObject({ proposed: true });
  });
  it('of words a work proposed, is the work\'s still when they are said again as they were', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    const put = async (words: string, ticket?: string): Promise<Ask> => (await w.ana.app<{ ask: Ask }>(`/api/pages/${id}/asks`, { words, ...(ticket ? { ticket } : {}) })).body.ask;
    const first = await put('Make the next chapter.', (await askTicket(w.env, id, 'Ana'))!); await w.ana.app(`/api/asks/${first.id}/stop`, {});
    expect(await put('Make the next chapter.')).toMatchObject({ proposed: true }); expect(await put('Make the next chapter, at sea.')).not.toHaveProperty('proposed');
  });
  it('is the viewer’s own ask, never the maker’s: a public viewer can only queue their own AI, and the same words stay one ask', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour');
    const said = await w.say(w.ben, seen, 'Angle A');
    expect(w.raw.prepare('SELECT person_id, page_id, seen_id FROM asks WHERE id = ?').get(said.id)).toEqual({ person_id: 'Ben', page_id: id, seen_id: seen });
    // Ana, its maker, has nothing waiting and nothing her AI can take; Ben's own AI has it.
    expect((await w.on(w.ana, id)).mine).toEqual([]);
    expect(text(await w.ana.ai('take_ask', {}))).not.toContain(said.id);
    expect(text(await w.ben.ai('take_ask', {}))).toContain(said.id);
    // The same button tapped again while it waits is that same ask: one row, one signal.
    expect((await w.say(w.ben, seen, 'Angle A')).id).toBe(said.id);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM asks WHERE person_id = ?').get('Ben')).toEqual({ n: 1 });
    // A different angle is its own ask, and a different viewer's same words are theirs.
    expect((await w.say(w.ben, seen, 'Angle B')).id).not.toBe(said.id);
    expect((await w.say(w.ana, id, 'Angle A')).id).not.toBe(said.id);
  });
  it('is not kept up by a card left open in its chat: what the card asks by itself is no word from the AI', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour'), own = await w.put(w.ben, 'Snow globe'), said = await w.say(w.ben, seen, 'Snow');
    await w.ben.ai('take_ask', { id: said.id });
    w.raw.prepare('UPDATE asks SET heard_at = heard_at - ?').run(QUIET_MS + 1);
    const steps = (): unknown => w.raw.prepare("SELECT app_id, step, n FROM app_steps WHERE person_id = 'Ben' ORDER BY app_id, step").all(), before = steps();
    expect((await w.ben.ai('open_page', { page: own })).isError).toBeUndefined();
    await w.ben.ai('page_action', { page: own, set: { won: 1 } });
    expect((await w.on(w.ana, id)).beside).toEqual([]);
    expect(steps()).toEqual(before);
  });
});

describe('an ask', () => {
  it('stopped, is told to the app that comes with it, and nothing goes up under it', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), said = await w.say(w.ana, id, 'Warmer');
    await w.ana.ai('take_ask', { id: said.id });
    expect((await w.ana.app<{ ask: Ask }>(`/api/asks/${said.id}/stop`, {})).body.ask.state).toBe('stopped');
    const late = await w.ana.ai('update_page', { id, ask: said.id, html: floorPage('<p>warm</p>'), change_description: 'Warmer' });
    expect(late.isError).toBe(true); expect(text(late)).toContain('The person stopped this ask');
    expect((await w.on(w.ana, id)).mine).toMatchObject([{ state: 'stopped' }]);
    expect((await w.ana.app(`/api/asks/${said.id}/stop`, {})).status).toBe(404);
  });
  it('that cannot be made says why, where it was said', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), said = await w.say(w.ana, id, 'Play my voice');
    await w.ana.ai('take_ask', { id: said.id, cannot: 'It needs a recording of your voice' });
    expect((await w.on(w.ana, id)).mine).toMatchObject([{ state: 'failed', app: 'Claude', said: 'It needs a recording of your voice' }]);
  });
  it('is its person’s alone: no one else reads, takes, stops or answers it', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour'), said = await w.say(w.ana, id, 'Lamps');
    expect((await w.ben.app(`/api/asks/${said.id}/stop`, {})).status).toBe(404);
    expect((await w.ben.ai('take_ask', { id: said.id })).isError).toBe(true);
    expect(text(await w.ben.ai('take_ask', {}))).toContain('Nothing they said');
    expect((await w.ben.ai('publish_page', { subject: 'x', title: 'x', html: floorPage('<p>x</p>'), made_from: seen, ask: said.id })).isError).toBe(true);
    expect((await w.on(w.ben, seen)).mine).toEqual([]);
  });
  it('has words, not too many, and not too many wait', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    for (const words of ['', '  ', 'x'.repeat(4001)]) expect((await w.ana.app(`/api/pages/${id}/asks`, { words })).status).toBe(400);
    // Nineteen waiting already: one more is the twentieth, and then none more waits.
    for (let i = 0; i < 19; i++) w.raw.prepare("INSERT INTO asks (id, person_id, page_id, seen_id, words, at, state) VALUES (?, 'Ana', ?, ?, ?, ?, 'waiting')").run(`ak_seed${String(i).padStart(8, '0')}`, id, id, `Waiting ${i}`, Date.now());
    expect((await w.say(w.ana, id, 'Twentieth')).state).toBe('waiting');
    expect((await w.ana.app(`/api/pages/${id}/asks`, { words: 'One more' })).status).toBe(429);
  });
  it('holds a flood in a minute, per person and per work, whatever gate the page has', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), other = await w.put(w.ana, 'Paper reed');
    const post = (page: string, words: string) => w.ana.app<{ ask?: Ask; error?: string }>(`/api/pages/${page}/asks`, { words });
    for (let i = 0; i < PAGE_ASKS_A_MINUTE; i++) expect((await post(id, `Ask ${i}`)).status, String(i)).toBe(201);
    const over = await post(id, 'One more');
    expect([over.status, over.body.error]).toEqual([429, 'RATE_LIMITED']);
    // Another work has its own count; the person's own holds at ASKS_A_MINUTE in all.
    for (let i = 0; i < ASKS_A_MINUTE - PAGE_ASKS_A_MINUTE - 1; i++) expect((await post(other, `Other ${i}`)).status, String(i)).toBe(201);
    expect((await post(other, 'Too many now')).body.error).toBe('RATE_LIMITED');
  });
  it('answers at once whether an AI it may go to hears it now, beside the ask and never in it', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), at = Date.now();
    const go = async (words: string, to?: string) => (await w.ana.app<{ ask: Ask; heard: boolean }>(`/api/pages/${id}/asks`, { words, ...(to ? { to } : {}) })).body;
    for (const n of ['c_1', 'c_2']) w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'refresh', 'Ana', ?, ?)").run('r-' + n, n, at + 3_600_000);
    const none = await go('Nobody is there'); expect(none.heard).toBe(false); expect(none.ask).not.toHaveProperty('heard');
    w.raw.prepare("INSERT INTO ask_waits (hash, person_id, app_id, made_at, seen_at, until) VALUES ('w', 'Ana', 'c_1', ?1, ?1, ?1 + 9999999)").run(at);
    expect((await go('Whoever comes')).heard).toBe(true); expect((await go('For Claude', 'Claude')).heard).toBe(true); expect((await go('For the other', 'ChatGPT')).heard).toBe(false);
  });
  it('ends a waiting ask after two days as one nobody came for, told once, so it holds no place among the twenty and no AI takes it', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), old = await w.say(w.ana, id, 'From long ago');
    w.raw.prepare('UPDATE asks SET at = at - ? WHERE id = ?').run(WAITING_TTL + 1, old.id);
    // As the person reads it, as the app's list of what waits, and as an AI that calls for it: over, not to be taken.
    expect((await w.on(w.ana, id)).mine[0]).toMatchObject({ id: old.id, state: 'failed', said: LEFT });
    expect(text(await w.ana.ai('take_ask', {}))).not.toContain(old.id);
    expect(text(await w.ana.ai('take_ask', { id: old.id }))).toContain('waited two days');
    expect(text(await w.ana.ai('update_page', { id, ask: old.id, change_description: 'Late', edits: [{ find: 'x', put: 'y' }] }))).toContain('waited two days');
    expect(w.raw.prepare('SELECT state, said, app FROM asks WHERE id = ?').get(old.id)).toEqual({ state: 'failed', said: LEFT, app: null });
    // Seen, it is not told again.
    const told = async (): Promise<string[]> => (await w.ana.app<{ asks: Ask[] }>('/api/asks')).body.asks.map((a) => a.id);
    expect(await told()).toContain(old.id); await w.ana.app(`/api/asks/${old.id}/seen`, {}); expect(await told()).not.toContain(old.id);
    // Nineteen others wait: with the stale one let go, one more is taken as the twentieth.
    for (let i = 0; i < 19; i++) w.raw.prepare("INSERT INTO asks (id, person_id, page_id, seen_id, words, at, state) VALUES (?, 'Ana', ?, ?, ?, ?, 'waiting')").run(`ak_fresh${String(i).padStart(7, '0')}`, id, id, `Fresh ${i}`, Date.now());
    expect((await w.say(w.ana, id, 'One more')).state).toBe('waiting');
  });
  it('keeps the work\'s own name for the button, and the AI\'s short line of how its work goes, as they are said', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    const r = await w.ana.app<{ ask: Ask }>(`/api/pages/${id}/asks`, { words: 'Make the next chapter.', label: '  Angle   A · deep\u200b dive ', ticket: await askTicket(w.env, id, 'Ana') });
    expect(r.body.ask.label).toBe('Angle A · deep dive');
    expect(text(await w.ana.ai('take_ask', { wait: false }))).toContain(`${r.body.ask.id}, on ${id} ("Paper boats"), button "Angle A · deep dive", proposed by the work`);
    // Taken without a line: the AI is told to say it has it at once.
    const took = await w.ana.ai('take_ask', { id: r.body.ask.id });
    expect(text(took)).toContain('They pressed: "Angle A · deep dive".'); expect(took.structuredContent).toMatchObject({ label: 'Angle A · deep dive' });
    expect(text(took)).toContain('Tell them at once that you have it: call take_ask again with id ');
    expect(took.structuredContent).not.toHaveProperty('working');
    // The line, said with the ask as it is taken, and then again as it moves: they read the last one where they said it.
    const said = await w.ana.ai('take_ask', { id: r.body.ask.id, working: '  On it — making   the sea warmer. ' });
    expect(text(said)).toContain('You told them where they said it: "On it — making the sea warmer."'); expect(text(said)).not.toContain('Tell them at once');
    expect(said.structuredContent).toMatchObject({ working: { said: 'On it — making the sea warmer.' } });
    expect((await w.on(w.ana, id)).mine[0]).toMatchObject({ label: 'Angle A · deep dive', working: { said: 'On it — making the sea warmer.' } });
    const more = await w.ana.ai('take_ask', { id: r.body.ask.id, working: 'Halfway: the sky is warm now.' });
    expect(more.structuredContent).toMatchObject({ working: { said: 'Halfway: the sky is warm now.' } });
    expect((await w.on(w.ana, id)).mine[0]!.working!.said).toBe('Halfway: the sky is warm now.');
    // Another AI of theirs at another of their asks: its own line stands there, and this one's does not reach it.
    const b = await w.say(w.ana, id, 'Make the sky pink.');
    const theirs = await w.ana.ai('take_ask', { id: b.id, working: 'ChatGPT: on it.' }, 'ChatGPT');
    expect(theirs.structuredContent).toMatchObject({ working: { said: 'ChatGPT: on it.' } });
    const other = await w.ana.ai('take_ask', { id: b.id, working: 'not mine' }, 'Claude');
    expect(text(other)).toMatch(/Another AI of theirs is making this one now|so it is that one/);
    expect((await w.on(w.ana, id)).mine.find((a) => a.id === b.id)!.working!.said).toBe('ChatGPT: on it.');
    // Over: no line waits on it.
    await w.ana.ai('update_page', { id, ask: r.body.ask.id, edits: [{ find: '<p>Paper boats</p>', put: '<p>Warm sea</p>' }], change_description: 'Warm sea' });
    const after = await w.ana.ai('take_ask', { id: r.body.ask.id, working: 'done' });
    expect(after.isError).toBe(true);
    expect((await w.on(w.ana, id)).mine.find((a) => a.id === r.body.ask.id)).not.toHaveProperty('working');
  });
  it('the same words on the same work, while open, are one ask and one place in the queue; stopped, they are a new ask', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats');
    const a = await w.say(w.ana, id, 'Warmer');
    expect((await w.say(w.ana, id, 'Warmer')).id).toBe(a.id);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM asks WHERE page_id = ?').get(id)).toEqual({ n: 1 });
    await w.ana.ai('take_ask', { id: a.id });
    expect((await w.say(w.ana, id, 'Warmer')).id).toBe(a.id);
    await w.ana.app(`/api/asks/${a.id}/stop`, {});
    expect((await w.say(w.ana, id, 'Warmer')).id).not.toBe(a.id);
  });
  it('goes whole, lines and all: a pasted text is read as it was, by how it begins where asks are listed', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), brief = ['  Change   these:', '- the  light, warmer', '', '', '', '- ' + 'the sea, slower. '.repeat(60)].join('\r\n') + ' END';
    const a = await w.say(w.ana, id, brief), whole = ['Change these:', '- the light, warmer', '', '- ' + 'the sea, slower. '.repeat(60)].join('\n') + 'END';
    expect(a.words).toBe(whole);
    const listed = text(await w.ana.ai('take_ask', { wait: false }));
    expect(listed).toContain('Change these:\n- the light, warmer'); expect(listed).toContain('the rest as you take it'); expect(listed).not.toContain('END');
    expect(text(await w.ana.ai('take_ask', { id: a.id }))).toContain(whole);
  });
  it('is told to them anywhere in the app: while it is open, and once ended until they have seen it', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), all = async (who: typeof w.ana) => (await who.app<{ asks: (Ask & { title: string })[] }>('/api/asks')).body.asks;
    const a = await w.say(w.ana, id, 'Warmer'), b = await w.say(w.ana, id, 'Slower');
    expect((await all(w.ana)).map((x) => [x.title, x.state])).toEqual([['Paper boats', 'waiting'], ['Paper boats', 'waiting']]);
    expect(await all(w.ben)).toEqual([]);
    await w.ana.ai('update_page', { id, ask: a.id, html: floorPage('<p>warm</p>'), change_description: 'Warmer' }); await w.ana.app(`/api/asks/${b.id}/stop`, {});
    expect((await all(w.ana)).map((x) => x.state)).toEqual(['done']);
    expect((await w.ben.app(`/api/asks/${a.id}/seen`, {})).status).toBe(404);
    expect((await w.ana.app<{ ask: Ask }>(`/api/asks/${a.id}/seen`, {})).body.ask.seen).toBe(true);
    expect(await all(w.ana)).toEqual([]);
  });
});

describe('shown to the maker of the work it was made from', () => {
  type Sent = Ask & { title: string; of: string; color: string };
  const all = async (who: { app: <T>(p: string) => Promise<{ body: T }> }): Promise<Sent[]> => (await who.app<{ shown: Sent[] }>('/api/asks')).body.shown;
  /** Ben's spin-off of Ana's harbour, not shown yet; its page is his alone, and shut to spin-offs as every new one is. */
  const made = async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour'), said = await w.say(w.ben, seen, 'Snow, and quieter');
    await w.ben.ai('publish_page', { subject: 'Snow', title: 'Snow harbour', html: floorPage('<p>snow</p>'), made_from: seen, ask: said.id, change_description: 'Snow on the harbour' });
    const mine = (await w.on(w.ben, seen)).mine[0]!;
    return { ...w, id, seen, said, page: mine.made!.page, mine };
  };
  const plays = async (w: { env: object }, who: string, page: string): Promise<number> => (await pages(new Request(`${ORIGIN}/play/${page}`, { headers: { cookie: `tf_sess=cookie-of-${who}-123456` } }), w.env as never))!.status;

  it('is theirs alone until they show it: the maker is told nothing of it, and it does not open', async () => {
    const w = await made();
    expect(w.mine.to).toEqual({ name: 'Ana' });
    expect(await all(w.ana)).toEqual([]);
    expect(JSON.stringify(await w.on(w.ana, w.id))).not.toMatch(/Snow|quieter/);
    expect(await plays(w, 'Ana', w.page)).toBe(404);
    expect((await w.ana.app(`/api/pages/${w.page}/asks`)).status).toBe(404);
    // Nor may anyone but the one who said it show it.
    expect((await w.ana.app(`/api/asks/${w.said.id}/show`, {})).status).toBe(404);
  });
  it('reaches that maker with who said what and what changed, and plays for them; no third person learns of it', async () => {
    const w = await made();
    expect((await w.ben.app<{ ask: Ask }>(`/api/asks/${w.said.id}/show`, {})).body.ask.to).toMatchObject({ name: 'Ana', shown: expect.any(Number) as number });
    const [it] = await all(w.ana);
    expect(it).toMatchObject({ id: w.said.id, by: { name: 'Ben' }, words: 'Snow, and quieter', said: 'Snow on the harbour', as: w.id, made: { page: w.page }, of: 'Night harbour', title: 'Snow harbour' });
    expect(it!.seen).toBeUndefined();
    expect((await w.on(w.ana, w.id)).shown.map((a) => a.id)).toEqual([w.said.id]);
    expect((await w.on(w.ana, w.page)).shown.map((a) => a.id)).toEqual([w.said.id]);
    expect(await plays(w, 'Ana', w.page)).toBe(200);
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('Cy', 'cy@x', 'Cy', '', 0)").run(); w.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex('cookie-of-Cy-123456'), 'Cy', Date.now() + 3_600_000);
    expect(await plays(w, 'Cy', w.page)).toBe(404);
    // Seen by the maker, and liked: the one who made it is told.
    await w.ana.app(`/api/asks/${w.said.id}/seen`, {}); await w.ben.app(`/api/asks/${w.said.id}/seen`, {});
    expect((await all(w.ana))[0]!.seen).toBe(true);
    expect((await w.on(w.ben, w.page)).mine[0]).toMatchObject({ seen: true, to: { name: 'Ana', seen: true } });
    w.raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, 'Ana', 'like', ?)").run(w.page, Date.now() + 5);
    const [liked] = (await w.ben.app<{ asks: Ask[] }>('/api/asks')).body.asks;
    expect(liked).toMatchObject({ id: w.said.id, to: { liked: true } }); expect(liked!.seen).toBeUndefined();
    // With the picture of what they made; none of someone else's own page, whose files' address would open it.
    w.raw.prepare("UPDATE pages SET cover = 'front.jpg' WHERE id IN (?, ?)").run(w.page, w.id);
    await w.say(w.ben, w.seen, 'And a lighthouse');
    const now = (await w.ben.app<{ asks: (Ask & { cover?: string })[] }>('/api/asks')).body.asks;
    expect(now.find((a) => a.id === w.said.id)!.cover).toMatch(new RegExp(`${w.page}.*assets/front\\.jpg$`));
    const other = now.find((a) => a.words === 'And a lighthouse')!; expect(other.page).toBe(w.id); expect(other.cover).toBeUndefined();
  });
  it('stands in the line of the work for the two of them, by what was said, and in no other', async () => {
    const w = await made(), steps = async (who: typeof w.ana, id: string) => (await who.app<{ nodes: { page_id: string; words?: string; changed: string | null; maker?: string; open?: true }[] }>(`/api/pages/${id}/line`)).body.nodes, of = async (who: typeof w.ana, id: string) => (await steps(who, id)).find((n) => n.page_id === w.page);
    expect(await of(w.ben, w.page)).toMatchObject({ words: 'Snow, and quieter', changed: 'Snow on the harbour' });
    expect(await of(w.ana, w.id)).toBeUndefined();
    await w.ben.app(`/api/asks/${w.said.id}/show`, {});
    expect(await of(w.ana, w.id)).toMatchObject({ maker: 'Ben', words: 'Snow, and quieter', changed: 'Snow on the harbour', open: true });
    // An AI app is given neither the words of someone else nor their AI's line.
    const chat = JSON.stringify((await w.ana.ai('open_page', { page: w.id })));
    expect([chat.includes(w.page), chat.includes('quieter'), chat.includes('Snow on the harbour')]).toEqual([true, false, false]);
    await w.ben.app(`/api/asks/${w.said.id}/unshow`, {});
    expect(await of(w.ana, w.id)).toBeUndefined();
  });
  it('is answered on: the maker says something to it, their AI makes a spin-off of it, and shows it back the same way', async () => {
    const w = await made();
    expect((await w.ana.app(`/api/pages/${w.page}/asks`, { words: 'Fog, at first light' })).status).toBe(404);
    await w.ben.app(`/api/asks/${w.said.id}/show`, {});
    const answer = await w.say(w.ana, w.page, 'Fog, at first light');
    expect(text(await w.ana.ai('take_ask', { id: answer.id }))).toContain(w.page);
    expect(text(await w.ana.ai('get_page_source', { id: w.page }))).toContain('snow');
    const up = await w.ana.ai('publish_page', { subject: 'Fog', title: 'Fog harbour', html: floorPage('<p>fog</p>'), made_from: w.page, ask: answer.id, change_description: 'Fog over the snow' });
    expect(up.isError, text(up)).toBeFalsy();
    const back = (await w.on(w.ana, w.page)).mine[0]!;
    expect(back).toMatchObject({ state: 'done', to: { name: 'Ben' } });
    expect(w.raw.prepare('SELECT remixed_from FROM pages WHERE id = ?').get(back.made!.page)).toEqual({ remixed_from: w.page });
    await w.ana.app(`/api/asks/${answer.id}/show`, {});
    expect((await all(w.ben))[0]).toMatchObject({ by: { name: 'Ana' }, words: 'Fog, at first light', as: w.page });
  });
  it('is gone from the maker once taken back or put away, and what they had begun on it is shut; put away, it does not come again', async () => {
    const w = await made(); await w.ben.app(`/api/asks/${w.said.id}/show`, {});
    const begun = await w.say(w.ana, w.page, 'Fog');
    expect((await w.ben.app(`/api/asks/${w.said.id}/unshow`, {})).status).toBe(200);
    expect(await all(w.ana)).toEqual([]); expect(await plays(w, 'Ana', w.page)).toBe(404);
    expect((await w.ana.ai('take_ask', { id: begun.id })).isError).toBe(true);
    await w.ben.app(`/api/asks/${w.said.id}/show`, {}); expect(await all(w.ana)).toHaveLength(1);
    expect((await w.ana.app(`/api/asks/${w.said.id}/hide`, {})).status).toBe(200); expect(await all(w.ana)).toEqual([]);
    await w.ben.app(`/api/asks/${w.said.id}/unshow`, {}); await w.ben.app(`/api/asks/${w.said.id}/show`, {});
    expect(await all(w.ana)).toEqual([]); expect(await plays(w, 'Ana', w.page)).toBe(404);
  });
  it('is not offered where there is no one to show it to, nor anything yet to show', async () => {
    const w = await world(), id = await w.put(w.ana, 'Paper boats'), own = await w.say(w.ana, id, 'Warmer');
    await w.ana.ai('update_page', { id, ask: own.id, html: floorPage('<p>warm</p>'), change_description: 'Warmer' });
    expect((await w.on(w.ana, id)).mine[0]!.to).toBeUndefined(); expect((await w.ana.app(`/api/asks/${own.id}/show`, {})).status).toBe(404);
    const [, seen] = await w.open('Night harbour'), waits = await w.say(w.ben, seen, 'Snow');
    expect((await w.on(w.ben, seen)).mine[0]!.to).toBeUndefined(); expect((await w.ben.app(`/api/asks/${waits.id}/show`, {})).status).toBe(404);
  });
  it('goes with its page: deleted, or held for a look, it is not told', async () => {
    const w = await made(); await w.ben.app(`/api/asks/${w.said.id}/show`, {});
    w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(w.page); expect(await all(w.ana)).toEqual([]);
  });
});

describe('the work they are watching', () => {
  const may = async (who: { app: <T>(p: string) => Promise<{ body: T }> }, page: string): Promise<boolean> => (await who.app<{ may: boolean }>(`/api/pages/${page}/asks`)).body.may;
  it('says whether something may be asked of it: their own, or one open to spin-offs', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour');
    expect(await may(w.ana, id)).toBe(true); expect(await may(w.ben, seen)).toBe(true);
    await allowRemix(w.db, 'Ana', id, false);
    expect(await may(w.ana, id)).toBe(true); expect(await may(w.ben, seen)).toBe(false);
  });
  it('says it to someone who is not signed in, of a work that plays for them and of no other', async () => {
    const w = await world(), [id, seen] = await w.open('Night harbour'), shut = await w.put(w.ana, 'Diary'); await allowRemix(w.db, 'Ana', shut, true);
    const out = async (page: string): Promise<unknown> => (await asks(new Request(`${ORIGIN}/api/pages/${page}/asks`), w.env))!.json();
    expect(await out(seen)).toEqual({ may: true, mine: [], beside: [], shown: [] });
    expect(await out(shut)).toEqual({ error: 'NOT_FOUND' });
    expect(id).not.toBe(seen);
  });
  it('plays to its maker alone as it was before what came, its own files with it', async () => {
    const w = await world(), dot = (n: number) => ['dot.txt', 'film/boats.mp4'].map((name) => ({ name, type: 'text/plain', base64: btoa(`dot ${n}`) })), id = await w.put(w.ana, 'Paper boats', { assets: dot(1), html: floorPage('<p>first</p>') }), said = await w.say(w.ana, id, 'Warmer');
    await w.ana.ai('update_page', { id, ask: said.id, html: floorPage('<p>second</p>'), assets: dot(2), change_description: 'Warmer' }); await pressKeep(w.env, id);
    expect((await w.on(w.ana, id)).mine[0]!.made).toEqual({ page: id, version: 2, before: 1 });
    const get = async (p: string, path: string): Promise<[number, string]> => { const r = (await pages(new Request(ORIGIN + path, { headers: { cookie: `tf_sess=cookie-of-${p}-123456` } }), w.env))!; return [r.status, await r.text()]; };
    const [now, was] = [await get('Ana', `/play/${id}`), await get('Ana', `/play/${id}?was=1`)];
    expect(now[1]).toContain('second'); expect(was[1]).toContain('first'); expect(was[1]).not.toContain('second');
    const base = /<base href="([^"]+)"/.exec(was[1])![1]!;
    expect(base).toMatch(/~w1\.[\w-]{22}\/$/);
    expect(await get('Ana', base + 'assets/dot.txt')).toEqual([200, 'dot 1']);
    // By the path the page names it by, as it plays now: beside its html, and in a folder of its own.
    expect([await get('Ana', base + 'dot.txt'), await get('Ana', base + 'film/boats.mp4')]).toEqual([[200, 'dot 1'], [200, 'dot 1']]);
    // In ranges where asked, as Safari asks for a film.
    const part = async (range: string) => { const r = (await pages(new Request(ORIGIN + base + 'film/boats.mp4', { headers: { cookie: 'tf_sess=cookie-of-Ana-123456', range } }), w.env))!; return [r.status, r.headers.get('content-range'), await r.text()]; };
    expect(await part('bytes=0-1')).toEqual([206, 'bytes 0-1/5', 'do']); expect(await part('bytes=4-')).toEqual([206, 'bytes 4-4/5', '1']); expect(await part('bytes=-2')).toEqual([206, 'bytes 3-4/5', ' 1']);
    expect((await part('bytes=9-'))[0]).toBe(416);
    // Another version's files do not open by this one's key, nor one there never was, nor any of it to someone else.
    expect((await get('Ana', base.replace('~w1.', '~w2.') + 'assets/dot.txt'))[0]).toBe(404);
    expect((await get('Ana', `/play/${id}?was=9`))[0]).toBe(404);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    expect((await get('Ben', `/play/${id}?was=1`))[1]).toContain('second');
  });
});

describe('said by somebody with no work of their own yet', () => {
  it('is in the list of theirs an AI reads first, waiting and then unfinished, beside that nothing is kept', async () => {
    const w = await world(), [, c] = await w.open('Paper boat');
    expect(text(await w.ben.ai('my_tiffins', {}))).toMatch(/^No tiffins yet\./);
    const a = await w.say(w.ben, c, 'Put my name on it'), list = text(await w.ben.ai('my_tiffins', {}));
    expect(list).toContain(`${a.id}, on ${c}`); expect(list).toContain('"Put my name on it"'); expect(list).toContain('No tiffins yet.');
    await w.ben.ai('take_ask', { id: a.id }); expect(text(await w.ben.ai('my_tiffins', {}))).toContain(`${a.id}.2, on ${c}`);
    // Looked for by the name of the work it was said to, which is not one of theirs.
    await w.put(w.ben, 'Tide'); expect(text(await w.ben.ai('my_tiffins', { about: 'Paper boat' }))).toMatch(new RegExp(`${a.id}\\.2, on ${c}[^]*None of the 1 here`));
  });
});

describe('left unfinished by the session that took it', () => {
  const holdOf = (o: Out): string => String(o.structuredContent?.ask);
  const taken = async () => { const w = await world(), [, c] = await w.open('Paper boat'), a = await w.say(w.ben, c, 'Put my name on it'); await w.ben.ai('take_ask', { id: a.id, working: 'Painting the name on the bow' }); return { w, c, a, spin: { subject: 'Boat', title: 'Boat', html: floorPage('<p>Mina</p>'), made_from: c, change_description: 'Her name' } }; };
  it('is listed to a new session of that AI at once, with how far it came, which goes on with it by the id it is then given', async () => {
    const { w, c, a, spin } = await taken(), list = text(await w.ben.ai('take_ask', { wait: false }));
    expect(list).toContain(`${a.id}.2, on ${c}`); expect(list).toContain('"Put my name on it"'); expect(list).toContain('which had said "Painting the name on the bow"');
    await w.put(w.ben, 'Tide'); expect(text(await w.ben.ai('my_tiffins', {}))).toContain(`${a.id}.2, on ${c}`);
    const on = await w.ben.ai('take_ask', { id: `${a.id}.2` }), hold = holdOf(on);
    expect(hold).toMatch(new RegExp(`^${a.id}\\.2[a-z]{4}$`));
    expect(text(on)).toContain('An earlier session of yours had this and did not finish it'); expect(text(on)).toContain('You said: "Painting the name on the bow"'); expect(text(on)).toContain(`ask ${hold}.`);
    expect(text(await w.ben.ai('publish_page', { ...spin, ask: hold }))).toContain('Boat is in their Mine');
    expect((await w.on(w.ben, c)).mine[0]).toMatchObject({ state: 'done', app: 'Claude' });
    expect(text(await w.ben.ai('take_ask', { wait: false }))).toContain('Nothing they said in tiffin waits for you');
  });
  it('is listed to another AI of theirs once the first has gone quiet, however long ago, and to nobody it was not said to', async () => {
    const { w, a } = await taken(), sees = async (who = w.ben, app = 'ChatGPT') => text(await who.ai('take_ask', { wait: false }, app)).includes(`${a.id}.2,`);
    expect(await sees()).toBe(false);
    w.raw.prepare('UPDATE asks SET at = at - ?1, taken_at = taken_at - ?1, heard_at = heard_at - ?1').run(QUIET_MS + 1000);
    expect([await sees(), await sees(w.ana, 'Claude')]).toEqual([true, false]);
    w.raw.prepare('UPDATE asks SET at = at - ?1, taken_at = taken_at - ?1, heard_at = heard_at - ?1').run(30 * 864e5);
    expect(await sees()).toBe(true);
    w.raw.prepare("UPDATE asks SET for_app = 'Claude'").run(); expect(await sees()).toBe(false);
  });
  it('takes nothing more from the session before once another went on with it: no page, no line, nor that it cannot be made', async () => {
    const { w, c, a, spin } = await taken(); await w.ben.ai('take_ask', { id: `${a.id}.2` });
    const late = await w.ben.ai('publish_page', { ...spin, ask: a.id });
    expect(late.isError).toBe(true); expect(text(late)).toContain('went on with this ask');
    for (const more of [{ working: 'Still at it' }, { cannot: 'Too hard' }, {}]) expect(text(await w.ben.ai('take_ask', { id: a.id, ...more }))).toContain('went on with this ask');
    expect((await w.on(w.ben, c)).mine[0]).toMatchObject({ state: 'taken', working: { said: 'Painting the name on the bow' } });
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM pages WHERE made_by = 'Ben'").get()).toEqual({ n: 0 });
    // It may take it back, by the id listed now, and then it is the other that is told.
    const back = holdOf(await w.ben.ai('take_ask', { id: `${a.id}.3` })); expect(text(await w.ben.ai('publish_page', { ...spin, ask: back }))).toContain('Boat is in their Mine');
  });
  it('puts nothing of the session before over a change of the page it never read', async () => {
    const w = await world(), id = await w.put(w.ana, 'Sea'), a = await w.say(w.ana, id, 'Warmer'); await w.ana.ai('take_ask', { id: a.id });
    await w.ana.ai('update_page', { id, html: floorPage('<p>a boat came</p>'), change_description: 'A boat' }, 'ChatGPT'); await w.ana.ai('take_ask', { id: `${a.id}.2` });
    expect(text(await w.ana.ai('update_page', { id, ask: a.id, html: floorPage('<p>warm, no boat</p>'), change_description: 'Warmer' }))).toContain('went on with this ask');
    expect(w.raw.prepare('SELECT MAX(version) AS v FROM page_versions WHERE page_id = ?').get(id)).toEqual({ v: 2 });
  });
  it('goes on under one id for the session that has it, and what they say more over it reaches that one', async () => {
    const { w, a, spin } = await taken();
    for (const more of [{}, { working: 'The bow is dry' }]) expect(holdOf(await w.ben.ai('take_ask', { id: a.id, ...more }))).toBe(a.id);
    const hold = holdOf(await w.ben.ai('take_ask', { id: `${a.id}.2` }));
    expect(holdOf(await w.ben.ai('take_ask', { id: hold, working: 'On it' }))).toBe(hold);
    await w.ben.app(`/api/asks/${a.id}/say`, { words: 'In gold' });
    const told = text(await w.ben.ai('publish_page', { ...spin, ask: hold }));
    expect(told).toContain('"In gold"'); expect(told).toContain(`(${hold})`);
    expect(text(await w.ben.ai('publish_page', { ...spin, ask: hold }))).toContain('Boat is in their Mine');
  });
  it('is one session’s where two go on with it, at the same moment or one after the other', async () => {
    const { w, a } = await taken(), slow = late(w.env.DB);
    const two = await Promise.all([1, 2, 3].map(() => w.ben.ai('take_ask', { id: `${a.id}.2` }, 'Claude', { ...w.env, DB: slow })));
    expect(two.filter((o) => !o.isError)).toHaveLength(1);
    expect(text(await w.ben.ai('take_ask', { id: `${a.id}.2` }))).toContain('went on with this ask');
    // First taken by two AIs of theirs at the same moment, it is one's.
    const b = await w.say(w.ben, a.as, 'Make it red'), first = await Promise.all(['Claude', 'ChatGPT'].map((app) => w.ben.ai('take_ask', { id: b.id }, app, { ...w.env, DB: slow })));
    expect(first.filter((o) => !o.isError)).toHaveLength(1);
  });
  it('is taken and made by its id alone, as before, where the one that had it is gone or it waits again', async () => {
    const { w, a, spin } = await taken();
    w.raw.prepare('UPDATE asks SET claim = NULL, heard_at = heard_at - ?').run(QUIET_MS + 1000);
    expect(holdOf(await w.ben.ai('take_ask', { id: a.id }, 'ChatGPT'))).toBe(a.id);
    expect(text(await w.ben.ai('publish_page', { ...spin, ask: a.id }))).toContain('Another AI of theirs is making this one now');
    // Left by that one too and gone on with, then said more over: it waits again, and its id alone takes it from whoever had it.
    const hold = holdOf(await w.ben.ai('take_ask', { id: `${a.id}.3` }, 'ChatGPT')); expect(hold).toMatch(/\.3[a-z]{4}$/);
    await w.ben.app(`/api/asks/${a.id}/say`, { words: 'In gold' });
    expect(text(await w.ben.ai('take_ask', { wait: false }, 'ChatGPT'))).toContain(`${a.id}, on`);
    expect(holdOf(await w.ben.ai('take_ask', { id: a.id }, 'ChatGPT'))).toBe(a.id);
    expect(text(await w.ben.ai('publish_page', { ...spin, ask: hold }, 'ChatGPT'))).toContain('went on with this ask');
    expect(text(await w.ben.ai('publish_page', { ...spin, ask: a.id }, 'ChatGPT'))).toContain('Boat is in their Mine');
  });
  it('taken before claims were kept, is made by its id alone', async () => {
    const { w, a, spin } = await taken(); w.raw.prepare('UPDATE asks SET claim = NULL').run();
    expect(text(await w.ben.ai('take_ask', { id: a.id, working: 'Nearly there' }))).toContain('You told them');
    w.raw.prepare('UPDATE asks SET claim = NULL').run();
    expect(text(await w.ben.ai('publish_page', { ...spin, ask: a.id }))).toContain('Boat is in their Mine');
  });
});
