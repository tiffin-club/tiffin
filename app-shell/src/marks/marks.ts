import { personOf } from '../account/auth.js';
import { copyIdOf, idsOf } from '../page/copy.js';
import { rowOf } from '../page/bundle.js';
import { playsFor, type LinkEnv } from '../page/link.js';
import { placeOf } from '../page/place.js';

/*
 * What a signed-in person marks on a page (migrations/0009_marks.sql): a like, a favorite, a report. Owner 12-09: the
 * More button does nothing; Campsite's opened Description, Favorite and Report. A like or favorite can be taken back; a
 * report cannot, so a page is not reported and unreported to get past a review.
 */
export interface MarksEnv extends LinkEnv { DB?: D1Database; PLACE?: string }
export const KINDS = ['like', 'favorite', 'report'] as const;
export type Kind = (typeof KINDS)[number];
/**
 * The ids tiffin gives pages: the weather, a store tiffin's cover and product pages (src/store/routes.ts), and the pages
 * a person's tiffins make (src/page/bundle.ts, pg_…). Those last were refused until 12-11, so no mark on them was kept.
 */
const PAGE = /^(?:weather|[tf]-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?|pg_[a-z0-9]{12,32})$/;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function marks(request: Request, env: MarksEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== '/api/mark' && path !== '/api/marks') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const p = await personOf(request, env.DB);

  if (path === '/api/marks' && request.method === 'GET') {
    const rows = p ? (await env.DB.prepare('SELECT page_id, kind FROM marks WHERE person_id = ? ORDER BY at DESC LIMIT 500').bind(p.id).all<{ page_id: string; kind: Kind }>()).results : [];
    // A page's like is its Lounge copy's too, so the card there shows it (copy.ts).
    const copies = await Promise.all(rows.filter((r) => r.page_id.startsWith('pg_') && r.kind !== 'report').map(async (r) => ({ kind: r.kind, page_id: await copyIdOf(r.page_id) })));
    const ids = copies.slice(0, 90).map((c) => c.page_id);
    const up = new Set(ids.length ? (await env.DB.prepare(`SELECT id FROM pages WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ id: string }>()).results.map((r) => r.id) : []);
    const all = [...rows, ...copies.filter((c) => up.has(c.page_id))];
    return json(Object.fromEntries(KINDS.map((k) => [k, [...new Set(all.filter((r) => r.kind === k).map((r) => r.page_id))]])));
  }
  if (path === '/api/mark' && request.method === 'POST') {
    if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const b = (await request.json().catch(() => ({}))) as { page?: unknown; kind?: unknown; on?: unknown; k?: unknown };
    const page = String(b.page ?? ''), kind = String(b.kind ?? '') as Kind;
    if (!PAGE.test(page) || !KINDS.includes(kind)) return json({ error: 'BAD_MARK' }, 400);
    // A like or favorite is the original's (copy.ts). A report stays on the page it was made on, which is what it hides.
    const ids = kind === 'report' ? [page, page] as const : await idsOf(env.DB, page);
    // A mark is kept only on a page that plays for them (src/page/link.ts playsFor); `k` is the key of the link it was opened by.
    // One that is not theirs to see and one tiffin never made hear the same. Taking a mark back asks nothing.
    if (b.on === true && page.startsWith('pg_')) {
      const row = await rowOf(env.DB, page, placeOf(env));
      if (!row || !(await playsFor({ ...env, DB: env.DB }, row, p.id, typeof b.k === 'string' ? b.k : null))) return json({ error: 'NOT_FOUND' }, 404);
    }
    if (b.on === true) await env.DB.prepare('INSERT INTO marks (page_id, person_id, kind, at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(ids[0], p.id, kind, Date.now()).run();
    else if (kind !== 'report') await env.DB.prepare('DELETE FROM marks WHERE page_id IN (?, ?) AND person_id = ? AND kind = ?').bind(...ids, p.id, kind).run();
    return json({ ok: true });
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
