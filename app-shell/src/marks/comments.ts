import { personOf } from '../account/auth.js';
import { shownName, shownPicture } from '../account/shown.js';
import { HELD } from '../page/report.js';
import { idsOf } from '../page/copy.js';
import { playing } from '../page/line.js';
import { quoted } from '../safety/outside.js';
import { privateFaults } from '../make/private.js';

/*
 * What people say under a page in the Lounge (migrations/0021_comments.sql). Owner 12-11: Campsite's grammar, a comment,
 * its replies folded under it, your own can go. Anyone reads; a signed-in person writes. Only the pages the Lounge shows:
 * the weather, a store tiffin's pages, and an uploaded work (pg_…) for as long as it is in the Lounge; out of it, or in Mine
 * alone, its talk is shut to everyone and kept (`open`). Only a first name leaves the server.
 * A thumb up or down on a comment is a vote (migrations/0022_comment_votes.sql); the maker of the work or store tiffin hearts
 * a comment under it and may remove any; a report stays (migrations/0023_comment_heart_report.sql). One that a change of the
 * work answered says which version did (answered.ts), wherever that version is the one that plays.
 */
export interface CommentsEnv { DB?: D1Database; R2?: R2Bucket }
type Env = CommentsEnv & { DB: D1Database };
const MAX_TEXT = 500, MAX_PER_PAGE = 500;
const PAGE = /^(?:weather|pg_[a-z0-9]{12,32}|t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?)$/;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const idOf = (): string => [...crypto.getRandomValues(new Uint8Array(9))].map((b) => (b % 36).toString(36)).join('');

/** What a person's agents may say in a day, in all: a loop of theirs, or a text that steers one, fills no page. */
export const AGENT_A_DAY = 20;

interface Row { app: string | null; id: string; parent_id: string | null; text: string; at: number; person_id: string; name: string; picture: string; likes: number; vote: 'up' | 'down' | null; hearted: number; reported: number; answered_in: number | null; to_id: string | null }
/** Whose a page is: an uploaded work's maker, a store tiffin's maker; the house's weather has none. */
async function makerOf(db: D1Database, page: string): Promise<string | null> {
  if (page.startsWith('pg_')) return (await db.prepare('SELECT made_by FROM pages WHERE id = ?').bind(page).first<{ made_by: string }>())?.made_by ?? null;
  const id = /^t-([a-z0-9-]{1,48})/.exec(page)?.[1];
  return id ? ((await db.prepare('SELECT made_by FROM tiffins WHERE id = ?').bind(id).first<{ made_by: string | null }>())?.made_by ?? null) : null;
}
/** Whether people may talk under a page now: an uploaded work only while the Lounge lists it, itself or as a take of a work there. */
async function open(db: D1Database, page: string): Promise<boolean> {
  if (!page.startsWith('pg_')) return true;
  // What was said sits on the original, so the original's talk is open while its Lounge copy is up (copy.ts).
  return Boolean(await db.prepare(`SELECT 1 FROM pages p WHERE p.id IN (?, ?) AND COALESCE(p.lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = p.take_of)) IS NOT NULL
    AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.id NOT IN (${HELD})`).bind(...await idsOf(db, page)).first());
}
async function talk({ DB: db, R2 }: Env, page: string, asker: string | null) {
  const maker = await makerOf(db, page), ids = await idsOf(db, page);
  const rows = (await db.prepare(`SELECT c.id, c.parent_id, c.app, c.text, c.at, c.person_id, ${shownName('p')} AS name, ${shownPicture('p')} AS picture,
      (SELECT COUNT(*) FROM comment_votes v WHERE v.comment_id = c.id AND v.vote = 'up') AS likes,
      (SELECT vote FROM comment_votes v WHERE v.comment_id = c.id AND v.person_id = ?) AS vote, c.hearted, c.answered_in, c.to_id,
      (SELECT COUNT(*) FROM comment_reports x WHERE x.comment_id = c.id AND x.person_id = ?) AS reported
    FROM comments c JOIN people p ON p.id = c.person_id WHERE c.page_id IN (?, ?) ORDER BY c.at, c.id LIMIT ?`)
    .bind(asker ?? '', asker ?? '', ...ids, MAX_PER_PAGE * 4).all<Row>()).results;
  // A Lounge copy plays what was last shared, which may be from before the version that answered.
  const up = page === ids[0] || !rows.some((r) => r.answered_in !== null) ? Infinity : R2 ? (await playing({ DB: db, R2 }, page)).version ?? 0 : 0;
  const first = (r: Row): string => r.name.trim().split(/\s+/)[0] ?? '', by = new Map(rows.map((r) => [r.id, r]));
  const view = (r: Row) => ({ id: r.id, name: first(r), picture: r.picture, text: r.text, at: r.at, mine: r.person_id === asker, likes: r.likes, liked: r.vote === 'up', disliked: r.vote === 'down', maker: r.person_id === maker, hearted: r.hearted === 1 && !r.parent_id, reported: r.reported > 0, ...(r.answered_in !== null && r.answered_in <= up ? { answeredIn: r.answered_in } : {}), ...(r.app ? { app: r.app } : {}), ...(r.to_id && by.has(r.to_id) ? { to: first(by.get(r.to_id)!) } : {}) });
  const items = rows.filter((r) => !r.parent_id).map((r) => ({ ...view(r), replies: rows.filter((x) => x.parent_id === r.id).map(view) }));
  return { count: rows.length, owner: asker !== null && asker === maker, items };
}
const list = async (env: Env, page: string, asker: string | null): Promise<Response> => json(await talk(env, page, asker));

