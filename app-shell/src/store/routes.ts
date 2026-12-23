import { fillFeats } from '../page/feat.js';
import { shownName, shownPicture } from '../account/shown.js';
import { chaptersOf, mineTiffins, saveTiffin } from '../page/chapters.js';
import { goOf, handoff } from './go.js';
import { curatorOf, type By } from './curator.js';
import { personOf } from '../account/auth.js';
import { followedOf, followOf, makerOf } from '../page/maker.js';
import { loungePages, loungeSince, pagesOf as ownPages, placeOf } from '../page/bundle.js';
import { nest, takesOf } from '../page/takes.js';
import { linkKey, type LinkEnv } from '../page/link.js';
import { copyIdOf, groupsOf } from '../page/copy.js';
import { withBridge } from '../play/bridge.js';
import { playHeaders } from '../play/serve.js';
import { coverPage, pictureSites } from './pages.js';
import { forkPagesOf, forks, keptPagesOf } from './fork.js';
import { isTwin, TEST_DOMAIN } from '../gate.js';
import { chosen, leadsOf, MAX_PAGES, pageChoices, piecePage, titleOf } from './piece.js';
import { base, cardPictures, readStore, storeUrl, type Fetch, type Seen, type Store } from './read.js';

/*
 * Tiffins made from stores (owner 2026-12-08: a brand's own mall becomes a tiffin). Anyone signed in can make one by
 * giving a store's address; it is read from the store's own pages, kept one per store, and refreshed whenever someone
 * makes it again. Lounge shows every store's tiffin; Mine shows the ones you made. The pages are drawn from what was
 * read each time they are asked for, so a better page design reaches every tiffin at once.
 */
export interface StoreEnv extends LinkEnv { DB?: D1Database; R2?: R2Bucket; APP_ORIGIN?: string; PLACE?: string; LOUNGE_SINCE?: string; /** A twin's own day's makes, from wrangler.toml's env vars (#597). Production never sets it. */ MAKES_PER_DAY?: string }
export interface PageInfo { id: string; title: string; tiffin: string; color: string; likes: number; /** What the feed adds: how many comments the page holds (src/marks/comments.ts). */ comments?: number; /** The card's picture. */ cover?: string; /** The curator's mark (curator.ts). */ by?: By }

/** The day's makes: 12. A twin opens it in wrangler.toml's [env.staging]/[env.hermes] vars (MAKES_PER_DAY, #597); production keeps 12. */
const MAKES_PER_DAY = 12;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
export const tiffinId = (host: string): string => base(host).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const day = (): string => new Date().toISOString().slice(0, 10);

interface Row { id: string; name: string; data: string; made_at?: number; made_by: string | null; /** The curator's first name and picture (curator.ts). */ by_name?: string | null; by_picture?: string | null }
/** What D1 keeps of a store when R2 keeps the whole of it: enough to list it. */
type Index = Pick<Store, 'host' | 'mark'> & { at: string; pieces?: string[]; /** The brand's own colour, when the store states one. */ color?: string };
/**
 * A store tiffin is its cover, then a page per chosen product (pages people enjoy and buy from, bundled).
 * Page ids: t-{tiffin} for the cover, t-{tiffin}.{n} for the n-th product page.
 */
/** The curator's name and picture beside a store tiffin's row (curator.ts). */
const BY = `${shownName('c')} AS by_name, ${shownPicture('c')} AS by_picture`, BY_JOIN = 'LEFT JOIN people c ON c.id = t.made_by';
const pagesOf = (r: Row, store?: Store | null): PageInfo[] => {
  const s = JSON.parse(r.data) as Index & { kit?: { color?: string } };
  const pieces = s.pieces ?? [];
  // The brand's colour, or none: tiffin has no colour of its own to put on a store's page (the page tells its own).
  const color = s.color ?? s.kit?.color ?? '';
  // Mine's cards show the store's own photos (its gallery); the Lounge reads no store for its list.
  const pics = store ? cardPictures(store, pieces) : [];
  const cover = (i: number): { cover?: string } => (pics[i] ? { cover: pics[i] } : {});
  const by = curatorOf(r.by_name, r.by_picture);
  return [{ id: `t-${r.id}`, title: base(s.host), tiffin: s.mark, color, likes: 0, ...cover(0), ...by },
    ...pieces.map((name, i) => ({ id: `t-${r.id}.${i + 1}`, title: titleOf(name), tiffin: s.mark, color, likes: 0, ...cover(i + 1), ...by }))];
};
/*
 * What was read, whole. With R2 it is kept there, so its size (a brand's logo carried inline, every product and every
 * picture) never limits the page; D1 keeps the index. Without R2 (a local walk), D1 keeps it all. Either way the row
 * names the products published as pages, in order.
 */
