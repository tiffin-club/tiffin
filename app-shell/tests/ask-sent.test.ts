import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { asks, type Ask } from '../src/ask/asks.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { allowRemix } from '../src/page/remix.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * One ask comes to one work, however often it is sent (src/ask/sent.ts): an app whose answer was lost sends it again, and is
 * answered with the work it made and its link.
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
  /** Ana's work in the Lounge, open to spin-offs: its own id, and the one everyone plays it by. */
  const open = async (title: string): Promise<[string, string]> => { const id = await put(ana, title); await shareCopy(env, 'Ana', id); await allowRemix(db, 'Ana', id, true); return [id, await copyIdOf(id)]; };
  return { ana, ben, put, say, open, env, raw, db };
}
/** The same database a moment away, as it is where it runs: two calls at once then stand between each other's steps. */
const late = (db: D1Database): D1Database => {
  const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 2));
  const of = (st: D1PreparedStatement): D1PreparedStatement => new Proxy(st, { get: (t, k) => (k === 'bind' ? (...a: unknown[]) => of(t.bind(...a)) : k === 'first' || k === 'all' || k === 'run' ? async (...a: unknown[]) => { await pause(); const out = await (t[k] as (...x: unknown[]) => Promise<unknown>)(...a); await pause(); return out; } : Reflect.get(t, k))});
  return new Proxy(db, { get: (t, k) => (k === 'prepare' ? (q: string) => of(t.prepare(q)) : typeof Reflect.get(t, k) === 'function' ? (Reflect.get(t, k) as (...x: unknown[]) => unknown).bind(t) : Reflect.get(t, k)) });
};
const text = (o: Out): string => o.content.map((c) => c.text ?? '').join('\n');
const idIn = (o: Out): string | undefined => /id: (pg_[a-z0-9]+)/.exec(text(o))?.[1], linkIn = (o: Out): string | undefined => /https:\/\/\S+\?p=pg_[a-z0-9]+&k=[\w.-]+/.exec(text(o))?.[0];
/** Ben said it to Ana's work and his AI took it; `send` is what it puts up for it. */
async function spun() {
  const w = await world(), [first, c] = await w.open('Paper boat'), a = await w.say(w.ben, c, 'Put my name on it'); await w.ben.ai('take_ask', { id: a.id });
  const send = { subject: 'Boat', title: 'Boat', html: floorPage('<p>Mina</p>'), made_from: c, ask: a.id, change_description: 'Her name' };
  const his = () => w.raw.prepare("SELECT id, title, remixed_from FROM pages WHERE made_by = 'Ben' ORDER BY rowid").all() as { id: string; title: string; remixed_from: string | null }[];
  const ask = () => w.raw.prepare('SELECT state, made_id, made_version FROM asks WHERE id = ?').get(a.id) as { state: string; made_id: string | null; made_version: number | null };
  return { ...w, first, c, a, send, his, ask };
}
/** Ana said it to her own page and her AI took it. */
async function own() {
  const w = await world(), id = await w.put(w.ana, 'Sea', { html: floorPage('<p>sea</p>') }), a = await w.say(w.ana, id, 'Warmer'); await w.ana.ai('take_ask', { id: a.id });
  const versions = () => (w.raw.prepare('SELECT COUNT(*) AS n FROM page_versions WHERE page_id = ?').get(id) as { n: number }).n;
  return { ...w, id, a, versions };
}

