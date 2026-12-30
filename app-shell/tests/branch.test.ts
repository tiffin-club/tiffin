import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { pages } from '../src/page/bundle.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { COVER_NAME } from '../src/page/covers.js';
import { feed } from '../src/page/feed.js';
import type { Branch, LineNode } from '../src/page/line.js';
import { makerOf } from '../src/page/maker.js';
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
/** Two people, each with an AI app and the tiffin app. */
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

/** What grew of a work, as the Lounge, a maker's page and a project's page draw it under the work. */
describe('the branch of a work', () => {
  async function grown() {
    const w = await world(), up = async (who: Who, id: string): Promise<string> => { await shareCopy(w.env, who, id); return copyIdOf(id); };
    const lounge = async (who: Who | null = null) => { const r = (await feed(new Request(`${ORIGIN}/api/feed?tab=lounge`, { headers: who ? { cookie: 'tf_sess=' + who.repeat(8) } : {} }), w.env as never))!; return new Map((await r.json() as { pages: { id: string; branch?: Branch }[] }).pages.map((p) => [p.id, p.branch])); };
    const a = await w.make('p1', 'Storm'), la = await up('p1', a); await allowRemix(w.env.DB, 'p1', a, true);
    const b = await w.make('p2', 'Shore', { made_from: la, private: true }), lb = await up('p2', b); await allowRemix(w.env.DB, 'p2', b, true);
    const c = await w.make('p1', 'Sand', { made_from: lb, private: true }), lc = await up('p1', c);
    return { ...w, up, lounge, a, b, c, la, lb, lc };
  }
  const titles = (b?: Branch) => b && { from: b.from?.title, kids: b.kids.map((k) => [k.title, k.next?.title]), n: b.n };

  it('counts every work that came of it, and each of them opens', async () => {
    const w = await grown(), on = await w.lounge();
    expect(titles(on.get(w.la))).toEqual({ from: undefined, kids: [['Shore', 'Sand']], n: 2 });
    expect(titles(on.get(w.lb))).toEqual({ from: 'Storm', kids: [['Sand', undefined]], n: 1 });
    expect(titles(on.get(w.lc))).toEqual({ from: 'Shore', kids: [], n: 0 });
    expect([on.get(w.la)!.kids[0]!.id, on.get(w.la)!.kids[0]!.next!.id]).toEqual([w.lb, w.lc]);
  });

  it('counts nothing that does not play for everyone', async () => {
    const w = await grown();
    await w.make('p2', 'Kept', { made_from: w.la, private: true });
    await trashPage(w.env as never, 'p1', w.c, 'person');
    expect(titles((await w.lounge('p2')).get(w.la))).toEqual({ from: undefined, kids: [['Shore', undefined]], n: 1 });
  });

  it('has no copy nothing was changed in', async () => {
    const w = await grown(), d = ((await w.app('p2', w.la + '/remix', 'POST')).body as unknown as { id: string }).id;
    await w.up('p2', d);
    expect((await w.lounge()).get(w.la)!.n).toBe(2);
  });

  it("stands the same on a maker's page", async () => {
    const w = await grown(), maker = await makerOf(w.env.DB, w.la);
    expect(titles(maker!.pages.find((p) => p.title === 'Storm')?.branch)).toEqual({ from: undefined, kids: [['Shore', 'Sand']], n: 2 });
  });
});
