import { rowOf, type PageEnv, type Row } from '../page/bundle.js';
import { originalOf } from '../page/copy.js';
import { nextOf, shownOf } from '../page/next.js';
import { pointed } from '../page/node.js';
import { latest } from '../page/versions.js';
import { quoted } from '../safety/outside.js';

/*
 * A notice (CONTEXT.md): what an AI of a person's saw in a page of theirs, left on the page as a mark with the words of what it would
 * do. It is a mark and nothing more: the page, its data, its versions and what waits of it are as they were, and nothing is made of it
 * until the person says those words, or their own, to that AI (asks.ts). They alone see it, and only while the page is the one it was
 * seen on: changed since, what it says may be so no longer.
 */
type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
/** As its person reads it. `at`: the point on the page, and the screen it was seen on, in px. */
export interface Noticed { app: string; words: string; at?: { x: number; y: number; w: number; h: number } }
/** What it would do, in this many letters: it is one press from being said. */
export const NOTICE_MAX = 80;
/** The least and the most a screen is taken for, in px. */
const SCREEN = [240, 4096] as const;

/** The page as its maker sees it now: a change that waits, by its name, or when the page itself last moved, its data's moves among them. */
const stands = async (env: Env, p: Row): Promise<string> => (await shownOf(env.R2, p.id, await nextOf(env.DB, p.id), p.lounge_at !== null)) ?? String(p.updated_at);

/** Left by an app on a page of its person's, in the place of its last there. `id` may name the version it saw (pg_...@3). */
export async function leaveNotice(env: Env, person: string, app: string, said: { id?: unknown; words?: unknown; x?: unknown; y?: unknown; width?: unknown; height?: unknown }, now = Date.now()): Promise<{ title: string; page: string } | { error: 'NOT_FOUND' | 'NOT_YOURS' | 'BAD_WORDS' | 'BAD_POINT' | 'MOVED' | 'PUT_AWAY' }> {
  const to = pointed(said.id), row = await rowOf(env.DB, await originalOf(env.DB, to?.page ?? String(said.id ?? '').trim()), env.PLACE ?? '');
  if (!row || row.origin === 'journal') return { error: 'NOT_FOUND' };
  if (row.made_by !== person) return { error: 'NOT_YOURS' };
  const words = quoted(said.words, NOTICE_MAX + 1), point = [said.x, said.y, said.width, said.height];
  if (!words || words.length > NOTICE_MAX) return { error: 'BAD_WORDS' };
  const [x, y, w, h] = point.map((n) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : null)) as [number, number, number, number], whole = point.every((n) => n === undefined);
  if (!whole && ([x, y, w, h].includes(null as never) || [w, h].some((n) => n < SCREEN[0] || n > SCREEN[1]) || x < 0 || y < 0 || x > w || y > h)) return { error: 'BAD_POINT' };
  const seen = await stands(env, row);
  if (to && (seen !== String(row.updated_at) || (await latest(env.DB, row.id))?.version !== to.version)) return { error: 'MOVED' };
  // Put away, it does not come back in other words: that AI has no other mark there until the page is another.
  const put = await env.DB.prepare(`INSERT INTO noticed (page_id, app, words, x, y, w, h, seen, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
    ON CONFLICT (page_id, app) DO UPDATE SET words = ?3, x = ?4, y = ?5, w = ?6, h = ?7, seen = ?8, at = ?9, put_at = NULL WHERE noticed.put_at IS NULL OR noticed.seen != ?8 RETURNING app`)
    .bind(row.id, app, words, ...(whole ? [null, null, null, null] : [x, y, w, h]), seen, now).first();
  return put ? { title: row.title, page: row.id } : { error: 'PUT_AWAY' };
}

/** What stands on a page for its maker, the first left first. */
export async function noticedOn(env: Env, p: Row): Promise<Noticed[]> {
  const all = (await env.DB.prepare('SELECT app, words, x, y, w, h, seen FROM noticed WHERE page_id = ? AND put_at IS NULL ORDER BY at, app').bind(p.id).all<{ app: string; words: string; x: number | null; y: number; w: number; h: number; seen: string }>()).results;
  if (!all.length) return [];
  const now = await stands(env, p);
  return all.filter((n) => n.seen === now).map(({ app, words, x, y, w, h }) => ({ app, words, ...(x === null ? {} : { at: { x, y, w, h } }) }));
}

/** The person puts one away. */
export const putNotice = async (db: D1Database, person: string, page: string, app: unknown, now = Date.now()): Promise<boolean> => typeof app === 'string'
  && Boolean(await db.prepare('UPDATE noticed SET put_at = ?4 WHERE page_id = ?1 AND app = ?2 AND put_at IS NULL AND EXISTS (SELECT 1 FROM pages WHERE id = ?1 AND made_by = ?3) RETURNING app').bind(page, app, person, now).first());

/** The change they were seen on is the page now, as it was: they stay. */
export const noticesStay = (db: D1Database, page: string, change: string): Promise<unknown> =>
  db.prepare('UPDATE noticed SET seen = (SELECT CAST(updated_at AS TEXT) FROM pages WHERE id = ?1) WHERE page_id = ?1 AND seen = ?2').bind(page, change).run();