const keyOf = (id: string): string => `tiffins/${id}.json`;
async function keep(env: StoreEnv, id: string, s: Store, pieces: string[]): Promise<string> {
  if (!env.R2) return JSON.stringify({ ...s, pieces });
  await env.R2.put(keyOf(id), JSON.stringify(s), { httpMetadata: { contentType: 'application/json' } });
  return JSON.stringify({ host: s.host, mark: s.mark, ...(s.kit?.color ? { color: s.kit.color } : {}), at: keyOf(id), pieces } satisfies Index);
}
async function storeOf(env: StoreEnv, r: Row): Promise<Store | null> {
  const d = JSON.parse(r.data) as (Store & { pieces?: string[] }) | Index;
  if (!('at' in d)) return d;
  const o = await env.R2?.get(d.at);
  return o ? (JSON.parse(await o.text()) as Store) : null;
}
const piecesIn = (data: string): string[] => (JSON.parse(data) as { pieces?: string[] }).pieces ?? [];

/** The most makes a person has in a day: the constant, or a twin's own count (1 to 1000); never production's. */
export const makesADay = (env: StoreEnv): number => {
  const n = Number(env.MAKES_PER_DAY);
  return isTwin(env) && Number.isInteger(n) && n >= 1 && n <= 1000 ? n : MAKES_PER_DAY;
};

/** Counts one make against the person's day; false once the day's makes are spent. */
export async function spendMake(env: StoreEnv, personId: string): Promise<boolean> {
  const n = (await env.DB!.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('make:' + personId, day()).first<{ n: number }>())?.n ?? 0;
  return n <= makesADay(env);
}

/** `pages`: the counts it can be published with; `yours`: whether the person holds it, and so may publish it. */
type Made = { tiffin: { id: string; name: string }; leads: { name: string; image: string }[]; pages: number[]; yours: boolean } | { error: string };
/**
 * Reads the store and keeps its tiffin for the person, the way the app and the connector both make one. Its pages are
 * not published yet (a new tiffin is its cover alone): the answer offers the products that may lead it. Made again,
 * it keeps the pages it was published with, those the store still sells.
 */
export async function makeTiffin(env: StoreEnv, personId: string, at: URL, get: Fetch, seen?: (e: Seen) => void): Promise<[Made, number]> {
  const s = await readStore(at, get, seen);
  if (!s) return [{ error: 'STORE_UNREACHABLE' }, 502];
  if (!s.items.length) return [{ error: 'NO_PRODUCTS' }, 422];
  const id = tiffinId(at.hostname);
  const was = await env.DB!.prepare('SELECT data FROM tiffins WHERE id = ?').bind(id).first<{ data: string }>();
  const pieces = was ? piecesIn(was.data).filter((n) => s.items.some((it) => it.name === n)) : [];
  // One tiffin per store: making it again refreshes what was read; whoever made it first keeps it in their Mine. One
  // held by a staging test person holds nothing: the next person to make it takes it.
  const held = await env.DB!.prepare(`INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET origin = excluded.origin, name = excluded.name, data = excluded.data, made_at = excluded.made_at,
    made_by = CASE WHEN tiffins.made_by IS NULL OR EXISTS (SELECT 1 FROM people WHERE id = tiffins.made_by AND email LIKE '%@${TEST_DOMAIN}') THEN excluded.made_by ELSE tiffins.made_by END RETURNING made_by`)
    .bind(id, s.origin, s.mark, personId, await keep(env, id, s, pieces), Date.now()).first<{ made_by: string | null }>();
  const leads = leadsOf(s.items);
  return [{ tiffin: { id, name: s.mark }, leads, pages: pageChoices(leads.length), yours: held?.made_by === personId }, 200];
}