/** The talk under a page, as an agent reads it (src/connector/mcp/calls.ts read_comments): what no version has answered first, of that the most liked, then the newest; and other people's words. */
export async function said(env: Env, page: string, asker: string) {
  if (!PAGE.test(page) || !(await open(env.DB, page))) return { error: 'NOT_FOUND' as const };
  const t = await talk(env, page, asker);
  const view = ({ id, name, app, text, at, likes, maker, hearted, mine, answeredIn }: (typeof t.items)[number]['replies'][number]) => ({ id, by: quoted(name, 60), ...(app ? { with: quoted(app, 60) } : {}), says: quoted(text, MAX_TEXT), on: new Date(at).toISOString().slice(0, 10), likes, ...(maker ? { is_maker: true } : {}), ...(hearted ? { hearted_by_maker: true } : {}), ...(mine ? { this_person: true } : {}), ...(answeredIn ? { answered_in: answeredIn } : {}) });
  const first = t.items.sort((a, b) => Number(Boolean(a.answeredIn)) - Number(Boolean(b.answeredIn)) || b.likes - a.likes || b.at - a.at);
  return { count: t.count, items: first.slice(0, READ).map((c) => ({ ...view(c), ...(c.replies.length ? { replies: c.replies.slice(-REPLIES).map(view) } : {}) })) };
}
const READ = 40, REPLIES = 10;

export type SayError = 'NOT_FOUND' | 'EMPTY' | 'FULL' | 'PRIVATE' | 'DAY';
/** One comment written, or why not. `app`: the agent that wrote it for them, by the name it connected under. */
export async function say(db: D1Database, person: string, page: string, words: string, parent: string | null, app: string | null, now = Date.now(), /** The reply under the same comment that it answers. */ to: string | null = null): Promise<SayError | null> {
  if (!PAGE.test(page) || !(await open(db, page))) return 'NOT_FOUND';
  const text = words.trim().slice(0, MAX_TEXT);
  if (!text) return 'EMPTY';
  if (app && privateFaults(text).length) return 'PRIVATE';
  const ids = await idsOf(db, page);
  if (parent && !(await db.prepare('SELECT id FROM comments WHERE id = ? AND page_id IN (?, ?) AND parent_id IS NULL').bind(parent, ...ids).first())) return 'NOT_FOUND';
  if (to && !(parent && await db.prepare('SELECT id FROM comments WHERE id = ? AND parent_id = ?').bind(to, parent).first())) return 'NOT_FOUND';
  const n = await db.prepare('SELECT COUNT(*) AS n FROM comments WHERE page_id IN (?, ?)').bind(...ids).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_PER_PAGE * 4) return 'FULL';
  if (app) {
    const day = await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('comment:' + person, new Date(now).toISOString().slice(0, 10)).first<{ n: number }>();
    if ((day?.n ?? 0) > AGENT_A_DAY) return 'DAY';
  }
  await db.prepare('INSERT INTO comments (id, page_id, person_id, parent_id, text, at, app, to_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(idOf(), ids[0], person, parent, text, now, app, to).run();
  return null;
}

