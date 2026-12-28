import { SHARED, copyIdOf } from './copy.js';
import { erasePage, placeOf, type PageEnv } from './bundle.js';
import { UNDECIDED_CHILD } from './report.js';
import { TRASH_DAYS, TRASH_PURGE_PAGES } from './limits.js';

/*
 * A page's Trash (owner 2026-12-21). Deleting a page, by its owner in the app or an agent of theirs,
 * puts it in the Trash: it plays, lists and shares nowhere (every reader that leaves out a page taken down leaves out one
 * with deleted_at too), and nothing of it is touched. Bringing it back restores it whole, under the same link (its
 * link_gen is never moved), with its Lounge copy. The clock erases it 30 days on; its owner alone erases it sooner, from
 * the app (a cookie session: no agent reaches that route). An account's wipe erases at once (forgetPages). A page a person
 * has yet to decide about for a child's safety is erased by none of the three until they have (report.ts UNDECIDED_CHILD).
 */
type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
const DAY = 86_400_000;
export type Trashed = { id: string; title: string; color: string; cover: string | null; deletedAt: number; by: string; until: number; /** A person is still to decide about it: it cannot be erased yet. */ held?: true };

/** Its row as the Trash sees it: in the Trash or not, never a Lounge copy, never one taken down. */
const rowIn = (db: D1Database, id: string) => db.prepare('SELECT id, made_by, origin, take_of, deleted_at FROM pages WHERE id = ? AND disabled_at IS NULL')
  .bind(id).first<{ id: string; made_by: string; origin: string; take_of: string | null; deleted_at: number | null }>();

/** Moves a page of the person's into the Trash, with its Lounge copy. A subject's first page going, its next take stands first. */
export async function trashPage(env: Env, personId: string, id: string, by: string, now = Date.now()): Promise<[{ id: string; until: number } | { error: string }, number]> {
  const row = await rowIn(env.DB, id);
  if (!row || row.deleted_at !== null) return [{ error: 'NOT_FOUND' }, 404];
  if (row.made_by !== personId || row.origin === SHARED) return [{ error: 'NOT_YOURS' }, 403];
  const copy = await copyIdOf(id);
  await env.DB.batch([
    env.DB.prepare('UPDATE pages SET deleted_at = ?, deleted_by = ? WHERE id IN (?, ?) AND made_by = ? AND deleted_at IS NULL').bind(now, by, id, copy, personId),
    env.DB.prepare('UPDATE pages SET take_of = (SELECT id FROM pages q WHERE q.take_of = ?1 AND q.deleted_at IS NULL ORDER BY q.made_at, q.rowid LIMIT 1) WHERE take_of = ?1').bind(id),
    env.DB.prepare('UPDATE pages SET take_of = NULL WHERE take_of = id'),
  ]);
  return [{ id, until: now + TRASH_DAYS * DAY }, 200];
}

/** Brings a page of the person's back from the Trash, with its Lounge copy, under the same link. */
export async function untrashPage(env: Env, personId: string, id: string): Promise<[{ id: string } | { error: string }, number]> {
  const row = await rowIn(env.DB, id);
  if (!row || row.deleted_at === null) return [{ error: 'NOT_IN_TRASH' }, 404];
  if (row.made_by !== personId || row.origin === SHARED) return [{ error: 'NOT_YOURS' }, 403];
  const copy = await copyIdOf(id);
  await env.DB.batch([
    env.DB.prepare('UPDATE pages SET deleted_at = NULL, deleted_by = NULL WHERE id IN (?, ?) AND made_by = ?').bind(id, copy, personId),
    // A take whose first page is no longer up stands on its own.
    env.DB.prepare('UPDATE pages SET take_of = NULL WHERE id = ? AND take_of IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pages q WHERE q.id = pages.take_of AND q.deleted_at IS NULL)').bind(id),
  ]);
  return [{ id }, 200];
}

/** Erases a page of the person's that is in the Trash, now: its owner's Delete forever. */
export async function eraseTrashed(env: Env, personId: string, id: string): Promise<[{ ok: true } | { error: string }, number]> {
  const row = await rowIn(env.DB, id);
  if (!row || row.deleted_at === null) return [{ error: 'NOT_IN_TRASH' }, 404];
  if (row.made_by !== personId || row.origin === SHARED) return [{ error: 'NOT_YOURS' }, 403];
  if (await env.DB.prepare(`SELECT 1 FROM pages WHERE id = ? AND id IN (${UNDECIDED_CHILD})`).bind(id).first()) return [{ error: 'UNDER_REVIEW' }, 409];
  await erasePage(env, personId, id);
  return [{ ok: true }, 200];
}

/** The person's Trash, newest first, each with the day it will be erased. */
export async function trashOf(env: Env, personId: string): Promise<Trashed[]> {
  const rows = (await env.DB.prepare(`SELECT id, title, color, cover, deleted_at, deleted_by, id IN (${UNDECIDED_CHILD}) AS held FROM pages WHERE made_by = ? AND place = ? AND deleted_at IS NOT NULL AND disabled_at IS NULL AND origin != ? ORDER BY deleted_at DESC LIMIT 200`)
    .bind(personId, placeOf(env), SHARED).all<{ id: string; title: string; color: string; cover: string | null; deleted_at: number; deleted_by: string | null; held: number }>()).results;
  return rows.map((r) => ({ id: r.id, title: r.title, color: r.color, cover: r.cover, deletedAt: r.deleted_at, by: r.deleted_by ?? 'person', until: r.deleted_at + TRASH_DAYS * DAY, ...(r.held ? { held: true as const } : {}) }));
}

/** The clock: erases what has been in the Trash for 30 days, a bounded number a tick. */
export async function purgeTrash(env: Env, now = Date.now()): Promise<number> {
  const rows = (await env.DB.prepare(`SELECT id, made_by FROM pages WHERE deleted_at IS NOT NULL AND deleted_at <= ? AND origin != ? AND id NOT IN (${UNDECIDED_CHILD}) ORDER BY deleted_at LIMIT ?`)
    .bind(now - TRASH_DAYS * DAY, SHARED, TRASH_PURGE_PAGES).all<{ id: string; made_by: string }>()).results;
  for (const r of rows) await erasePage(env, r.made_by, r.id);
  return rows.length;
}
