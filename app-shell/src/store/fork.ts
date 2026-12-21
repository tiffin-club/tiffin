import { linkKey, linkOpens, type LinkEnv } from '../page/link.js';
import { shownName, shownPicture } from '../account/shown.js';
import { goOf } from './go.js';
import { curatorOf, type By } from './curator.js';
import { personOf } from '../account/auth.js';
import { dayOf } from '../page/bundle.js';
import { withBridge } from '../play/bridge.js';
import { playHeaders } from '../play/serve.js';
import { coverPage, pictureSites } from './pages.js';
import { piecePage, titleOf } from './piece.js';
import { base, cardPictures, readStore, type Fetch, type Store } from './read.js';

/*
 * A Lounge tiffin made the person's own (spec 12-11, Lounge Fork step 1). The tap keeps, 1:1, what the Lounge showed at
 * that moment: a copy of what was read of the store and the pages it was published with, played by the same code as the
 * Lounge's, so front and back are the original's. The copy is theirs: the original republished or read again never moves
 * its pages. Their agent keeps it up from then on: once a day it reads the store again into the copy (prices, stock,
 * pictures), with no model, and a page they kept stays even when the store stops selling it, as it was last read.
 * Page ids: f-{fork} for the cover, f-{fork}.{n} for the n-th product page.
 */
export interface ForkEnv extends LinkEnv { DB?: D1Database; R2?: R2Bucket; PLACE?: string }
interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number; cover?: string; kept?: true; key?: string; day?: number; by?: By }

const DAY = 24 * 3600_000, PER_TICK = 3;
const PAGE = /^pg_[a-z0-9]{12,32}$/;
const LOUNGE = /^t-([a-z0-9-]{1,48})(?:\.([1-9]\d?))?$/;
const PLAY = /^\/play\/f-([a-z0-9]{12})(?:\.([1-9]\d?))?$/;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const newId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
const keyOf = (id: string): string => `forks/${id}.json`;

/** What the row keeps: where the copy is (R2), or the copy itself (no R2), and the pages it holds, in order. */
type Kept = { host: string; mark: string; color?: string; pieces: string[]; at?: string } | (Store & { pieces: string[] });
interface Row { id: string; name: string; data: string }

async function copyOf(env: ForkEnv, data: string): Promise<{ s: Store; pieces: string[] } | null> {
  const d = JSON.parse(data) as Kept;
  if (!('at' in d) || !d.at) return 'items' in d ? { s: d, pieces: d.pieces } : null;
  const o = await env.R2?.get(d.at);
  return o ? { s: JSON.parse(await o.text()) as Store, pieces: d.pieces } : null;
}
async function put(env: ForkEnv, id: string, s: Store, pieces: string[]): Promise<string> {
  if (!env.R2) return JSON.stringify({ ...s, pieces });
  await env.R2.put(keyOf(id), JSON.stringify(s), { httpMetadata: { contentType: 'application/json' } });
  return JSON.stringify({ host: s.host, mark: s.mark, ...(s.kit?.color ? { color: s.kit.color } : {}), pieces, at: keyOf(id) } satisfies Kept);
}
/** The store tiffin's own read, as routes.ts keeps it (R2, or inline without R2). */
async function readOf(env: ForkEnv, data: string): Promise<{ s: Store; pieces: string[] } | null> {
  const d = JSON.parse(data) as { at?: string; pieces?: string[] } & Partial<Store>;
  if (!d.at) return d.items ? { s: d as Store, pieces: d.pieces ?? [] } : null;
  const o = await env.R2?.get(d.at);
  return o ? { s: JSON.parse(await o.text()) as Store, pieces: d.pieces ?? [] } : null;
}

/** The page of the copy that stands where the Lounge's page stood: the same product, or the cover. */
const pageIn = (id: string, pieces: string[], name: string | undefined): string => {
  const n = name ? pieces.indexOf(name) + 1 : 0;
  return `f-${id}${n ? '.' + n : ''}`;
};

/**
 * Makes a Lounge page's store tiffin the person's own. 404 for anything but a store tiffin's page as the Lounge has it.
 * The one who holds the tiffin gets a copy too (#566: answered with the Lounge's id and no copy, the twist after it had no
 * fork page to read and failed at once). Asked again, the same copy.
 */
