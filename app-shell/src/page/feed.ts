import { personOf } from '../account/auth.js';
import { fillFeats, fillKinds } from './feat.js';
import { chaptersOf, mineTiffins, saveTiffin } from './chapters.js';
import { waitingFirst } from './waiting.js';
import type { By } from '../store/curator.js';
import { followedOf, followOf, builtWith, makerOf } from './maker.js';
import { goodNewsOf, sawNews } from './goodnews.js';
import { madeFromYours } from './made-from.js';
import { LOUNGE_SEARCHED, loungePages, loungeSince, pagesOf as ownPages, placeOf } from './bundle.js';
import { nest, takesOf } from './takes.js';
import { linkKey, type LinkEnv } from './link.js';
import { copyIdOf, groupsOf, madeFrom } from './copy.js';
import { keptPagesOf } from './saved.js';
import { near } from './near.js';
import { branchesOf, pilesOf, type Branch, type Pile } from './line.js';
import { paidFor } from './terms.js';
import { repoOf } from './repo.js';
import { slidesFor } from './slides.js';
import { countsFor } from './counts.js';
import { saidFor, type Said } from './said.js';
import { heardOf } from './heard.js';
import { stewardsAsked, stewardsOf } from './steward.js';
import { drawerOf, sourcesFor } from './drawer.js';
import { isKind, kindsOf, type Kind } from './kinds.js';
import { inTongue } from '../tongue/keep.js';
import { tongueOf } from '../tongue/which.js';

/*
 * What the app lists: the Lounge, Mine, what a person marked, a maker's page and a tiffin's chapters. It knows uploaded pages
 * alone; tiffins made from stores (src/store/routes.ts) are handed in as `shops` where a place has them.
 */