describe('a work sent again for its ask, its answer lost', () => {
  it.each([
    ['as it was', async () => undefined, {}],
    ['with no word of what it was made from', async () => undefined, { made_from: undefined }],
    ['once its original has changed', async (w: Awaited<ReturnType<typeof spun>>) => w.ana.ai('update_page', { id: w.first, html: floorPage('<p>new tide</p>'), change_description: 'Tide' }), {}],
    ['once its original is closed to spin-offs', async (w: Awaited<ReturnType<typeof spun>>) => allowRemix(w.db, 'Ana', w.first, false), {}],
    ['with other words about it', async () => undefined, { change_description: 'Put her name on it', model: 'another', thinking: 'high' }],
  ])('is answered with that work and its link: %s', async (_, between, more) => {
    const w = await spun(), send = { ...w.send, made_from: `${w.c}@1`, ...('made_from' in more ? { made_from: undefined } : {}) };
    const one = await w.ben.ai('publish_page', send); expect(linkIn(one)).toBeTruthy(); await between(w);
    for (const app of ['Claude', 'ChatGPT']) {
      const two = await w.ben.ai('publish_page', { ...send, ...more }, app);
      expect(two.isError, text(two)).toBeFalsy(); expect([idIn(two), linkIn(two)]).toEqual([idIn(one), linkIn(one)]); expect(text(two)).toContain('nothing new was made');
      expect(two.structuredContent).toMatchObject({ page: idIn(one) });
    }
    expect(w.his()).toEqual([{ id: idIn(one), title: 'Boat', remixed_from: expect.any(String) }]);
  });
  it('is answered so where it was sent in pieces, which are gone once it is up', async () => {
    const w = await spun(), up = /up_[0-9a-z]+/.exec(text(await w.ben.ai('start_page_upload', { kind: 'html' })))![0]; await w.ben.ai('append_page_chunk', { upload_id: up, index: 0, chunk: w.send.html });
    const send = { ...w.send, html: undefined, upload_id: up }, one = await w.ben.ai('publish_page', send), two = await w.ben.ai('publish_page', send);
    expect(linkIn(one)).toBeTruthy(); expect(two.isError, text(two)).toBeFalsy(); expect(linkIn(two)).toBe(linkIn(one)); expect(w.his()).toHaveLength(1);
  });
  it('makes no second work of an ask that is made, where another is sent for it: it is told which there is, and that this one is not kept', async () => {
    const w = await spun(), one = await w.ben.ai('publish_page', w.send), two = await w.ben.ai('publish_page', { ...w.send, title: 'Boat Two', html: floorPage('<p>Mina, larger</p>') });
    expect(two.isError).toBe(true); expect(linkIn(two)).toBe(linkIn(one)); expect(text(two)).toContain(`update_page with id ${idIn(one)}`); expect(w.his()).toHaveLength(1);
    // Theirs to have, as a work of its own: with no ask.
    expect((await w.ben.ai('publish_page', { ...w.send, ask: undefined, title: 'Boat Two', html: floorPage('<p>Mina, larger</p>') })).isError).toBeFalsy(); expect(w.his()).toHaveLength(2);
  });
  it('is one work where two are sent for one ask at the same moment, alike or not', async () => {
    for (const html of ['<p>Mina</p>', '<p>Mina!</p>']) {
      const w = await spun(), at = { ...w.env, DB: late(w.env.DB) };
      const two = await Promise.all([w.send, { ...w.send, title: html === '<p>Mina</p>' ? 'Boat' : 'Boat Two', html: floorPage(html) }].map((s) => w.ben.ai('publish_page', s, 'Claude', at)));
      expect(w.his()).toHaveLength(1); expect(w.ask()).toMatchObject({ state: 'done', made_id: w.his()[0]!.id });
      expect(two.filter((o) => /being put up/.test(text(o)))).toHaveLength(1); expect(two.map(idIn)).toEqual([w.his()[0]!.id, w.his()[0]!.id]);
    }
  });
  it('is that work where it was put up and nothing came after, as when the call was cut off', async () => {
    const w = await spun(), one = await w.ben.ai('publish_page', w.send);
    w.raw.prepare("UPDATE asks SET state = 'taken', made_id = NULL, made_version = NULL, ended_at = NULL WHERE id = ?").run(w.a.id);
    const two = await w.ben.ai('publish_page', { ...w.send, title: 'Boat Two', html: floorPage('<p>made anew</p>') });
    expect(linkIn(two)).toBe(linkIn(one)); expect(w.his()).toHaveLength(1); expect(w.ask()).toMatchObject({ state: 'done', made_id: idIn(one), made_version: 1 });
  });
  it('may be sent again changed once it was refused, and is held by nothing a broken call left for longer than one runs', async () => {
    const w = await spun(), no = await w.ben.ai('publish_page', { ...w.send, private: true, lounge: true }); expect(no.isError).toBe(true); expect(w.his()).toHaveLength(0);
    w.raw.prepare("UPDATE asks SET sent = 'x', sent_at = ?, making = 'pg_gone' WHERE id = ?").run(Date.now() - 1000, w.a.id);
    expect(text(await w.ben.ai('publish_page', w.send))).toContain('being put up'); expect(w.his()).toHaveLength(0);
    w.raw.prepare('UPDATE asks SET sent_at = ? WHERE id = ?').run(Date.now() - 11 * 60_000, w.a.id);
    expect((await w.ben.ai('publish_page', w.send)).isError).toBeFalsy(); expect(w.ask().state).toBe('done');
  });
  it('is answered to nobody else, and not with a work they have deleted', async () => {
    const w = await spun(); await w.ben.ai('publish_page', w.send);
    expect(text(await w.ana.ai('publish_page', w.send))).not.toContain('Boat is');
    w.raw.prepare("UPDATE pages SET deleted_at = 1 WHERE made_by = 'Ben'").run();
    const two = await w.ben.ai('publish_page', { ...w.send, made_from: undefined }); expect(two.isError).toBe(true); expect(linkIn(two)).toBeUndefined();
  });
  it('is made by whichever comes for it once they say it to another, while the first is still sending', async () => {
    const w = await spun(); w.raw.prepare("UPDATE asks SET sent = 'x', sent_at = ?, making = 'pg_gone', heard_at = 0 WHERE id = ?").run(Date.now(), w.a.id);
    expect((await w.ben.app(`/api/asks/${w.a.id}/to`, {})).status).toBe(200);
    expect((await w.ben.ai('publish_page', w.send, 'ChatGPT')).isError).toBeFalsy(); expect(w.ask().state).toBe('done');
  });
});