export async function forkTiffin(env: ForkEnv, personId: string, page: unknown, key: unknown = null): Promise<[unknown, number]> {
  if (typeof page === 'string' && PAGE.test(page)) return keepPage(env, personId, page, typeof key === 'string' ? key : null);
  const m = typeof page === 'string' ? LOUNGE.exec(page) : null;
  const row = m ? await env.DB!.prepare('SELECT id, name, data FROM tiffins WHERE id = ?').bind(m[1]!).first<Row>() : null;
  const read = row ? await readOf(env, row.data).catch(() => null) : null;
  const n = m?.[2] ? Number(m[2]) : 0;
  if (!m || !row || !read || n > read.pieces.length) return [{ error: 'NOT_FOUND' }, 404];
  const name = n ? read.pieces[n - 1] : undefined;
  const had = await env.DB!.prepare('SELECT id, name, data FROM forks WHERE person_id = ? AND tiffin_id = ?').bind(personId, row.id).first<Row>();
  if (had) return [{ fork: { id: had.id, name: had.name }, page: pageIn(had.id, (JSON.parse(had.data) as Kept).pieces, name) }, 200];
  const id = newId(), now = Date.now();
  await env.DB!.prepare('INSERT INTO forks (id, person_id, tiffin_id, name, data, made_at, kept_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (person_id, tiffin_id) DO NOTHING')
    .bind(id, personId, row.id, read.s.mark, await put(env, id, read.s, read.pieces), now, now).run();
  return [{ fork: { id, name: read.s.mark }, page: pageIn(id, read.pieces, name) }, 200];
}

/*
 * Save (owner 12-18 "Make it mine"; the upload pivot: from any shared link, D5): the page stands in the person's Mine,
 * under Received, as the page itself, not a copy, so a page kept up every day stays alive there. A page in the Lounge
 * of this place, or one whose link the person holds (src/page/link.ts): saved by a link, it stays while that link lives.
 */
async function keepPage(env: ForkEnv, personId: string, id: string, key: string | null): Promise<[unknown, number]> {
  const r = await env.DB!.prepare('SELECT p.id, p.made_by, p.lounge_at, p.link_gen, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND p.place = ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.hidden_at IS NULL')
    .bind(id, env.PLACE ?? '').first<{ id: string; made_by: string; lounge_at: number | null; link_gen: number; subject: string }>();
  const linked = r && r.lounge_at === null && r.made_by !== personId ? await linkOpens(env, r, key) : false;
  if (!r || (r.lounge_at === null && !linked && r.made_by !== personId)) return [{ error: 'NOT_FOUND' }, 404];
  if (r.made_by !== personId) await env.DB!.prepare('INSERT INTO kept_pages (person_id, page_id, at, gen) VALUES (?, ?, ?, ?) ON CONFLICT (person_id, page_id) DO UPDATE SET gen = COALESCE(excluded.gen, kept_pages.gen)')
    .bind(personId, id, Date.now(), linked ? r.link_gen : null).run();
  return [{ fork: { id, name: r.subject }, page: id }, 200];
}

/** What Mine names the pages a person saved: one place beside their own subjects (the upload pivot: Mine is Shared and Received). */
export const RECEIVED = 'Received';

/** The pages the person saved, newest first, while each is in the Lounge or the link it was saved by lives; that link's key goes with it, so it plays. */
export async function keptPagesOf(env: ForkEnv, personId: string): Promise<PageInfo[]> {
  const rows = (await env.DB!.prepare('SELECT p.id, p.title, p.color, p.cover, p.updated_at, p.lounge_at, p.link_gen, k.gen, t.upkeep FROM kept_pages k JOIN pages p ON p.id = k.page_id JOIN tracks t ON t.id = p.track_id WHERE k.person_id = ? AND p.place = ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.hidden_at IS NULL AND (p.lounge_at IS NOT NULL OR (k.gen = p.link_gen AND p.link_gen > 0)) ORDER BY k.at DESC LIMIT 24')
    .bind(personId, env.PLACE ?? '').all<{ id: string; title: string; color: string; cover: string | null; updated_at: number; lounge_at: number | null; link_gen: number; gen: number | null; upkeep: string | null }>()).results;
  return Promise.all(rows.map(async (r) => {
    const key = r.gen !== null && r.gen === r.link_gen ? await linkKey(env, r.id, r.gen) : null;
    return { id: r.id, title: r.title, tiffin: RECEIVED, color: r.color, likes: 0, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), kept: true as const, ...(key ? { key } : {}), ...dayOf(r) };
  }));
}

/** The person's copies as Mine lists them: each one's cover, then its pages, the newest copy first. */
export async function forkPagesOf(env: ForkEnv, personId: string): Promise<PageInfo[]> {
  // Each fork carries the mark of the curator who published the store tiffin it was made from (curator.ts).
  const rows = (await env.DB!.prepare(`SELECT f.id, f.name, f.data, ${shownName('c')} AS by_name, ${shownPicture('c')} AS by_picture FROM forks f LEFT JOIN tiffins t ON t.id = f.tiffin_id LEFT JOIN people c ON c.id = t.made_by WHERE f.person_id = ? ORDER BY f.made_at DESC, f.rowid DESC LIMIT 6`).bind(personId).all<Row & { by_name: string | null; by_picture: string | null }>()).results;
  const copies = await Promise.all(rows.map((r) => copyOf(env, r.data).catch(() => null)));
  return rows.flatMap((r, k) => {
    const d = JSON.parse(r.data) as Kept, color = ('kit' in d ? d.kit?.color : d.color) ?? '';
    // Each card shows the store's own photo its page plays (the cover's banner, the product's photo).
    const pics = copies[k] ? cardPictures(copies[k]!.s, d.pieces) : [];
    const cover = (i: number): { cover?: string } => (pics[i] ? { cover: pics[i] } : {});
    const by = curatorOf(r.by_name, r.by_picture);
    return [{ id: `f-${r.id}`, title: base(d.host), tiffin: d.mark, color, likes: 0, ...cover(0), ...by },
      ...d.pieces.map((p, i) => ({ id: `f-${r.id}.${i + 1}`, title: titleOf(p), tiffin: d.mark, color, likes: 0, ...cover(i + 1), ...by }))];
  });
}

