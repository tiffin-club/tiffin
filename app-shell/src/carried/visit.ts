/*
 * A visit: somebody with no account who said to an AI of theirs what they would change (carried.ts). They are a row of `people` with
 * no sign-in, known to one browser by a cookie. What comes of it plays in that browser alone: it has no link, is in no list and is told
 * to nobody. Signed in there and kept by one press it is theirs, as if they had made it signed in. Not kept, nothing of it is left.
 * On only where the place says so (VISITS, wrangler.toml).
 */
import { cookieOf } from '../account/auth.js';
import { forgetPerson } from '../account/forget.js';
import { randomId } from '../account/google.js';
import { held, hold } from '../account/held.js';
import { sha } from '../connector/oauth.js';
import { byItselfOn, joins, type ByItselfEnv } from '../page/byitself.js';

/** `__Host-`: no other host of ours can hand this one a visit. */
const COOKIE = '__Host-tf_visit', VISIT_S = 7 * 86_400;
export const visitsOn = (env: { VISITS?: string }): boolean => env.VISITS === 'on';
export const isVisit = (person: string): boolean => person.startsWith('v_');
const cookie = (token: string, seconds: number): string => `${COOKIE}=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
const keyOf = async (request: Request): Promise<string | null> => { const t = cookieOf(request, COOKIE); return t ? 'visit:' + await sha(t) : null; };

export const visitOf = async (request: Request, db: D1Database, now = Date.now()): Promise<string | null> => { const k = await keyOf(request); return k ? held<string>(db, k, now) : null; };
/** A new visit, or the one this browser has, for seven days from now; and the cookie that says so. */
export async function visits(request: Request, db: D1Database, was: string | null): Promise<{ person: string; cookie: string }> {
  const person = was ?? 'v_' + randomId(12), token = (was && cookieOf(request, COOKIE)) || randomId(32);
  // only_me: nothing of a visit goes to the Lounge. agent_at: they are asked for no agent.
  if (!was) await db.prepare("INSERT INTO people (id, email, name, picture, created_at, only_me, agent_at) VALUES (?1, ?1 || '@visit.invalid', '', '', ?2, 1, ?2)").bind(person, Date.now()).run();
  await hold(db, 'visit:' + await sha(token), person, VISIT_S);
  return { person, cookie: cookie(token, VISIT_S) };
}
/** Whether a page is what this browser's visit made. Any other page is answered with no look at the cookie. */
export const madeHere = async (request: Request, db: D1Database, page: { made_by: string }): Promise<boolean> => isVisit(page.made_by) && await visitOf(request, db) === page.made_by;

/** Every column that names a person (tests/visit.test.ts holds it to the schema). */
export const NAMES: readonly (readonly [string, string])[] = [
  ['asks', 'shown_to'], ['follows', 'maker_id'], ['handoffs', 'fork_by'], ['handoffs', 'publisher_id'], ['page_views', 'viewer'], ['pages', 'made_by'], ['tiffins', 'made_by'],
  ...['app_pairs', 'app_paused', 'app_steps', 'app_tokens', 'ask_waits', 'asks', 'comment_reports', 'comment_votes', 'comments', 'datasets', 'event_subs',
    'follows', 'forks', 'google_grants', 'handoffs', 'hermes_lines', 'hermes_seats', 'hooks', 'ingest_tokens', 'kept_pages', 'marks', 'mine_groups',
    'page_maintainer_triggers', 'page_seen', 'page_state', 'page_subscriptions', 'pair_misses', 'plans', 'published', 'runs', 'saved_tiffins', 'sessions',
    'signals', 'squirrel_events', 'squirrel_issues', 'squirrel_items', 'talk_lines', 'tracks', 'upload_appeals', 'upload_misses'].map((t) => [t, 'person_id'] as const),
];

/**
 * What the browser's visit holds becomes the person's, all of it in one step or none: its works, with a link each from now on, what was
 * said, and a line still out, whose AI sends into the account. Pressed twice it is the same answer; of two people at one browser, the
 * first has it. Each work is then read as a new one of theirs is, and goes to the Lounge by itself where a new one would (byitself.ts).
 */
export async function keeps(request: Request, env: ByItselfEnv & { DB: D1Database }, to: string): Promise<{ kept: string[]; cookie?: string }> {
  // One in its last minute is over: the clock's sweep (visitsDue) never meets a visit being kept.
  const db = env.DB, key = await keyOf(request), from = key && await held<string>(db, key, Date.now() + 60_000);
  if (!key || !from) return { kept: [] };
  const ids = (await db.prepare('SELECT id FROM pages WHERE made_by = ? ORDER BY made_at').bind(from).all<{ id: string }>()).results.map((r) => r.id);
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
  for (const id of ids) if (await db.prepare('SELECT 1 FROM pages WHERE id = ? AND made_by = ?').bind(id, to).first()) { kept.push(id); if (byItselfOn(env)) await joins(env, id, to); }
  return { kept, cookie: cookie('', 0) };
}

/** The clock's: visits whose seven days are over, erased with all they made, a few a tick. */
export async function visitsDue(env: { DB: D1Database; R2: R2Bucket }, n = 20, now = Date.now()): Promise<number> {
  const over = (await env.DB.prepare("SELECT id FROM people WHERE id >= 'v_' AND id < 'v`' AND created_at < ?1 AND NOT EXISTS (SELECT 1 FROM held WHERE key LIKE 'visit:%' AND value = json_quote(people.id) AND expires_at >= ?2) ORDER BY created_at LIMIT ?3")
    .bind(now - VISIT_S * 1000, now, n).all<{ id: string }>()).results;
  for (const { id } of over) await forgetPerson(env, id);
  return over.length;
}
