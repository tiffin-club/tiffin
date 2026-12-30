import type { LineNode } from '../src/page/line.js';
import type { GoodNews } from '../src/page/goodnews.js';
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

/** The one piece of good news the curtain opens on: what others did with a person's works. */
describe('good news', () => {
  async function world2() {
    const w = await world();
    const news = async (who: Who) => ((await (await feed(new Request(`${ORIGIN}/api/news`, { headers: { cookie: 'tf_sess=' + who.repeat(8) } }), w.env as never))!.json()) as { news: GoodNews | null }).news;
    const seen = async (who: Who, at: number) => (await feed(new Request(`${ORIGIN}/api/news`, { method: 'POST', headers: { cookie: 'tf_sess=' + who.repeat(8), 'x-tiffin': '1' }, body: JSON.stringify({ at }) }), w.env as never))!.status;
    const a = await w.make('p1', 'Storm'); await shareCopy(w.env, 'p1', a); await allowRemix(w.env.DB, 'p1', a, true);
    const la = await copyIdOf(a);
    const say = (who: Who, text: string, at: number) => w.raw.prepare("INSERT INTO comments (id, page_id, person_id, text, at) VALUES (?, ?, ?, ?, ?)").run('c' + at, a, who, text, at);
    return { ...w, news, seen, say, a, la };
  }

  it('is nothing where nobody else has done anything', async () => {
    const w = await world2();
    w.say('p1', 'my own', Date.now());
    expect(await w.news('p1')).toBeNull();
  });

  it('brings a work made from theirs before a comment or a like, and each once', async () => {
    const w = await world2(), t = Date.now() - 1000;
    w.say('p2', 'lovely', t);
    w.raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, 'p2', 'like', ?)").run(w.a, t);
    const b = await w.make('p2', 'Shore', { made_from: w.la, private: true });
    expect((await w.news('p1'))!.kind).toBe('comment');
    await shareCopy(w.env, 'p2', b);
    const made = (await w.news('p1'))!;
    expect([made.kind, made.page, made.who?.name, made.of?.id]).toEqual(['made', await copyIdOf(b), 'Bo', w.a]);
    expect(await w.seen('p1', made.at)).toBe(200);
    expect(await w.news('p1')).toBeNull();
  });

  it('tells of one whose maker put it up by hand, with no line said of the change', async () => {
    const w = await world2(), b = await w.make('p2', 'Shore', { made_from: w.la, private: true });
    w.raw.prepare("UPDATE page_versions SET by = 'person', message = NULL WHERE page_id = ?").run(b);
    await shareCopy(w.env, 'p2', b);
    expect((await w.news('p1'))?.kind).toBe('made');
  });

  it('counts likes where that is all there is', async () => {
    const w = await world2();
    w.raw.prepare("INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, 'p2', 'like', ?)").run(w.a, Date.now());
    const n = (await w.news('p1'))!;
    expect([n.kind, n.n, n.page]).toEqual(['liked', 1, w.la]);
  });

  it('tells nothing of a work that does not play for everyone', async () => {
    const w = await world2();
    await w.make('p2', 'Kept', { made_from: w.la, private: true });
    expect(await w.news('p1')).toBeNull();
  });
});
