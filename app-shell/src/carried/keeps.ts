/*
 * How a visit (visit.ts) ends: kept by the person who signs in, or erased.
 */
import { forgetPerson } from '../account/forget.js';
import { held } from '../account/held.js';
import type { Kind } from '../make/personal.js';
import { byItselfOn, joins, type ByItselfEnv } from '../page/byitself.js';
import { coverNow } from '../page/covers.js';
import { UNDECIDED_CHILD } from '../page/report.js';
import { keptBy, VISIT_S, visitCookie, visitKey } from './visit.js';

/** Every column that names a person (tests/visit.test.ts holds it to the schema). */
export const NAMES: readonly (readonly [string, string])[] = [
  ['asks', 'shown_to'], ['follows', 'maker_id'], ['handoffs', 'fork_by'], ['handoffs', 'publisher_id'], ['page_views', 'viewer'], ['pages', 'made_by'], ['tiffins', 'made_by'],
  ...['app_pairs', 'app_paused', 'app_steps', 'app_tokens', 'ask_waits', 'asks', 'comment_reports', 'comment_votes', 'comments', 'datasets', 'event_subs',
    'follows', 'forks', 'google_grants', 'handoffs', 'hermes_lines', 'hermes_seats', 'hooks', 'ingest_tokens', 'kept_pages', 'library_stewards', 'marks', 'memberships', 'mine_groups', 'news_seen',
    'page_maintainer_triggers', 'page_seen', 'page_state', 'page_subscriptions', 'pair_misses', 'plans', 'published', 'rooms', 'runs', 'saved_tiffins', 'sessions',
    'signals', 'squirrel_events', 'squirrel_issues', 'squirrel_items', 'talk_lines', 'tracks', 'upload_appeals', 'upload_misses'].map((t) => [t, 'person_id'] as const),
];

/**
 * What the browser's visit holds, or the one of the key they came with (`k`), becomes the person's, all of it in one step or none: its works, with a link each from now on, what was
 * said, and a line still out, whose AI sends into the account. Pressed twice it is the same answer; of two people at one browser, the
 * first has it. Each work is then read as a new one of theirs is, and goes to the Lounge by itself where a new one would (byitself.ts).
 */
export async function keeps(request: Request, env: ByItselfEnv & { DB: D1Database; WAIT?: (p: Promise<unknown>) => void }, to: string, k?: string): Promise<{ kept: string[]; cookie?: string }> {
  // One in its last minute is over: the clock's sweep (visitsDue) never meets a visit being kept.
  const db = env.DB, key = k === undefined ? await visitKey(request) : await keptBy(k), from = key && await held<string>(db, key, Date.now() + 60_000);
  if (!key || !from) return { kept: [] };
  const ids = (await db.prepare('SELECT id FROM pages WHERE made_by = ? ORDER BY made_at').bind(from).all<{ id: string }>()).results.map((r) => r.id);
  // What its agent said is in a work that is somebody's own, over all it sent.
  const lines = (await db.prepare("SELECT value FROM held WHERE key LIKE 'carry:%' AND json_extract(value, '$.person') = ?").bind(from).all<{ value: string }>()).results.map((r) => JSON.parse(r.value) as { made?: { page: string }; personal?: Kind[] });
  await db.batch([
    db.prepare('UPDATE pages SET link_gen = ABS(link_gen) WHERE made_by = ? AND link_gen < 0').bind(from),
    // A tiffin of the same name they have already takes the visit's pages in; the rest are theirs whole.
    db.prepare('UPDATE pages SET track_id = (SELECT b.id FROM tracks a JOIN tracks b ON b.key = a.key AND b.person_id = ?2 WHERE a.id = pages.track_id) WHERE track_id IN (SELECT a.id FROM tracks a JOIN tracks b ON b.key = a.key AND b.person_id = ?2 WHERE a.person_id = ?1)').bind(from, to),
    db.prepare('DELETE FROM tracks WHERE person_id = ?1 AND key IN (SELECT key FROM tracks WHERE person_id = ?2)').bind(from, to),
    // What they have already stays as it is; the visit's own of it goes with the visit.
    ...NAMES.map(([table, column]) => db.prepare(`UPDATE OR IGNORE ${table} SET ${column} = ?2 WHERE ${column} = ?1`).bind(from, to)),
    db.prepare("UPDATE held SET value = json_set(value, '$.person', ?2) WHERE key LIKE 'carry:%' AND json_extract(value, '$.person') = ?1").bind(from, to),
    db.prepare("DELETE FROM held WHERE key LIKE 'visit:%' AND value = json_quote(?)").bind(from),
    db.prepare("DELETE FROM spend WHERE key LIKE '%:' || ?1 OR key LIKE '%:' || ?1 || ':%'").bind(from),
    db.prepare('DELETE FROM people WHERE id = ?').bind(from),
  ]);
  const kept: string[] = [];
  for (const id of ids) if (await db.prepare('SELECT 1 FROM pages WHERE id = ? AND made_by = ?').bind(id, to).first()) { kept.push(id); if (byItselfOn(env)) await joins(env, id, to, lines.flatMap((l) => (l.made?.page === id ? l.personal ?? [] : []))); }
  // Its picture is taken now that it is somebody's.
  for (const id of kept) env.WAIT?.(coverNow(env, id).catch(() => false));
  return { kept, ...(k === undefined ? { cookie: visitCookie('', 0) } : {}) };
}

/** The clock's: visits whose seven days are over, erased with all they made, a few a tick; not while a person is still to decide about one for a child's safety. */
export async function visitsDue(env: { DB: D1Database; R2: R2Bucket }, n = 40, now = Date.now()): Promise<number> {
  const over = (await env.DB.prepare(`SELECT id FROM people WHERE id >= 'v_' AND id < 'v\`' AND created_at < ?1 AND NOT EXISTS (SELECT 1 FROM held WHERE key LIKE 'visit:%' AND value = json_quote(people.id) AND expires_at >= ?2) AND NOT EXISTS (SELECT 1 FROM pages WHERE made_by = people.id AND id IN (${UNDECIDED_CHILD})) ORDER BY created_at LIMIT ?3`)
    .bind(now - VISIT_S * 1000, now, n).all<{ id: string }>()).results;
  for (const { id } of over) await forgetPerson(env, id);
  return over.length;
}
