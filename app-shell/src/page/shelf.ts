import type { PageInfo, StoreEnv } from '../store/routes.js';
import { storeOf, type Row } from '../store/routes.js';
import type { Store } from '../store/read.js';
import type { TiffinKit } from './kit.js';

/*
 * Where a made page lives: always in one tiffin (owner 12-09: the Mine camp, one store of everything a person made,
 * is gone). The talk names the tiffin; it is one of the person's own, a talk tiffin or a store tiffin they hold, or a
 * new talk tiffin, which comes into being only with its first page.
 */
export interface ShelfEnv extends StoreEnv { R2?: R2Bucket }

/** The tiffin a page goes in, as the maker needs it: its name, its brand kit, the pages it already has. */
export type Place =
  | { kind: 'new'; name: string }
  | { kind: 'talk'; id: string; name: string; kit: TiffinKit | null; pages: string[] }
  | { kind: 'store'; id: string; name: string; store: Store; pages: string[] };

/** A page as it is kept. `html` is the page as the server marked it. */
export interface Kept { html: string; title: string; color: string; brief: string; rail: string; kit: TiffinKit | null }

const hex = (n: number): string => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
const keyOf = (id: string): string => `pages/${id}.html`;

/** The names of the tiffins a person can make a page into: their talk tiffins, then the store tiffins they hold. */
export async function shelfOf(db: D1Database, personId: string): Promise<string[]> {
  const talk = (await db.prepare('SELECT name FROM talk_tiffins WHERE person_id = ? ORDER BY made_at DESC LIMIT 20').bind(personId).all<{ name: string }>()).results;
  const held = (await db.prepare('SELECT name FROM tiffins WHERE made_by = ? ORDER BY made_at DESC LIMIT 20').bind(personId).all<{ name: string }>()).results;
  return [...talk, ...held].map((r) => r.name);
}

const titlesIn = async (db: D1Database, column: 'talk_id' | 'store_id', id: string): Promise<string[]> =>
  (await db.prepare(`SELECT title FROM pages WHERE ${column} = ? ORDER BY rowid`).bind(id).all<{ title: string }>()).results.map((r) => r.title);

/** Where a page named for `into` goes: the person's tiffin of that name (any case), or a new one by that name. */
export async function placeFor(env: ShelfEnv, personId: string, into: string): Promise<Place> {
  const db = env.DB!;
  if (into) {
    const talk = (await db.prepare('SELECT id, name, kit FROM talk_tiffins WHERE person_id = ?').bind(personId).all<{ id: string; name: string; kit: string | null }>()).results.find((t) => same(t.name, into));
    if (talk) return { kind: 'talk', id: talk.id, name: talk.name, kit: talk.kit ? JSON.parse(talk.kit) as TiffinKit : null, pages: await titlesIn(db, 'talk_id', talk.id) };
    const row = (await db.prepare('SELECT id, name, data, made_by FROM tiffins WHERE made_by = ?').bind(personId).all<Row>()).results.find((t) => same(t.name, into));
    const store = row ? await storeOf(env, row) : null;
    if (row && store) {
      const pieces = (JSON.parse(row.data) as { pieces?: string[] }).pieces ?? [];
      return { kind: 'store', id: row.id, name: row.name, store, pages: [store.mark, ...pieces, ...(await titlesIn(db, 'store_id', row.id))] };
    }
  }
  return { kind: 'new', name: into };
}

/**
 * Keeps a made page in its place. A new tiffin is made now, with the page, named as the talk named it (or by the page
 * when it was not); it takes the page's kit. A talk tiffin with no kit yet takes the first one a page brings.
 */
export async function keep(env: ShelfEnv, personId: string, place: Place, p: Kept): Promise<{ page: { id: string; title: string; color: string }; tiffin: { id: string; name: string; fresh: boolean } }> {
  const db = env.DB!, id = 'p-' + hex(16), now = Date.now(), kit = p.kit ? JSON.stringify(p.kit) : null;
  const tiffin = place.kind === 'new' ? { id: 'm-' + hex(16), name: place.name || p.title, fresh: true } : { id: place.id, name: place.name, fresh: false };
  if (env.R2) await env.R2.put(keyOf(id), p.html, { httpMetadata: { contentType: 'text/html; charset=utf-8' } });
  const talkId = place.kind === 'store' ? null : tiffin.id, storeId = place.kind === 'store' ? tiffin.id : null;
  await db.batch([
    ...(place.kind === 'new' ? [db.prepare('INSERT INTO talk_tiffins (id, person_id, name, kit, made_at) VALUES (?, ?, ?, ?, ?)').bind(tiffin.id, personId, tiffin.name, kit, now)] : []),
    ...(place.kind === 'talk' && !place.kit && kit ? [db.prepare('UPDATE talk_tiffins SET kit = ? WHERE id = ? AND kit IS NULL').bind(kit, tiffin.id)] : []),
    db.prepare('INSERT INTO pages (id, talk_id, store_id, person_id, title, color, brief, at, html, rail, made_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, talkId, storeId, personId, p.title, p.color, p.brief, env.R2 ? keyOf(id) : null, env.R2 ? null : p.html, p.rail, now),
  ]);
  return { page: { id, title: p.title, color: p.color }, tiffin };
}

/** Mine's talk tiffins: each one's pages in the order made, the tiffin last made into first. */
export async function talkPages(db: D1Database, personId: string): Promise<PageInfo[]> {
  const rows = (await db.prepare(`SELECT p.id, p.title, p.color, t.name FROM pages p JOIN talk_tiffins t ON t.id = p.talk_id WHERE t.person_id = ?
    ORDER BY (SELECT MAX(rowid) FROM pages WHERE talk_id = t.id) DESC, p.rowid LIMIT 60`).bind(personId).all<{ id: string; title: string; color: string; name: string }>()).results;
  return rows.map((r) => ({ id: r.id, title: r.title, color: r.color, tiffin: r.name, likes: 0 }));
}

/** The pages made into a person's store tiffins, by tiffin, in the order made: they follow the tiffin's own. */
export async function storePages(db: D1Database, personId: string): Promise<Map<string, PageInfo[]>> {
  const rows = (await db.prepare('SELECT p.id, p.title, p.color, p.store_id, t.name FROM pages p JOIN tiffins t ON t.id = p.store_id WHERE p.person_id = ? ORDER BY p.rowid LIMIT 60')
    .bind(personId).all<{ id: string; title: string; color: string; store_id: string; name: string }>()).results;
  const by = new Map<string, PageInfo[]>();
  for (const r of rows) by.set(r.store_id, [...(by.get(r.store_id) ?? []), { id: r.id, title: r.title, color: r.color, tiffin: r.name, likes: 0 }]);
  return by;
}

/** A made page as it was kept, to play. */
export async function pageHtml(env: ShelfEnv, id: string): Promise<string | null> {
  const row = await env.DB!.prepare('SELECT at, html FROM pages WHERE id = ?').bind(id).first<{ at: string | null; html: string | null }>();
  if (!row) return null;
  return row.at ? (await (await env.R2?.get(row.at))?.text()) ?? null : row.html;
}
