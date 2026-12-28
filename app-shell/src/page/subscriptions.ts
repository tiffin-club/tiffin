import { personOf } from '../account/auth.js';
import { canSee, linkKey, type LinkEnv } from './link.js';
import { placeOf } from './place.js';

/*
 * The pages a person fixed to look at again (owner 2026-12-22), apart from the Lounge's feed and from Mine: for each, what
 * last changed in one line, when, and whether they have looked since. What has changed is read off the page's changes
 * (changes.ts) against one cursor a page, moved on when the page comes on stage (`/seen`).
 *
 * - One read for the list and one for what was let go of, however many pages there are.
 * - Who may see a page is asked again at every read, never only when it was fixed: a page taken out of the Lounge, or whose
 *   link was stopped, is not listed, and nothing of it is said.
 */
export interface SubEnv extends LinkEnv { DB?: D1Database; PLACE?: string }
type On = SubEnv & { DB: D1Database };
export const KINDS = ['pin', 'subscribe'] as const;
export const MOST = 200;

/** The page's newest change, 0 where it has none. */
const NEWEST = 'COALESCE((SELECT MAX(id) FROM page_changes WHERE page_id = ?1), 0)';

/** Fixes a page for a person who may see it now, or lets go of it. Fixed anew, it begins with nothing unread. */
export async function subscribe(env: On, person: string, id: string, b: { on?: unknown; kind?: unknown; k?: unknown; muted?: unknown }, now = Date.now()): Promise<[object, number]> {
  const none: [object, number] = [{ error: 'NOT_FOUND' }, 404], place = placeOf(env);
  if (b.on === false) {
    const had = await env.DB.prepare('UPDATE page_subscriptions SET removed_at = CASE active WHEN 1 THEN ?1 ELSE removed_at END, active = 0 WHERE person_id = ?2 AND page_id = ?3 AND place = ?4 RETURNING page_id').bind(now, person, id, place).first();
    return had ? [{ ok: true, removed: true }, 200] : none;
  }
  if (b.kind !== undefined && !KINDS.includes(b.kind as (typeof KINDS)[number])) return [{ error: 'BAD_KIND' }, 400];
  const row = await env.DB.prepare(`SELECT id, made_by, link_gen, COALESCE(lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = pages.take_of)) AS lounge_at FROM pages
    WHERE id = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL AND hidden_at IS NULL`).bind(id, place).first<{ id: string; made_by: string; link_gen: number; lounge_at: number | null }>();
  if (!row || !(await canSee(env, row, person, typeof b.k === 'string' ? b.k : null))) return none;
  const byKey = row.made_by !== person && row.lounge_at === null ? row.link_gen : null, kind = (b.kind as string | undefined) ?? null, muted = typeof b.muted === 'boolean' ? Number(b.muted) : null;
  // One still fixed keeps when it was fixed and what was seen of it; one let go of begins again.
  const s = (await env.DB.prepare(`INSERT INTO page_subscriptions (person_id, page_id, place, kind, at, key_gen, seen_change_id, muted) VALUES (?2, ?1, ?3, COALESCE(?4, 'pin'), ?5, ?6, ${NEWEST}, COALESCE(?7, 0))
    ON CONFLICT (person_id, page_id) DO UPDATE SET kind = COALESCE(?4, CASE active WHEN 1 THEN kind ELSE 'pin' END), at = CASE active WHEN 1 THEN at ELSE excluded.at END, key_gen = excluded.key_gen,
      seen_change_id = CASE active WHEN 1 THEN seen_change_id ELSE excluded.seen_change_id END, muted = COALESCE(?7, CASE active WHEN 1 THEN muted ELSE 0 END), active = 1, removed_at = NULL
    RETURNING kind, at, muted, seen_change_id < ${NEWEST} AS unread`).bind(id, person, place, kind, now, byKey, muted).first<{ kind: string; at: number; muted: number; unread: number }>())!;
  return [{ ok: true, kind: s.kind, at: s.at, unread: !!s.unread && !s.muted }, 200];
}

/** The page came on this person's stage: what has changed until now is seen. */
export async function seenNow(db: D1Database, person: string, id: string, now = Date.now()): Promise<void> {
  await db.prepare(`UPDATE page_subscriptions SET seen_change_id = ${NEWEST}, seen_at = ?2 WHERE person_id = ?3 AND page_id = ?1 AND active = 1`).bind(id, now, person).run();
}

type Row = { id: string; kind: string; at: number; key_gen: number | null; seen_change_id: number; muted: number; title: string; color: string; cover: string | null; updated_at: number; link_gen: number; made_by: string; lounge_at: number | null; tr: string; tiffin: string;
  change_id: number | null; changed_at: number | null; changelog_line: string | null; moved: string | null; version: number | null; unread_changes: number; m_mode: string | null; m_state: string | null; m_next: number | null };

