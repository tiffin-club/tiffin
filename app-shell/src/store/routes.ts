import { personOf } from '../account/auth.js';
import { withBridge } from '../play/bridge.js';
import { playHeaders } from '../play/serve.js';
import { cover, pictureSites, product } from './pages.js';
import { base, readStore, storeUrl, type Fetch, type Seen, type Store } from './read.js';

/*
 * Tiffins made from stores (owner 2026-12-08: a brand's own mall becomes a tiffin). Anyone signed in can make one by
 * giving a store's address; it is read from the store's own pages, kept one per store, and refreshed whenever someone
 * makes it again. Lounge shows every store's tiffin; Mine shows the ones you made. The pages are drawn from what was
 * read each time they are asked for, so a better page design reaches every tiffin at once.
 */
export interface StoreEnv { DB?: D1Database; APP_ORIGIN?: string }
export interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number }

const MAKES_PER_DAY = 12;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
export const tiffinId = (host: string): string => base(host).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const day = (): string => new Date().toISOString().slice(0, 10);

interface Row { id: string; name: string; data: string; made_by: string | null }
const pagesOf = (r: Row): PageInfo[] => {
  const s = JSON.parse(r.data) as Store;
  return [{ id: `t-${r.id}-0`, title: base(s.host), tiffin: s.mark, color: '#121110', likes: 0 }, ...s.items.map((it, n) => ({ id: `t-${r.id}-${n + 1}`, title: it.name, tiffin: s.mark, color: '#1b1917', likes: 0 }))];
};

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

  const play = path.match(/^\/play\/t-([a-z0-9-]{1,48})-(\d{1,2})$/);
  if (play) {
    if (!env.DB) return new Response('Not found', { status: 404 });
    const row = await env.DB.prepare('SELECT id, name, data, made_by FROM tiffins WHERE id = ?').bind(play[1]!).first<Row>();
    const s = row ? JSON.parse(row.data) as Store : null, n = Number(play[2]);
    const item = s && n > 0 ? s.items[n - 1] : undefined;
    if (!s || (n > 0 && !item)) return new Response('Not found', { status: 404 });
    // A page plays inside the app only; the answer depends on how it was asked for.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    // It may show pictures only from the store's own sites, and a clip's thumbnail.
    const headers = playHeaders(url.origin, pictureSites(s));
    headers.set('vary', 'Sec-Fetch-Dest');
    return new Response(withBridge(item ? product(s, item) : cover(s)), { headers });
  }

  if (path === '/api/make' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const at = storeUrl(((await request.json().catch(() => ({}))) as { url?: unknown }).url);
    if (!at) return json({ error: 'BAD_URL' }, 400);
    const n = (await env.DB.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('make:' + p.id, day()).first<{ n: number }>())?.n ?? 0;
    if (n > MAKES_PER_DAY) return json({ error: 'MAKE_LIMIT' }, 429);
    // Asked for as a stream, the store's name and each product go out as they are read, so the person watches the
    // tiffin being made instead of waiting; the last line is the outcome. Otherwise the outcome alone.
    const make = async (seen?: (e: Seen) => void): Promise<[unknown, number]> => {
      const s = await readStore(at, get, seen);
      if (!s) return [{ error: 'STORE_UNREACHABLE' }, 502];
      if (!s.items.length) return [{ error: 'NO_PRODUCTS' }, 422];
      const id = tiffinId(at.hostname);
      // One tiffin per store: making it again refreshes what was read; whoever made it first keeps it in their Mine.
      await env.DB!.prepare('INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET origin = excluded.origin, name = excluded.name, data = excluded.data, made_at = excluded.made_at, made_by = COALESCE(tiffins.made_by, excluded.made_by)')
        .bind(id, s.origin, s.mark, p.id, JSON.stringify(s), Date.now()).run();
      return [{ tiffin: { id, name: s.mark, pages: s.items.length + 1 } }, 200];
    };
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