describe('a change sent again for its ask, its answer lost', () => {
  it.each([['the whole page', { html: floorPage('<p>warm sea</p>') }], ['edits', { edits: [{ find: '<p>sea</p>', put: '<p>sea</p><p>warm</p>' }] }]])('is answered as made and changes nothing again, however often: %s', async (_, what) => {
    const w = await own(), send = { id: w.id, ask: w.a.id, ...what, change_description: 'Warmer' }, one = await w.ana.ai('update_page', send); expect(one.isError).toBeFalsy(); expect(w.versions()).toBe(2);
    for (let i = 0; i < 3; i++) {
      const again = await w.ana.ai('update_page', { ...send, change_description: `Warmer ${i}` });
      expect(again.isError, text(again)).toBeFalsy(); expect(text(again)).toContain('already has this change'); expect(linkIn(again)).toBe(linkIn(one));
    }
    expect(w.versions()).toBe(2);
  });
  it('is one change where it is sent twice at the same moment', async () => {
    const w = await own(), at = { ...w.env, DB: late(w.env.DB) }, send = { id: w.id, ask: w.a.id, edits: [{ find: '<p>sea</p>', put: '<p>sea</p><p>warm</p>' }], change_description: 'Warmer' };
    const two = await Promise.all([1, 2].map(() => w.ana.ai('update_page', send, 'Claude', at)));
    expect(w.versions()).toBe(2); expect(two.filter((o) => /is changed under the same link/.test(text(o)))).toHaveLength(1);
  });
  it('is a change of its own where it is another, read upon what is there, as before', async () => {
    const w = await own(), send = { id: w.id, ask: w.a.id, html: floorPage('<p>warm</p>'), change_description: 'Warmer' }; await w.ana.ai('update_page', send);
    const more = { ...send, html: floorPage('<p>warmer still</p>') };
    expect(text(await w.ana.ai('update_page', more))).toContain('the page moved on'); expect((await w.ana.ai('update_page', more)).isError).toBeFalsy(); expect(w.versions()).toBe(3);
  });
});
