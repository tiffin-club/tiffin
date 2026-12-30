import { askOf, takeAsk } from '../src/ask/asks.js';
import type { AgentRecord } from '../src/page/agents.js';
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

/** What each of a person's agents did, from what is kept. */
describe('an agent\'s record', () => {
  const of = async (w: Awaited<ReturnType<typeof world>>, who: Who) => ((await (await feed(new Request(`${ORIGIN}/api/agents`, { headers: { cookie: 'tf_sess=' + who.repeat(8) } }), w.env as never))!.json()) as { agents: AgentRecord[] }).agents;

  it('is the latest work it put up, what that came of and what others made from it', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await shareCopy(w.env, 'p1', a); await allowRemix(w.env.DB, 'p1', a, true);
    const b = await w.make('p2', 'Shore', { made_from: await copyIdOf(a), private: true });
    await shareCopy(w.env, 'p2', b);
    expect((await of(w, 'p1')).map((r) => [r.app, r.n, r.work.title, r.branch?.kids.map((k) => k.title)])).toEqual([['Claude', 1, 'Storm', ['Shore']]]);
    expect((await of(w, 'p2'))[0]!.branch?.from?.title).toBe('Storm');
  });

  it('offers what another made from it to be brought in, and says so while it is asked', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await shareCopy(w.env, 'p1', a); await allowRemix(w.env.DB, 'p1', a, true);
    const b = await w.make('p2', 'Shore', { made_from: await copyIdOf(a), private: true });
    await shareCopy(w.env, 'p2', b);
    const [offer] = (await of(w, 'p1'))[0]!.theirs;
    expect(offer).toMatchObject({ title: 'Shore' });
    expect(offer!.asked).toBeUndefined();
    expect('ask' in (await askOf(w.env as never, 'p1', a, 'Bring it in', null, null, null, offer!.id))).toBe(true);
    expect((await of(w, 'p1'))[0]!.theirs[0]!.asked).toBe(true);
    // Their AI takes it: told it is their own page to change, with the other work put to it.
    const id = (await w.env.DB.prepare('SELECT id FROM asks').first<{ id: string }>())!.id;
    expect(await takeAsk(w.env as never, 'p1', 'Claude', id)).toMatchObject({ own: true, page: a, with: { own: false } });
    await w.env.DB.prepare("UPDATE asks SET state = 'done', made_id = page_id, made_version = 2 WHERE id = ?").bind(id).run();
    expect((await of(w, 'p1'))[0]!.theirs[0]).toMatchObject({ brought: true });
    expect((await of(w, 'p2'))[0]!.theirs).toEqual([]);
  });

  it('has every work it counts to open: the latest and the rest', async () => {
    const w = await world();
    await w.make('p1', 'One'); await w.make('p1', 'Two'); await w.make('p1', 'Three');
    const [r] = await of(w, 'p1');
    expect([r!.n, r!.rest.length]).toEqual([3, 2]);
    expect(new Set([r!.work.id, ...r!.rest.map((x) => x.id)]).size).toBe(3);
  });

  it('is nothing for someone whose agents have made nothing', async () => {
    expect(await of(await world(), 'p1')).toEqual([]);
  });
});
