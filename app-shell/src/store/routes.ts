import { personOf } from '../account/auth.js';
import { withBridge } from '../play/bridge.js';
import { playHeaders } from '../play/serve.js';
import { coverPage, pictureSites } from './pages.js';
import { piecePage, piecesOf } from './piece.js';
import { base, readStore, storeUrl, type Fetch, type Seen, type Store } from './read.js';

/*
 * Tiffins made from stores (owner 2026-12-08: a brand's own mall becomes a tiffin). Anyone signed in can make one by
 * giving a store's address; it is read from the store's own pages, kept one per store, and refreshed whenever someone
 * makes it again. Lounge shows every store's tiffin; Mine shows the ones you made. The pages are drawn from what was
 * read each time they are asked for, so a better page design reaches every tiffin at once.
 */
export interface StoreEnv { DB?: D1Database; R2?: R2Bucket; APP_ORIGIN?: string }
export interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number }

const MAKES_PER_DAY = 12;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
export const tiffinId = (host: string): string => base(host).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const day = (): string => new Date().toISOString().slice(0, 10);

interface Row { id: string; name: string; data: string; made_by: string | null }
/** What D1 keeps of a store when R2 keeps the whole of it: enough to list it. */
type Index = Pick<Store, 'host' | 'mark'> & { at: string; pieces?: string[] };
/**
 * A store tiffin is its cover, then a page per chosen product (owner 12-08: pages people enjoy and buy from, bundled).
 * Page ids: t-{tiffin} for the cover, t-{tiffin}.{n} for the n-th product page.
 */
const pagesOf = (r: Row): PageInfo[] => {
  const s = JSON.parse(r.data) as Index;
  const pieces = s.pieces ?? [];
  return [{ id: `t-${r.id}`, title: base(s.host), tiffin: s.mark, color: '#121110', likes: 0 },
    ...pieces.map((name, i) => ({ id: `t-${r.id}.${i + 1}`, title: name, tiffin: s.mark, color: '#121110', likes: 0 }))];
};
/*
 * What was read, whole. With R2 it is kept there, so its size (a brand's logo carried inline, every product and every
 * picture) never limits the page; D1 keeps the index. Without R2 (a local walk), D1 keeps it all.
 */
const keyOf = (id: string): string => `tiffins/${id}.json`;
async function keep(env: StoreEnv, id: string, s: Store): Promise<string> {
  if (!env.R2) return JSON.stringify({ ...s, pieces: piecesOf(s.items).map((it) => it.name) });
  await env.R2.put(keyOf(id), JSON.stringify(s), { httpMetadata: { contentType: 'application/json' } });
  return JSON.stringify({ host: s.host, mark: s.mark, at: keyOf(id), pieces: piecesOf(s.items).map((it) => it.name) } satisfies Index);
}
async function storeOf(env: StoreEnv, r: Row): Promise<Store | null> {
  const d = JSON.parse(r.data) as (Store & { pieces?: string[] }) | Index;
  if (!('at' in d)) return d;
  const o = await env.R2?.get(d.at);
  return o ? (JSON.parse(await o.text()) as Store) : null;
}

/** Counts one make against the person's day; false once the day's makes are spent. */
export async function spendMake(db: D1Database, personId: string): Promise<boolean> {
  const n = (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('make:' + personId, day()).first<{ n: number }>())?.n ?? 0;
  return n <= MAKES_PER_DAY;
}

/** Reads the store and keeps its tiffin for the person, the way the app and the connector both make one. */
export async function makeTiffin(env: StoreEnv, personId: string, at: URL, get: Fetch, seen?: (e: Seen) => void): Promise<[{ tiffin: { id: string; name: string } } | { error: string }, number]> {
  const s = await readStore(at, get, seen);
  if (!s) return [{ error: 'STORE_UNREACHABLE' }, 502];
  if (!s.items.length) return [{ error: 'NO_PRODUCTS' }, 422];
  const id = tiffinId(at.hostname);
  // One tiffin per store: making it again refreshes what was read; whoever made it first keeps it in their Mine.
  await env.DB!.prepare('INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET origin = excluded.origin, name = excluded.name, data = excluded.data, made_at = excluded.made_at, made_by = COALESCE(tiffins.made_by, excluded.made_by)')
    .bind(id, s.origin, s.mark, personId, await keep(env, id, s), Date.now()).run();
  return [{ tiffin: { id, name: s.mark } }, 200];
}

/** Answers the store routes; null for anything else. `house`: the pages a person sees when there is nothing else. */
export async function stores(request: Request, env: StoreEnv, house: PageInfo[], get: Fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;

  if (path === '/api/feed' && request.method === 'GET') {
    if (!env.DB) return json({ pages: house });
    const mine = url.searchParams.get('tab') === 'mine';
    const p = mine ? await personOf(request, env.DB) : null;
    const rows = mine
      ? (p ? (await env.DB.prepare('SELECT id, name, data, made_by FROM tiffins WHERE made_by = ? ORDER BY made_at DESC LIMIT 6').bind(p.id).all<Row>()).results : [])
      : (await env.DB.prepare('SELECT id, name, data, made_by FROM tiffins ORDER BY made_at DESC LIMIT 12').all<Row>()).results;
    const made = rows.flatMap(pagesOf);
    return json({ pages: mine && made.length ? made : [...made, ...house] });
  }

  const play = path.match(/^\/play\/t-([a-z0-9-]{1,48})(?:\.([1-9]\d?))?$/);
  if (play) {
    if (!env.DB) return new Response('Not found', { status: 404 });
    const row = await env.DB.prepare('SELECT id, name, data, made_by FROM tiffins WHERE id = ?').bind(play[1]!).first<Row>();
    if (!row) return new Response('Not found', { status: 404 });
    // A page plays inside the app only; the answer depends on how it was asked for.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    const s = await storeOf(env, row);
    if (!s) return new Response('Not found', { status: 404 });
    // It may show pictures only from the store's own sites, and clips' thumbnails.
    const headers = playHeaders(url.origin, pictureSites(s));
    headers.set('vary', 'Sec-Fetch-Dest');
    if (!play[2]) return new Response(withBridge(coverPage(s)), { headers });
    const it = piecesOf(s.items)[Number(play[2]) - 1];
    return it ? new Response(withBridge(piecePage(s, it)), { headers }) : new Response('Not found', { status: 404 });
  }

  if (path === '/api/make' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const at = storeUrl(((await request.json().catch(() => ({}))) as { url?: unknown }).url);
    if (!at) return json({ error: 'BAD_URL' }, 400);
    if (!(await spendMake(env.DB, p.id))) return json({ error: 'MAKE_LIMIT' }, 429);
    // Asked for as a stream, the store's name and each product go out as they are read, so the person watches the
    // tiffin being made instead of waiting; the last line is the outcome. Otherwise the outcome alone.
    const make = (seen?: (e: Seen) => void): Promise<[unknown, number]> => makeTiffin(env, p.id, at, get, seen);
    if (!/application\/x-ndjson/.test(request.headers.get('accept') ?? '')) { const [body, status] = await make(); return json(body, status); }
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const w = writable.getWriter(), line = (o: unknown): Promise<void> => w.write(new TextEncoder().encode(JSON.stringify(o) + '\n'));
    void (async () => {
      try { const [body] = await make((e) => void line(e)); await line(body); }
      catch { await line({ error: 'STORE_UNREACHABLE' }).catch(() => {}); }
      finally { await w.close().catch(() => {}); }
    })();
    return new Response(readable, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
  }
  return null;
}