export async function comments(request: Request, env: CommentsEnv): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== '/api/comments' && url.pathname !== '/api/comment' && url.pathname !== '/api/comment/vote' && url.pathname !== '/api/comment/heart' && url.pathname !== '/api/comment/report') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const db = env.DB, at: Env = { DB: db, ...(env.R2 ? { R2: env.R2 } : {}) };

  if (url.pathname === '/api/comments' && request.method === 'GET') {
    const page = url.searchParams.get('page') ?? '';
    if (!PAGE.test(page)) return json({ error: 'BAD_PAGE' }, 400);
    if (!(await open(db, page))) return json({ error: 'NOT_FOUND' }, 404);
    return list(at, page, (await personOf(request, db))?.id ?? null);
  }
  if (url.pathname === '/api/comments') return json({ error: 'NOT_FOUND' }, 404);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, db);
  if (!p) return json({ error: 'SIGN_IN' }, 401);

  if (url.pathname === '/api/comment/heart' && request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown; on?: unknown };
    const row = await db.prepare('SELECT page_id FROM comments WHERE id = ? AND parent_id IS NULL').bind(String(b.id ?? '')).first<{ page_id: string }>();
    if (!row || !(await open(db, row.page_id))) return json({ error: 'NOT_FOUND' }, 404);
    if ((await makerOf(db, row.page_id)) !== p.id) return json({ error: 'FORBIDDEN' }, 403);
    await db.prepare('UPDATE comments SET hearted = ? WHERE id = ?').bind(b.on === true ? 1 : 0, String(b.id)).run();
    return list(at, row.page_id, p.id);
  }
  // A report stays, as a page's does (marks.ts): there is no taking it back, and none on your own words.
  if (url.pathname === '/api/comment/report' && request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown };
    const row = await db.prepare('SELECT page_id, person_id FROM comments WHERE id = ?').bind(String(b.id ?? '')).first<{ page_id: string; person_id: string }>();
    if (!row || !(await open(db, row.page_id))) return json({ error: 'NOT_FOUND' }, 404);
    if (row.person_id === p.id) return json({ error: 'BAD_REPORT' }, 400);
    await db.prepare('INSERT INTO comment_reports (comment_id, person_id, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(String(b.id), p.id, Date.now()).run();
    return list(at, row.page_id, p.id);
  }
  if (url.pathname === '/api/comment/vote' && request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown; vote?: unknown };
    const row = await db.prepare('SELECT page_id FROM comments WHERE id = ?').bind(String(b.id ?? '')).first<{ page_id: string }>();
    if (!row || !(await open(db, row.page_id))) return json({ error: 'NOT_FOUND' }, 404);
    if (b.vote === 'up' || b.vote === 'down') await db.prepare('INSERT INTO comment_votes (comment_id, person_id, vote) VALUES (?, ?, ?) ON CONFLICT (comment_id, person_id) DO UPDATE SET vote = excluded.vote').bind(String(b.id), p.id, b.vote).run();
    else await db.prepare('DELETE FROM comment_votes WHERE comment_id = ? AND person_id = ?').bind(String(b.id), p.id).run();
    return list(at, row.page_id, p.id);
  }

  if (request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { page?: unknown; text?: unknown; replyTo?: unknown; to?: unknown };
    const page = String(b.page ?? '');
    if (!PAGE.test(page)) return json({ error: 'BAD_PAGE' }, 400);
    const e = await say(db, p.id, page, typeof b.text === 'string' ? b.text : '', typeof b.replyTo === 'string' ? b.replyTo : null, null, Date.now(), typeof b.to === 'string' ? b.to : null);
    if (e) return json({ error: e }, e === 'NOT_FOUND' ? 404 : e === 'FULL' ? 409 : 400);
    return list(at, page, p.id);
  }
  if (request.method === 'DELETE') {
    const id = url.searchParams.get('id') ?? '';
    const row = await db.prepare('SELECT page_id, person_id FROM comments WHERE id = ?').bind(id).first<{ page_id: string; person_id: string }>();
    if (!row) return json({ error: 'NOT_FOUND' }, 404);
    // The writer takes their own away, and the maker of the work or tiffin any under it.
    if (row.person_id !== p.id && (await makerOf(db, row.page_id)) !== p.id) return json({ error: 'FORBIDDEN' }, 403);
    await db.prepare('DELETE FROM comment_reports WHERE comment_id IN (SELECT id FROM comments WHERE id = ? OR parent_id = ?)').bind(id, id).run();
    await db.prepare('DELETE FROM comment_votes WHERE comment_id IN (SELECT id FROM comments WHERE id = ? OR parent_id = ?)').bind(id, id).run();
    await db.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').bind(id, id).run();
    // One's own words can go whenever; a work no longer in the Lounge answers without the rest of its talk.
    if (!(await open(db, row.page_id))) return json({ count: 0, owner: false, items: [] });
    return list(at, row.page_id, p.id);
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
