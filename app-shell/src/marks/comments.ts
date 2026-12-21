import { personOf } from '../account/auth.js';
import { shownName, shownPicture } from '../account/shown.js';

/*
 * What people say under a page in the Lounge (migrations/0021_comments.sql). Owner 12-11: Campsite's grammar, a comment,
 * its replies folded under it, your own can go. Anyone reads; a signed-in person writes. Only the pages the Lounge shows
 * (the weather, a store tiffin's pages): a made page (pg_…) is the maker's own, in Mine. Only a first name leaves the server.
 * A thumb up or down on a comment is a vote (migrations/0022_comment_votes.sql); the maker of a store tiffin hearts a comment
 * under it and may remove any; a report stays (migrations/0023_comment_heart_report.sql).
 */
export interface CommentsEnv { DB?: D1Database }
const MAX_TEXT = 500, MAX_PER_PAGE = 500;
const PAGE = /^(?:weather|t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?)$/;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const idOf = (): string => [...crypto.getRandomValues(new Uint8Array(9))].map((b) => (b % 36).toString(36)).join('');

interface Row { id: string; parent_id: string | null; text: string; at: number; person_id: string; name: string; picture: string; likes: number; vote: 'up' | 'down' | null; hearted: number; reported: number }
/** Whose tiffin a page is in: a store tiffin's maker; the house's weather has none. */
async function makerOf(db: D1Database, page: string): Promise<string | null> {
  const id = /^t-([a-z0-9-]{1,48})/.exec(page)?.[1];
  return id ? ((await db.prepare('SELECT made_by FROM tiffins WHERE id = ?').bind(id).first<{ made_by: string | null }>())?.made_by ?? null) : null;
}
async function list(db: D1Database, page: string, asker: string | null): Promise<Response> {
  const maker = await makerOf(db, page);
  const rows = (await db.prepare(`SELECT c.id, c.parent_id, c.text, c.at, c.person_id, ${shownName('p')} AS name, ${shownPicture('p')} AS picture,
      (SELECT COUNT(*) FROM comment_votes v WHERE v.comment_id = c.id AND v.vote = 'up') AS likes,
      (SELECT vote FROM comment_votes v WHERE v.comment_id = c.id AND v.person_id = ?) AS vote, c.hearted,
      (SELECT COUNT(*) FROM comment_reports x WHERE x.comment_id = c.id AND x.person_id = ?) AS reported
    FROM comments c JOIN people p ON p.id = c.person_id WHERE c.page_id = ? ORDER BY c.at, c.id LIMIT ?`)
    .bind(asker ?? '', asker ?? '', page, MAX_PER_PAGE * 4).all<Row>()).results;
  const view = (r: Row) => ({ id: r.id, name: r.name.trim().split(/\s+/)[0] ?? '', picture: r.picture, text: r.text, at: r.at, mine: r.person_id === asker, likes: r.likes, liked: r.vote === 'up', disliked: r.vote === 'down', maker: r.person_id === maker, hearted: r.hearted === 1 && !r.parent_id, reported: r.reported > 0 });
  const items = rows.filter((r) => !r.parent_id).map((r) => ({ ...view(r), replies: rows.filter((x) => x.parent_id === r.id).map(view) }));
  return json({ count: rows.length, owner: asker !== null && asker === maker, items });
}