/**
 * The agent keeping each copy up (step 1's upkeep): a day after it was last kept, the store is read again into it. What
 * the store still sells comes as it is now; a page the person kept whose product is gone stays as it was last read. The
 * ids of the copies read again.
 */
export async function keepForks(env: ForkEnv, get: Fetch = fetch, now = Date.now()): Promise<string[]> {
  if (!env.DB) return [];
  const due = (await env.DB.prepare('SELECT id, name, data FROM forks WHERE kept_at + ? <= ? ORDER BY kept_at LIMIT ?').bind(DAY, now, PER_TICK).all<Row>()).results;
  const done: string[] = [];
  for (const r of due) {
    await env.DB.prepare('UPDATE forks SET kept_at = ? WHERE id = ?').bind(now, r.id).run();
    const was = await copyOf(env, r.data).catch(() => null);
    const fresh = was ? await readStore(new URL(was.s.origin), get).catch(() => null) : null;
    if (!was || !fresh?.items.length) continue;
    const gone = was.s.items.filter((it) => was.pieces.includes(it.name) && !fresh.items.some((x) => x.name === it.name));
    await env.DB.prepare('UPDATE forks SET data = ? WHERE id = ?').bind(await put(env, r.id, { ...fresh, items: [...fresh.items, ...gone] }, was.pieces), r.id).run();
    done.push(r.id);
  }
  return done;
}

/** The fork routes; null for anything else. */
export async function forks(request: Request, env: ForkEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  if (path === '/api/fork' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const asked = (await request.json().catch(() => ({}))) as { id?: unknown; k?: unknown };
    const [body, status] = await forkTiffin(env, p.id, asked.id, asked.k);
    return json(body, status);
  }
  const play = path.match(PLAY);
  if (!play) return null;
  // A page plays inside the app only; the answer depends on how it was asked for.
  if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
  const p = env.DB ? await personOf(request, env.DB) : null;
  const row = p ? await env.DB!.prepare('SELECT id, name, data FROM forks WHERE id = ? AND person_id = ?').bind(play[1]!, p.id).first<Row>() : null;
  const copy = row ? await copyOf(env, row.data).catch(() => null) : null;
  if (!copy) return new Response('Not found', { status: 404 });
  const headers = playHeaders(url.origin, pictureSites(copy.s));
  headers.set('vary', 'Sec-Fetch-Dest');
  if (!play[2]) return new Response(withBridge(coverPage(copy.s)), { headers });
  const it = copy.s.items.find((x) => x.name === copy.pieces[Number(play[2]) - 1]);
  return it ? new Response(withBridge(piecePage(copy.s, it, (to) => goOf(url.origin, `f-${row!.id}.${play[2]}`, to))), { headers }) : new Response('Not found', { status: 404 });
}

/** How much of a product's own words a twist is made on. */
const ABOUT = 800;
/**
 * A page of the person's own fork, as plain text: what a twist is made on (Lounge Fork step 2). Read here by its id from
 * their copy, so what the app claims never reaches the model; null for any other id or anyone else's fork.
 */
export async function forkText(env: ForkEnv, personId: string, page: unknown): Promise<string | null> {
  const m = typeof page === 'string' ? /^f-([a-z0-9]{12})(?:\.([1-9]\d?))?$/.exec(page) : null;
  const row = m && env.DB ? await env.DB.prepare('SELECT id, name, data FROM forks WHERE id = ? AND person_id = ?').bind(m[1]!, personId).first<Row>() : null;
  const copy = row ? await copyOf(env, row.data).catch(() => null) : null;
  if (!m || !copy) return null;
  const { s, pieces } = copy;
  const price = (it: { price: number | null; currency: string }): string => (it.price === null ? '' : ` ${it.price} ${it.currency}`);
  const head = [`tiffin: ${s.mark} (${s.host})`, ...(s.kit?.color ? [`brand colour: ${s.kit.color}`] : [])];
  if (!m[2]) return [...head, 'page: the store\'s cover', `products: ${s.items.filter((it) => pieces.includes(it.name)).map((it) => it.name + price(it)).join('; ')}`].join('\n');
  const it = s.items.find((x) => x.name === pieces[Number(m[2]) - 1]);
  if (!it) return null;
  return [...head, `page: ${it.name}`, `price:${price(it) || ' not listed'}${it.available ? '' : ' (sold out)'}`, `link: ${it.url}`, ...(it.about ? [`about: ${it.about.slice(0, ABOUT)}`] : [])].join('\n');
}
