import { askOf, takeAsk } from '../src/ask/asks.js';
import type { MadeFrom } from '../src/page/made-from.js';
import type { LineNode } from '../src/page/line.js';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { COVER_NAME } from '../src/page/covers.js';
import { feed } from '../src/page/feed.js';
import { allowRemix } from '../src/page/remix.js';
import { trashPage } from '../src/page/trash.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

const ORIGIN = 'https://staging.tiffin.club';
const sha = (t: string): string => createHash('sha256').update(t).digest('hex');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s), dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);
function bucket() {
  const kept = new Map<string, Uint8Array>(), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}
type Who = 'p1' | 'p2';
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, PAGES_PER_DAY: 'off', VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['p1', 'p2']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p === 'p1' ? 'Ada One' : 'Bo Two');
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(sha(p.repeat(16)), p, Date.now() + 3_600_000);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(sha(p.repeat(8)), p, Date.now() + 3_600_000);
  }
  const says = async (who: Who, name: string, args: object) => (((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + who.repeat(16), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: { content: { text: string }[]; isError?: boolean; structuredContent?: { page: string; made_from?: string[] } } }).result);
  let n = 0;
  const make = async (who: Who, title: string, more: object = {}): Promise<string> => {
    const r = await says(who, 'publish_page', { subject: title, title, html: floorPage(`<p>${title} ${++n}</p>`), ...stated, ...more }), id = /id: (pg_[a-z0-9]+)/.exec(r.content[0]!.text)?.[1];
    if (!id) throw new Error(r.content[0]!.text);
    raw.prepare('UPDATE pages SET made_at = ? WHERE id = ?').run(n, id);
    return id;
  };
  const change = async (who: Who, id: string, what: string) => { const r = await says(who, 'update_page', { id, html: floorPage(`<p>${what} ${++n}</p>`), change_description: what, ...stated }); if (r.isError) throw new Error(r.content[0]!.text); await pressKeep(env, id); };
  const app = async (who: Who | null, path: string, method = 'GET') => { const r = (await pages(new Request(ORIGIN + '/api/pages/' + path, { method, headers: { ...(who ? { cookie: 'tf_sess=' + who.repeat(8) } : {}), 'x-tiffin': '1' } }), env as never))!; return { status: r.status, body: await r.json() as { at: string | null; nodes: LineNode[]; more: number } & Record<string, unknown> }; };
  /** The line as one row of words a node: what it is, where it stands and what it came from. */
  const line = async (who: Who | null, id: string) => { const { status, body } = await app(who, id + '/line'); return status === 200 ? { at: body.at, more: body.more, nodes: body.nodes.map((x) => [x.handle, x.row, x.col, x.made_from]) } : status; };
  return { raw, env, says, make, change, app, line };
}

/** What others made from a person's works, for their Mine. */
describe('made from yours', () => {
  const of = async (w: Awaited<ReturnType<typeof world>>, who: Who) => ((await (await feed(new Request(`${ORIGIN}/api/made-from`, { headers: { cookie: 'tf_sess=' + who.repeat(8) } }), w.env as never))!.json()) as { works: MadeFrom[] }).works;
  const opened = async (w: Awaited<ReturnType<typeof world>>, title: string): Promise<string> => { const a = await w.make('p1', title); await shareCopy(w.env, 'p1', a); await allowRemix(w.env.DB, 'p1', a, true); return a; };

  it('is every work of anyone else that came of one of theirs, the latest first, with what it came of', async () => {
    const w = await world(), a = await opened(w, 'Storm'), c = await opened(w, 'Harbour');
    for (const [from, title] of [[a, 'Shore'], [c, 'Quay']] as const) await shareCopy(w.env, 'p2', await w.make('p2', title, { made_from: await copyIdOf(from), private: true }));
    expect((await of(w, 'p1')).map((x) => [x.title, x.of.id, x.of.title])).toEqual([['Quay', c, 'Harbour'], ['Shore', a, 'Storm']]);
    expect(await of(w, 'p2')).toEqual([]);
  });

  it('leaves out what they made from their own, and what only its maker can play', async () => {
    const w = await world(), a = await opened(w, 'Storm');
    await shareCopy(w.env, 'p1', await w.make('p1', 'Storm again', { made_from: a }));
    await w.make('p2', 'Shore', { made_from: await copyIdOf(a), private: true });
    expect(await of(w, 'p1')).toEqual([]);
  });

  it('is offered to be brought in, and says so while it is asked and once it is', async () => {
    const w = await world(), a = await opened(w, 'Storm'), b = await w.make('p2', 'Shore', { made_from: await copyIdOf(a), private: true });
    await shareCopy(w.env, 'p2', b);
    const [offer] = await of(w, 'p1');
    expect(offer!.asked).toBeUndefined();
    expect('ask' in (await askOf(w.env as never, 'p1', a, 'Bring it in', null, null, null, offer!.id))).toBe(true);
    expect((await of(w, 'p1'))[0]!.asked).toBe(true);
    // Their AI takes it: told it is their own page to change, with the other work put to it.
    const id = (await w.env.DB.prepare('SELECT id FROM asks').first<{ id: string }>())!.id;
    expect(await takeAsk(w.env as never, 'p1', 'Claude', id)).toMatchObject({ own: true, page: a, with: { own: false } });
    await w.env.DB.prepare("UPDATE asks SET state = 'done', made_id = page_id, made_version = 2 WHERE id = ?").bind(id).run();
    expect((await of(w, 'p1'))[0]).toMatchObject({ brought: true });
  });
});