export async function comments(request: Request, env: CommentsEnv): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== '/api/comments' && url.pathname !== '/api/comment' && url.pathname !== '/api/comment/vote' && url.pathname !== '/api/comment/heart' && url.pathname !== '/api/comment/report') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const db = env.DB;

  if (url.pathname === '/api/comments' && request.method === 'GET') {
    const page = url.searchParams.get('page') ?? '';
    if (!PAGE.test(page)) return json({ error: 'BAD_PAGE' }, 400);
    return list(db, page, (await personOf(request, db))?.id ?? null);
  }
  if (url.pathname === '/api/comments') return json({ error: 'NOT_FOUND' }, 404);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, db);
  if (!p) return json({ error: 'SIGN_IN' }, 401);

  if (url.pathname === '/api/comment/heart' && request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown; on?: unknown };
    const row = await db.prepare('SELECT page_id FROM comments WHERE id = ? AND parent_id IS NULL').bind(String(b.id ?? '')).first<{ page_id: string }>();
    if (!row) return json({ error: 'NOT_FOUND' }, 404);
    if ((await makerOf(db, row.page_id)) !== p.id) return json({ error: 'FORBIDDEN' }, 403);
    await db.prepare('UPDATE comments SET hearted = ? WHERE id = ?').bind(b.on === true ? 1 : 0, String(b.id)).run();
    return list(db, row.page_id, p.id);
  }
  // A report stays, as a page's does (marks.ts): there is no taking it back, and none on your own words.
  if (url.pathname === '/api/comment/report' && request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown };
    const row = await db.prepare('SELECT page_id, person_id FROM comments WHERE id = ?').bind(String(b.id ?? '')).first<{ page_id: string; person_id: string }>();
    if (!row) return json({ error: 'NOT_FOUND' }, 404);
    if (row.person_id === p.id) return json({ error: 'BAD_REPORT' }, 400);
    await db.prepare('INSERT INTO comment_reports (comment_id, person_id, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(String(b.id), p.id, Date.now()).run();
    return list(db, row.page_id, p.id);
  }
  if (url.pathname === '/api/comment/vote' && request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { id?: unknown; vote?: unknown };
    const row = await db.prepare('SELECT page_id FROM comments WHERE id = ?').bind(String(b.id ?? '')).first<{ page_id: string }>();
    if (!row) return json({ error: 'NOT_FOUND' }, 404);
    if (b.vote === 'up' || b.vote === 'down') await db.prepare('INSERT INTO comment_votes (comment_id, person_id, vote) VALUES (?, ?, ?) ON CONFLICT (comment_id, person_id) DO UPDATE SET vote = excluded.vote').bind(String(b.id), p.id, b.vote).run();
    else await db.prepare('DELETE FROM comment_votes WHERE comment_id = ? AND person_id = ?').bind(String(b.id), p.id).run();
    return list(db, row.page_id, p.id);
  }

  if (request.method === 'POST') {
    const b = (await request.json().catch(() => ({}))) as { page?: unknown; text?: unknown; replyTo?: unknown };
    const page = String(b.page ?? '');
    if (!PAGE.test(page)) return json({ error: 'BAD_PAGE' }, 400);
    const text = typeof b.text === 'string' ? b.text.trim().slice(0, MAX_TEXT) : '';
    if (!text) return json({ error: 'EMPTY' }, 400);
    const parent = typeof b.replyTo === 'string' ? b.replyTo : null;
    if (parent && !(await db.prepare('SELECT id FROM comments WHERE id = ? AND page_id = ? AND parent_id IS NULL').bind(parent, page).first())) return json({ error: 'NOT_FOUND' }, 404);
    const n = await db.prepare('SELECT COUNT(*) AS n FROM comments WHERE page_id = ?').bind(page).first<{ n: number }>();
    if ((n?.n ?? 0) >= MAX_PER_PAGE * 4) return json({ error: 'FULL' }, 409);
    await db.prepare('INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES (?, ?, ?, ?, ?, ?)').bind(idOf(), page, p.id, parent, text, Date.now()).run();
    return list(db, page, p.id);
  }
  if (request.method === 'DELETE') {
    const id = url.searchParams.get('id') ?? '';
    const row = await db.prepare('SELECT page_id, person_id FROM comments WHERE id = ?').bind(id).first<{ page_id: string; person_id: string }>();
    if (!row) return json({ error: 'NOT_FOUND' }, 404);
    // The writer takes their own away, and the maker of the tiffin any under it.
    if (row.person_id !== p.id && (await makerOf(db, row.page_id)) !== p.id) return json({ error: 'FORBIDDEN' }, 403);
    await db.prepare('DELETE FROM comment_reports WHERE comment_id IN (SELECT id FROM comments WHERE id = ? OR parent_id = ?)').bind(id, id).run();
    await db.prepare('DELETE FROM comment_votes WHERE comment_id IN (SELECT id FROM comments WHERE id = ? OR parent_id = ?)').bind(id, id).run();
    await db.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').bind(id, id).run();
    return list(db, row.page_id, p.id);
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