export interface FeedEnv extends LinkEnv { DB?: D1Database; R2?: R2Bucket; PLACE?: string; LOUNGE_SINCE?: string }
export interface PageInfo { /** The Lounge: what is said under it, one of it (said.ts). */ said?: Said; /** The Lounge: the kinds it is of (kinds.ts). */ kinds?: Kind[]; id: string; title: string; /** Its own name, where `title` is in the tongue of who asks (src/tongue/keep.ts inTongue). */ written?: string; /** Some of its words are in that tongue as it plays. */ tongue?: true; tiffin: string; color: string; likes: number; /** What the feed adds: how many comments the page holds (src/marks/comments.ts). */ comments?: number; /** Who paid for it, as its maker says (terms.ts). */ paid?: string; /** The card's picture. */ cover?: string; /** The curator's mark (curator.ts). */ by?: By }
/** Pages listed together, by when they were posted. */
export interface Posted { at: number; pages: PageInfo[] }
/** What a place with stores adds to the lists. */
export interface Shops {
  /** The pages a person sees when there is nothing else. */ house: PageInfo[];
  /** The store tiffins the person made. */ mine(env: FeedEnv, person: string): Promise<Posted[]>;
  /** Everyone's, newest first. */ lounge(env: FeedEnv, most: number): Promise<Posted[]>;
  /** The copies of store tiffins the person made theirs. */ kept(env: FeedEnv, person: string): Promise<PageInfo[]>;
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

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

/** Answers the lists; null for anything else. */
export async function feed(request: Request, env: FeedEnv, shops?: Shops): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname, house = shops?.house ?? [];
  // A maker's public page, asked by one of their Lounge works (src/page/maker.ts).
  if (path === '/api/maker' && request.method === 'GET') {
    const id = url.searchParams.get('page') ?? '';
    if (!env.DB || !/^(pg_[a-z0-9]{1,40}|t-[a-z0-9-]{1,48}(\.\d{1,2})?)$/.test(id)) return json({ error: 'NOT_FOUND' }, 404);
    const m = await makerOf(near(request, env.DB), id, placeOf(env), loungeSince(env), (await personOf(request, env.DB))?.id ?? null);
    return m ? json(m) : json({ error: 'NOT_FOUND' }, 404);
  }
  // What stands on one open source project in the Lounge (src/page/maker.ts builtWith), and who runs it (steward.ts). Where nobody said so, nothing is said of it.
  if (path === '/api/built' && request.method === 'GET') {
    const of = repoOf(url.searchParams.get('url'));
    if (!env.DB || !of) return json({ error: 'NOT_FOUND' }, 404);
    const db = near(request, env.DB), asker = (await personOf(request, env.DB))?.id ?? null, [built, by] = await Promise.all([builtWith(db, of, placeOf(env), loungeSince(env), asker), stewardsOf(db, of, placeOf(env), loungeSince(env), undefined, asker)]);
    return json(by.length ? { ...built, stewards: by } : stewardsAsked(env) ? { ...built, asks: true } : built);
  }
  if (path === '/api/library/heard') return heardOf(request, env, loungeSince(env));
  // What the drawer opens into: the kinds that hold a work, and whose pages stand under them (src/page/drawer.ts).
  if (path === '/api/drawer' && request.method === 'GET') {
    if (!env.DB) return json({ kinds: [], libs: [], people: [] });
    return json(await drawerOf(near(request, env.DB), placeOf(env), loungeSince(env), (await personOf(request, env.DB))?.id ?? null));
  }
  // What others made from the person's works (src/page/made-from.ts).
  if (path === '/api/made-from' && request.method === 'GET' && env.DB) {
    const p = await personOf(request, env.DB);
    return json({ works: p ? await madeFromYours(env.DB, p.id, placeOf(env)) : [] });
  }
  // The one piece of good news the curtain opens on (src/page/goodnews.ts), and that it has been shown.
  if (path === '/api/news' && env.DB) {
    const p = await personOf(request, env.DB);
    if (request.method === 'GET') return json({ news: p ? await goodNewsOf(env.DB, p.id, placeOf(env)) : null });
    if (request.method === 'POST') {
      if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
      if (!p) return json({ error: 'SIGN_IN' }, 401);
      const at = (await request.json().catch(() => null) as { at?: unknown } | null)?.at;
      if (typeof at !== 'number' || !Number.isFinite(at)) return json({ error: 'BAD_WORDS' }, 400);
      await sawNews(env.DB, p.id, at);
      return json({ ok: true });
    }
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
    if (p) await fillKinds({ ...env, DB: env.DB }, p.id, placeOf(env)).catch(() => undefined);
    const all = p ? await mineTiffins(env.DB, p.id, placeOf(env)) : [];
    return json({ tiffins: env.R2 ? await waitingFirst({ ...env, DB: env.DB, R2: env.R2 }, all, placeOf(env)) : all });
  }
  if (path === '/api/feed' && request.method === 'GET') {
    if (!env.DB) return json({ pages: house });
    const tab = url.searchParams.get('tab'), mine = tab === 'mine';
    // Liked and Favorites (the profile's rows) are the pages the person marked so, newest mark first.
    const marked = tab === 'like' || tab === 'favorite' ? tab : null;
    const asking = personOf(request, env.DB), p = mine || marked ? await asking : null;
    // The Lounge is everyone's, so it is read near the asker while the original says who they are.
    asking.catch(() => undefined);
    const db = mine || marked ? env.DB : near(request, env.DB), from = { ...env, DB: db };
    // Mine leads with the pages the curator made for this person, then the Lounge pages and tiffins they made theirs, then the stores
    // they made into tiffins.
    // One kind of the Lounge (src/page/kinds.ts): it is looked for past the works the whole of it shows.
    const asked = url.searchParams.get('kind'), kind = !mine && !marked && isKind(asked) ? asked : null;
    // The Lounge leads with what was posted last, a page sent from Mine and a store's tiffin alike, then the house's.
    const since = loungeSince(env);
    // What does not wait for another's answer is asked for together, here and below: the database is a way off, and each wait is that way again.
    const [shelf, own0, kept0, bought, lounge] = await Promise.all([
      !shops || kind ? [] : mine ? (p ? shops.mine(from, p.id) : []) : shops.lounge(from, marked ? 200 : 12),
      p ? ownPages(db, p.id, placeOf(env)).then((x) => keyed(from, x)) : [], p ? keptPagesOf(from, p.id) : [], p && shops ? shops.kept(from, p.id) : [],
      mine ? [] : loungePages(db, placeOf(env), since, kind ? LOUNGE_SEARCHED : undefined),
    ]);
    const made = [...own0, ...kept0, ...bought, ...shelf.flatMap((g) => g.pages)];
    let sent = lounge;
    const told = mine || marked ? [] : sent.map((x) => x.id), ahead = mine || marked || kind ? null : takesOf(db, [...new Set([...told, ...shelf.flatMap((g) => g.pages.map((x) => x.id)), ...house.map((x) => x.id)])]);
    ahead?.catch(() => undefined);
    const [slides, from0] = await Promise.all([slidesFor(db, told), sourcesFor(db, told)]);
    const kinds = new Map(sent.map((x) => [x.id, kindsOf({ tags: x.feat?.tags, slides: slides.has(x.id), sources: from0.has(x.id) })]));
    if (kind) sent = sent.filter((x) => kinds.get(x.id)!.includes(kind)).slice(0, 60);
    // A Lounge page from before features were kept is read once now (src/page/feat.ts), a few a time.
    if (!mine) await fillFeats(from, sent).catch(() => undefined);
    // Mine is only what the person keeps (owner 2026-12-19, the strip): nothing of theirs, it is empty, and the home says so by its shape.
    let pages: (PageInfo & { takes?: PageInfo[] })[] = mine ? made
      : marked ? [...sent.map(({ at: _, ...page }) => page), ...made, ...house]
      : [...byPosted<PageInfo>(sent.map(({ at, ...page }) => ({ at, pages: [page] })), shelf.filter((g) => g.at >= since)), ...(since || kind ? [] : house)];
    // A subject is listed once, its other takes under it (src/page/takes.ts).
    // A take of the person's own carries its key too, so a take they share plays for whoever it is sent to.
    const takes = mine ? await keyed(from, await takesOf(db, pages.map((x) => x.id))) : await (ahead ?? takesOf(db, pages.map((x) => x.id)));
    if (marked) {
      // Liked and Favorites list the take that was marked, as it is, with no takes beside it.
      const all = [...pages, ...takes.map(({ take_of: _, ...t }) => t)];
      const ids = p ? (await db.prepare('SELECT page_id FROM marks WHERE person_id = ? AND kind = ? ORDER BY at DESC').bind(p.id, marked).all<{ page_id: string }>()).results.map((r) => r.page_id) : [];
      // A mark sits on the original; the list may show its copy.
      const groups = await groupsOf(db, all.map((x) => x.id));
      pages = [...new Set(ids.flatMap((id) => all.filter((x) => groups.get(x.id)!.includes(id))))];
    } else pages = nest(pages, takes);
    const ids = pages.map((x) => x.id), listed = pages.flatMap((x) => [x.id, ...(x.takes ?? []).map((t) => t.id)]), whole = !mine && !marked;
    const grouped = groupsOf(db, listed), [named, paid, slid, counts, says, followed, piles, branches] = await Promise.all([
      // Everyone's are named in the tongue of who asks; Mine as its person made it.
      mine ? pages : inTongue(db, pages, tongueOf(url.searchParams.get('hl') ?? '')),
      grouped.then((g) => paidFor(db, g)), slidesFor(db, listed),
      // Each page's likes from everyone but the asker, whose own like the app adds (src/marks/marks.ts).
      Promise.all([grouped, asking]).then(([g, a]) => countsFor(db, g, a?.id)), mine ? new Map<string, Said>() : grouped.then((g) => saidFor(db, g)),
      // The Lounge brings a followed maker's works first (web/src/magazine.ts followedFirst): marked for the follower alone.
      whole ? asking.then((a) => (a ? followedOf(db, a.id, ids) : new Set<string>())) : new Set<string>(),
      // A work whose line has others in the Lounge stands on them there (docs/SPIN-OFF-LINE.md).
      whole ? pilesOf(db, placeOf(env), ids) : new Map<string, Pile>(),
      // And what grew of each, with what it was made from: the branch the Lounge draws under it.
      whole ? asking.then((a) => branchesOf(db, placeOf(env), ids, a?.id)) : new Map<string, Branch>(),
    ]);
    pages = named;
    const counted = <T extends PageInfo>(x: T): T => ({ ...x, ...(paid.has(x.id) ? { paid: paid.get(x.id)! } : {}), ...(slid.has(x.id) ? { slides: slid.get(x.id)! } : {}), ...counts(x.id), ...(says.has(x.id) ? { said: says.get(x.id)! } : {}) });
    // Mine says when someone else last played each of the person's own pages (src/page/views.ts never counts the owner's), so its card lights.
    const own = mine ? pages.filter((x) => x.id.startsWith('pg_') && !(x as { kept?: true }).kept).map((x) => x.id) : [];
    const used = new Map((await Promise.all(Array.from({ length: Math.ceil(own.length / 90) }, (_, i) => own.slice(i * 90, i * 90 + 90)).map(async (part) => (await db.prepare(`SELECT page_id, MAX(at) AS at FROM page_views WHERE page_id IN (${part.map(() => '?').join(',')}) GROUP BY page_id`)
      .bind(...part).all<{ page_id: string; at: number }>()).results))).flat().map((r) => [r.page_id, r.at]));
    // Mine shows each of the person's own pages' views and remixes (owner 2026-12-20): the page's and its Lounge copy's (copy.ts) counted together.
    // A remix is a work someone else made from it and put in the Lounge (copy.ts madeFrom); views are src/page/views.ts's, which never counts the owner.
    const copies = new Map(await Promise.all(own.map(async (id) => [await copyIdOf(id), id] as const)));
    const both = [...own, ...copies.keys()], parts = Array.from({ length: Math.ceil(both.length / 90) }, (_, i) => both.slice(i * 90, i * 90 + 90));
    const tally = async (): Promise<Map<string, number>> => (await Promise.all(parts.map(async (part) => (await db.prepare(`SELECT page_id, COUNT(*) AS n FROM page_views WHERE page_id IN (${part.map(() => '?').join(',')}) GROUP BY page_id`)
      .bind(...part).all<{ page_id: string; n: number }>()).results))).flat().reduce((m, r) => { const id = copies.get(r.page_id) ?? r.page_id; return m.set(id, (m.get(id) ?? 0) + r.n); }, new Map<string, number>());
    const [views, remixes] = own.length ? await Promise.all([tally(), madeFrom(db, own)]) : [new Map<string, number>(), new Map<string, number>()];
    const owned = new Set(own);
    return json({ pages: pages.map((x) => ({ ...counted(x), ...(branches.has(x.id) ? { branch: branches.get(x.id) } : {}), ...(!marked && kinds.get(x.id)?.length ? { kinds: kinds.get(x.id) } : {}), ...(piles.has(x.id) ? { pile: piles.get(x.id) } : {}), ...(followed.has(x.id) ? { followed: true } : {}), ...(used.has(x.id) ? { used: used.get(x.id) } : {}), ...(owned.has(x.id) ? { views: views.get(x.id) ?? 0, remixes: remixes.get(x.id) ?? 0 } : {}), ...(x.takes ? { takes: x.takes.map(counted) } : {}) })) });
  }
  return null;
}