/** The person's fixed pages: all of them, or (`delta`) only those changed after a change id or since a time. */
export async function shelfOf(env: On, person: string, q: { since: number | null; after: number | null; limit: number; delta: boolean }, now = Date.now()): Promise<object> {
  const place = placeOf(env), some = q.delta && (q.after !== null || q.since !== null), byChange = q.after !== null;
  // A delta cut short by its limit takes the oldest changes first, so what it left out is in the next one.
  const only = !some ? '' : byChange ? 'AND l.change_id > ?4' : 'AND (p.updated_at >= ?4 OR l.changed_at >= ?4)';
  const order = !some ? '(m.muted = 0 AND l.change_id IS NOT NULL AND l.change_id > m.seen_change_id) DESC, m.muted, p.updated_at DESC' : byChange ? 'l.change_id' : 'p.updated_at';
  const rows = (await env.DB.prepare(`WITH mine AS (SELECT page_id, kind, at, key_gen, seen_change_id, muted FROM page_subscriptions WHERE person_id = ?1 AND place = ?2 AND active = 1),
    latest AS (SELECT c.page_id, c.id AS change_id, c.at AS changed_at, c.line, c.moved, c.version FROM page_changes c JOIN (SELECT page_id, MAX(id) AS mid FROM page_changes WHERE page_id IN (SELECT page_id FROM mine) GROUP BY page_id) n ON n.mid = c.id),
    pages_ AS (SELECT p.*, COALESCE(p.lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = p.take_of)) AS open_at FROM pages p WHERE p.id IN (SELECT page_id FROM mine))
    SELECT m.page_id AS id, m.kind, m.at, m.key_gen, m.seen_change_id, m.muted, p.title, p.color, p.cover, p.updated_at, p.link_gen, p.made_by, p.open_at AS lounge_at, p.track_id AS tr, t.subject AS tiffin,
      l.change_id, l.changed_at, l.line AS changelog_line, l.moved, l.version, (SELECT COUNT(*) FROM page_changes x WHERE x.page_id = m.page_id AND x.id > m.seen_change_id) AS unread_changes,
      pm.mode AS m_mode, pm.state AS m_state, pm.next_at AS m_next
    FROM mine m JOIN pages_ p ON p.id = m.page_id AND p.place = ?2 JOIN tracks t ON t.id = p.track_id LEFT JOIN latest l ON l.page_id = m.page_id LEFT JOIN page_maintainers pm ON pm.page_id = m.page_id AND p.made_by = ?1
    WHERE p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.hidden_at IS NULL AND (p.made_by = ?1 OR p.open_at IS NOT NULL OR (m.key_gen = p.link_gen AND p.link_gen > 0)) ${only}
    ORDER BY ${order} LIMIT ?3`).bind(person, place, q.limit, ...(some ? [byChange ? q.after! : q.since!] : [])).all<Row>()).results;
  const cut = some && !byChange && rows.length === q.limit ? rows.at(-1)!.updated_at : null;
  const removed = q.after === null && q.since === null ? [] : (await env.DB.prepare(`SELECT page_id AS id, removed_at FROM page_subscriptions WHERE person_id = ?1 AND place = ?2 AND active = 0
    AND removed_at > COALESCE(?3, (SELECT at FROM page_changes WHERE id <= ?4 ORDER BY id DESC LIMIT 1), 0) ORDER BY removed_at`).bind(person, place, q.since, q.after).all<{ id: string; removed_at: number }>()).results;
  const origin = env.APP_ORIGIN ?? '';
  const items = await Promise.all(rows.map(async (r) => {
    // Its link: the plain one in the Lounge; else with the live link's key, for its owner and for whoever fixed it by that key.
    const key = r.lounge_at === null ? await linkKey(env, r.id, r.link_gen) : null, unread = !r.muted && (r.change_id ?? 0) > r.seen_change_id;
    return { id: r.id, title: r.title, tr: r.tr, tiffin: r.tiffin, color: r.color, cover: r.cover ? `/play/${r.id}/assets/${r.cover}${key && r.made_by !== person ? `?k=${key}` : ''}` : null,
      kind: r.kind, at: r.at, muted: !!r.muted, updated_at: r.updated_at, changed_at: r.changed_at, change_id: r.change_id, changelog_line: r.changelog_line ?? '', moved: r.moved ? JSON.parse(r.moved) as unknown : null, version: r.version,
      unread, unread_changes: r.unread_changes, link: `${origin}/?p=${r.id}${key ? `&k=${key}` : ''}`, maintainer: r.m_mode ? { mode: r.m_mode, state: r.m_state, next_at: r.m_next } : null };
  }));
  if (some) items.sort((a, b) => Number(b.unread) - Number(a.unread) || Number(a.muted) - Number(b.muted) || b.updated_at - a.updated_at);
  return { at: cut ?? now, cursor: Math.max(q.after ?? 0, ...items.map((i) => i.change_id ?? 0)), items, removed };
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const whole = (v: unknown): number | null => { const n = typeof v === 'string' && v ? Number(v) : v; return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : null; };

/** /api/subscriptions, its delta, and all of it seen. Null for anything else. */
export async function subscriptions(request: Request, env: SubEnv): Promise<Response | null> {
  const url = new URL(request.url), what = url.pathname.match(/^\/api\/subscriptions(?:\/(delta|seen-all))?$/), m = request.method;
  if (!what) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (m !== 'GET' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  if (what[1] === 'seen-all' && m === 'POST') {
    const to = whole(((await request.json().catch(() => null)) as { up_to?: unknown } | null)?.up_to);
    if (to === null) return json({ error: 'BAD_CURSOR' }, 400);
    await env.DB.prepare('UPDATE page_subscriptions SET seen_change_id = MAX(seen_change_id, MIN(?1, COALESCE((SELECT MAX(id) FROM page_changes c WHERE c.page_id = page_subscriptions.page_id), 0))), seen_at = ?2 WHERE person_id = ?3 AND place = ?4 AND active = 1')
      .bind(to, Date.now(), p.id, placeOf(env)).run();
    return json({ ok: true });
  }
  if (what[1] === 'seen-all' || m !== 'GET') return json({ error: 'NOT_FOUND' }, 404);
  const q = (k: string): number | null => whole(url.searchParams.get(k));
  return json(await shelfOf({ ...env, DB: env.DB }, p.id, { since: q('since'), after: q('after'), limit: Math.min(MOST, Math.max(1, q('limit') ?? MOST)), delta: what[1] === 'delta' }));
}