/**
 * Publishes a tiffin's pages: the product chosen to lead, then the best of the rest, as many as asked (one to six, after
 * the cover). Only the person who holds the tiffin publishes it. A publish is metered by the products it puts out that
 * were not out before, for the person who published (tiffin earns in proportion to the pages published).
 */
export async function publishTiffin(env: StoreEnv, personId: string, id: string, lead: unknown, pages: unknown): Promise<[{ tiffin: { id: string; name: string }; pages: number } | { error: string }, number]> {
  if (!Number.isInteger(pages) || (pages as number) < 1 || (pages as number) > MAX_PAGES) return [{ error: 'BAD_PAGES' }, 400];
  const row = await env.DB!.prepare('SELECT id, name, data, made_by FROM tiffins WHERE id = ?').bind(String(id)).first<Row>();
  const s = row ? await storeOf(env, row) : null;
  if (!row || !s) return [{ error: 'NOT_FOUND' }, 404];
  if (row.made_by !== personId) return [{ error: 'NOT_YOURS' }, 403];
  const these = chosen(s.items, String(lead ?? ''), pages as number);
  if (!these) return [{ error: 'BAD_LEAD' }, 400];
  // Counted: the products this puts out that were not out before. Changing only the lead puts nothing new out.
  const before = piecesIn(row.data), fresh = these.filter((it) => !before.includes(it.name)).length;
  const data = JSON.parse(row.data) as Record<string, unknown>;
  data.pieces = these.map((it) => it.name);
  await env.DB!.batch([
    env.DB!.prepare('UPDATE tiffins SET data = ? WHERE id = ?').bind(JSON.stringify(data), row.id),
    ...(fresh ? [env.DB!.prepare('INSERT INTO published (tiffin_id, person_id, pages, lead, at) VALUES (?, ?, ?, ?, ?)').bind(row.id, personId, fresh, these[0]!.name, Date.now())] : []),
  ]);
  return [{ tiffin: { id: row.id, name: row.name }, pages: these.length }, 200];
}

/** How much of a product's own words the curtain agent is handed. */
const OPEN_ABOUT = 800;
/**
 * A store's tiffin page open under the curtain (cover `t-{id}`, product `t-{id}.{n}`), as plain text for the agent. A
 * store tiffin is the Lounge's, shown to everyone, so it is read whoever holds it; null for any other id.
 */
export async function openedStore(env: StoreEnv, id: unknown): Promise<string | null> {
  const m = typeof id === 'string' ? id.match(/^t-([a-z0-9-]{1,48})(?:\.([1-9]\d?))?$/) : null;
  if (!m || !env.DB) return null;
  const row = await env.DB.prepare('SELECT id, name, data, made_by FROM tiffins WHERE id = ?').bind(m[1]!).first<Row>();
  const s = row ? await storeOf(env, row).catch(() => null) : null;
  if (!row || !s) return null;
  const price = (it: { price: number | null; currency: string }): string => (it.price === null ? '' : ` ${it.price} ${it.currency}`);
  const head = [`tiffin: ${s.mark} (${s.host})`];
  if (!m[2]) return [...head, 'page: the store\'s cover', `products: ${s.items.slice(0, 12).map((it) => it.name + price(it)).join('; ')}`].join('\n');
  const it = s.items.find((x) => x.name === piecesIn(row.data)[Number(m[2]) - 1]);
  if (!it) return null;
  return [...head, `page: ${it.name}`, `price:${price(it) || ' not listed'}${it.available ? '' : ' (sold out)'}`, ...(it.rating ? [`rating: ${it.rating.value} from ${it.rating.count}`] : []), ...(it.about ? [`about: ${it.about.slice(0, OPEN_ABOUT)}`] : [])].join('\n');
}

/** Answers the store routes; null for anything else. `house`: the pages a person sees when there is nothing else. */
/** The person's own pages, each with the key of its live link (src/page/link.ts): Mine is the only place a key is given; a stopped link gives none. */
async function keyed<T extends { id: string }>(env: LinkEnv & { DB: D1Database }, ps: T[]): Promise<(T & { key?: string })[]> {
  const gens = new Map<string, number>();
  for (let i = 0; i < ps.length; i += 90) {
    const part = ps.slice(i, i + 90).map((p) => p.id);
    for (const r of (await env.DB.prepare(`SELECT id, link_gen FROM pages WHERE id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ id: string; link_gen: number }>()).results) gens.set(r.id, r.link_gen);
  }
  return Promise.all(ps.map(async (p) => { const key = await linkKey(env, p.id, gens.get(p.id) ?? 1); return key ? { ...p, key } : p; }));
}

/**
 * The Lounge's order (owner 12-18, VC Lounge D2): newest post first, whether a page sent from Mine (by when it was sent)
 * or a store's tiffin (by when it was made or made again), a store's cover and its product pages kept together.
 */
export function byPosted<T>(sent: { at: number; pages: T[] }[], stores: { at: number; pages: T[] }[]): T[] {
  return [...sent, ...stores].sort((a, b) => b.at - a.at).flatMap((g) => g.pages);
}

export async function stores(request: Request, env: StoreEnv, house: PageInfo[], get: Fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  const forked = (await forks(request, env)) ?? (await handoff(request, env));
  if (forked) return forked;

  // A maker's public page, asked by one of their Lounge works (src/page/maker.ts).
  if (path === '/api/maker' && request.method === 'GET') {
    const id = url.searchParams.get('page') ?? '';
    if (!env.DB || !/^(pg_[a-z0-9]{1,40}|t-[a-z0-9-]{1,48}(\.\d{1,2})?)$/.test(id)) return json({ error: 'NOT_FOUND' }, 404);
    const m = await makerOf(env.DB, id, placeOf(env), loungeSince(env), (await personOf(request, env.DB))?.id ?? null);
    return m ? json(m) : json({ error: 'NOT_FOUND' }, 404);
  }
  // Following a maker, asked by one of their works (src/page/maker.ts followOf): their page counts it, the Lounge brings them first.
  if (path === '/api/maker/follow' && request.method === 'POST' && env.DB) {
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const b = await request.json().catch(() => null) as { page?: unknown; on?: unknown } | null;
    const id = typeof b?.page === 'string' ? b.page : '';
    if (!/^(pg_[a-z0-9]{1,40}|t-[a-z0-9-]{1,48}(\.\d{1,2})?)$/.test(id)) return json({ error: 'NOT_FOUND' }, 404);
    const r = await followOf(env.DB, p.id, id, b?.on !== false);
    return r === 'ok' ? json({ ok: true, following: b?.on !== false }) : json({ error: r }, r === 'SELF' ? 409 : 404);
  }

  // A tiffin as a magazine (src/page/chapters.ts): its chapters for the sheet Focus and Mine open on it; Mine's covers; saving one.
  const tiffinAt = /^\/api\/tiffins\/(tr_[A-Za-z0-9]+)\/(chapters|save)$/.exec(path);
  if (tiffinAt && env.DB) {
    const p = await personOf(request, env.DB), tr = tiffinAt[1]!;
    if (tiffinAt[2] === 'chapters' && request.method === 'GET') {
      const c = await chaptersOf(env.DB, tr, p?.id ?? null, placeOf(env));
      return c ? json(c) : json({ error: 'NOT_FOUND' }, 404);
    }
    if (tiffinAt[2] === 'save' && (request.method === 'POST' || request.method === 'DELETE')) {
      if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
      if (!p) return json({ error: 'SIGN_IN' }, 401);
      return (await saveTiffin(env.DB, p.id, tr, request.method === 'POST', placeOf(env))) ? json({ ok: true }) : json({ error: 'NOT_FOUND' }, 404);
    }
  }
  if (path === '/api/mine/tiffins' && request.method === 'GET' && env.DB) {
    const p = await personOf(request, env.DB);
    return json({ tiffins: p ? await mineTiffins(env.DB, p.id, placeOf(env)) : [] });
  }
  if (path === '/api/feed' && request.method === 'GET') {
    if (!env.DB) return json({ pages: house });
    const tab = url.searchParams.get('tab'), mine = tab === 'mine';
    // Liked and Favorites (the profile's rows) are the pages the person marked so, newest mark first.
    const marked = tab === 'like' || tab === 'favorite' ? tab : null;
    const p = mine || marked ? await personOf(request, env.DB) : null;
    const rows = mine
      ? (p ? (await env.DB.prepare(`SELECT t.id, t.name, t.data, t.made_by, ${BY} FROM tiffins t ${BY_JOIN} WHERE t.made_by = ? ORDER BY t.made_at DESC LIMIT 6`).bind(p.id).all<Row>()).results : [])
      : (await env.DB.prepare(`SELECT t.id, t.name, t.data, t.made_by, t.made_at, ${BY} FROM tiffins t ${BY_JOIN} ORDER BY t.made_at DESC LIMIT ${marked ? 200 : 12}`).all<Row>()).results;
    // Mine leads with the pages the curator made for this person, then the Lounge pages and tiffins they made theirs, then the stores
    // they made into tiffins.
    const stores = mine ? await Promise.all(rows.map((r) => storeOf(env, r).catch(() => null))) : [];
    const made = [...(p ? [...await keyed(env as LinkEnv & { DB: D1Database }, await ownPages(env.DB, p.id, placeOf(env))), ...await keptPagesOf(env, p.id), ...await forkPagesOf(env, p.id)] : []), ...rows.flatMap((r, i) => pagesOf(r, stores[i]))];
    // The Lounge leads with what was posted last, a page sent from Mine and a store's tiffin alike, then the house's.
    const since = loungeSince(env);
    const sent = mine ? [] : await loungePages(env.DB, placeOf(env), since);
    // A Lounge page from before features were kept is read once now (src/page/feat.ts), a few a time.
    if (!mine) await fillFeats(env as { DB: D1Database; R2?: R2Bucket }, sent).catch(() => undefined);
    // Mine is only what the person keeps (owner 2026-12-19, the strip): nothing of theirs, it is empty, and the home says so by its shape.
    let pages: (PageInfo & { takes?: PageInfo[] })[] = mine ? made
      : marked ? [...sent.map(({ at: _, ...page }) => page), ...made, ...house]
      : [...byPosted<PageInfo>(sent.map(({ at, ...page }) => ({ at, pages: [page] })), rows.filter((r) => (r.made_at ?? 0) >= since).map((r) => ({ at: r.made_at ?? 0, pages: pagesOf(r) }))), ...(since ? [] : house)];
    // A subject is listed once, its other takes under it (src/page/takes.ts).
    // A take of the person's own carries its key too, so a take they share plays for whoever it is sent to.
    const takes = mine ? await keyed(env as LinkEnv & { DB: D1Database }, await takesOf(env.DB, pages.map((x) => x.id))) : await takesOf(env.DB, pages.map((x) => x.id));
    if (marked) {
      // Liked and Favorites list the take that was marked, as it is, with no takes beside it.
      const all = [...pages, ...takes.map(({ take_of: _, ...t }) => t)];
      const ids = p ? (await env.DB.prepare('SELECT page_id FROM marks WHERE person_id = ? AND kind = ? ORDER BY at DESC').bind(p.id, marked).all<{ page_id: string }>()).results.map((r) => r.page_id) : [];
      // A mark sits on the original; the list may show its copy.
      const groups = await groupsOf(env.DB, all.map((x) => x.id));
      pages = [...new Set(ids.flatMap((id) => all.filter((x) => groups.get(x.id)!.includes(id))))];
    } else pages = nest(pages, takes);
    // Each page's likes from everyone but the asker, whose own like the app adds (src/marks/marks.ts).
    const asker = p ?? await personOf(request, env.DB);
    // Asked in pieces: D1 binds at most 100 values to one query, and Mine can bring more pages than that.
    // Likes and words are the original's (copy.ts): each page listed is counted with its copy or original.
    const listed = pages.flatMap((x) => [x.id, ...(x.takes ?? []).map((t) => t.id)]), groups = await groupsOf(env.DB, listed);
    const ids = [...new Set([...groups.values()].flat())], pieces = Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90));
    const counts = (await Promise.all(pieces.map(async (part) => (await env.DB!.prepare(`SELECT page_id, COUNT(*) AS n FROM marks WHERE kind = 'like' AND person_id != ? AND page_id IN (${part.map(() => '?').join(',')}) GROUP BY page_id`)
      .bind(asker?.id ?? '', ...part).all<{ page_id: string; n: number }>()).results))).flat();
    const said = (await Promise.all(pieces.map(async (part) => (await env.DB!.prepare(`SELECT page_id, COUNT(*) AS n FROM comments WHERE page_id IN (${part.map(() => '?').join(',')}) GROUP BY page_id`)
      .bind(...part).all<{ page_id: string; n: number }>()).results))).flat();
    const sum = (rows: { page_id: string; n: number }[], id: string): number => [...new Set(groups.get(id))].reduce((n, x) => n + (rows.find((c) => c.page_id === x)?.n ?? 0), 0);
    const counted = <T extends PageInfo>(x: T): T => ({ ...x, likes: sum(counts, x.id), comments: sum(said, x.id) });
    // Mine says when someone else last played each of the person's own pages (src/page/views.ts never counts the owner's), so its card lights.
    const own = mine ? pages.filter((x) => x.id.startsWith('pg_') && !(x as { kept?: true }).kept).map((x) => x.id) : [];
    const used = new Map((await Promise.all(Array.from({ length: Math.ceil(own.length / 90) }, (_, i) => own.slice(i * 90, i * 90 + 90)).map(async (part) => (await env.DB!.prepare(`SELECT page_id, MAX(at) AS at FROM page_views WHERE page_id IN (${part.map(() => '?').join(',')}) GROUP BY page_id`)
      .bind(...part).all<{ page_id: string; at: number }>()).results))).flat().map((r) => [r.page_id, r.at]));
    // Mine shows each of the person's own pages' views and remixes (owner 2026-12-20): the page's and its Lounge copy's (copy.ts) counted together.
    // A remix is someone making it theirs (kept_pages); views are src/page/views.ts's, which never counts the owner.
    const copies = new Map(await Promise.all(own.map(async (id) => [await copyIdOf(id), id] as const)));
    const both = [...own, ...copies.keys()], parts = Array.from({ length: Math.ceil(both.length / 90) }, (_, i) => both.slice(i * 90, i * 90 + 90));
    const tally = async (table: 'page_views' | 'kept_pages'): Promise<Map<string, number>> => (await Promise.all(parts.map(async (part) => (await env.DB!.prepare(`SELECT page_id, COUNT(*) AS n FROM ${table} WHERE page_id IN (${part.map(() => '?').join(',')}) GROUP BY page_id`)
      .bind(...part).all<{ page_id: string; n: number }>()).results))).flat().reduce((m, r) => { const id = copies.get(r.page_id) ?? r.page_id; return m.set(id, (m.get(id) ?? 0) + r.n); }, new Map<string, number>());
    const [views, remixes] = own.length ? await Promise.all([tally('page_views'), tally('kept_pages')]) : [new Map<string, number>(), new Map<string, number>()];
    const owned = new Set(own);
    // The Lounge brings a followed maker's works first (web/src/magazine.ts followedFirst): marked for the follower alone.
    const followed = !mine && !marked && asker ? await followedOf(env.DB, asker.id, pages.map((x) => x.id)) : new Set<string>();
    return json({ pages: pages.map((x) => ({ ...counted(x), ...(followed.has(x.id) ? { followed: true } : {}), ...(used.has(x.id) ? { used: used.get(x.id) } : {}), ...(owned.has(x.id) ? { views: views.get(x.id) ?? 0, remixes: remixes.get(x.id) ?? 0 } : {}), ...(x.takes ? { takes: x.takes.map(counted) } : {}) })) });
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
    const name = piecesIn(row.data)[Number(play[2]) - 1];
    const it = s.items.find((x) => x.name === name);
    return it ? new Response(withBridge(piecePage(s, it, (to) => goOf(url.origin, `t-${row.id}.${play[2]}`, to))), { headers }) : new Response('Not found', { status: 404 });
  }

  if (path === '/api/publish' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const b = (await request.json().catch(() => ({}))) as { id?: unknown; lead?: unknown; pages?: unknown };
    const [body, status] = await publishTiffin(env, p.id, String(b.id ?? ''), b.lead, b.pages);
    return json(body, status);
  }

  if (path === '/api/make' && request.method === 'POST') {
    if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, env.DB);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const at = storeUrl(((await request.json().catch(() => ({}))) as { url?: unknown }).url);
    if (!at) return json({ error: 'BAD_URL' }, 400);
    if (!(await spendMake(env, p.id))) return json({ error: 'MAKE_LIMIT' }, 429);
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
