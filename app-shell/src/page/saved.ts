import { personOf } from '../account/auth.js';
import { dayOf } from './bundle.js';
import { linkKey, linkOpens, type LinkEnv } from './link.js';

export interface SavedEnv extends LinkEnv { DB?: D1Database; PLACE?: string }
interface Saved { id: string; title: string; tiffin: string; color: string; likes: number; cover?: string; kept: true; key?: string; day?: number }
export const PAGE = /^pg_[a-z0-9]{12,32}$/;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/*
 * Save (owner 12-18 "Make it mine"; the upload pivot: from any shared link, D5): the page stands in the person's Mine,
 * under Received, as the page itself, not a copy, so a page kept up every day stays alive there. A page in the Lounge
 * of this place, or one whose link the person holds (src/page/link.ts): saved by a link, it stays while that link lives.
 */
export async function keepPage(env: SavedEnv, personId: string, id: string, key: string | null): Promise<[unknown, number]> {
  const r = await env.DB!.prepare('SELECT p.id, p.made_by, p.lounge_at, p.link_gen, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND p.place = ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.hidden_at IS NULL')
    .bind(id, env.PLACE ?? '').first<{ id: string; made_by: string; lounge_at: number | null; link_gen: number; subject: string }>();
  const linked = r && r.lounge_at === null && r.made_by !== personId ? await linkOpens(env, r, key) : false;
  if (!r || (r.lounge_at === null && !linked && r.made_by !== personId)) return [{ error: 'NOT_FOUND' }, 404];
  if (r.made_by !== personId) await env.DB!.prepare('INSERT INTO kept_pages (person_id, page_id, at, gen) VALUES (?, ?, ?, ?) ON CONFLICT (person_id, page_id) DO UPDATE SET gen = COALESCE(excluded.gen, kept_pages.gen)')
    .bind(personId, id, Date.now(), linked ? r.link_gen : null).run();
  return [{ fork: { id, name: r.subject }, page: id }, 200];
}

/** What Mine names the pages a person saved: one place beside their own subjects (the upload pivot: Mine is Shared and Received). */
export const RECEIVED = 'Received';

/** The pages the person saved, newest first, while each is in the Lounge or the link it was saved by lives; that link's key goes with it, so it plays. */
export async function keptPagesOf(env: SavedEnv, personId: string): Promise<Saved[]> {
  const rows = (await env.DB!.prepare('SELECT p.id, p.title, p.color, p.cover, p.updated_at, p.lounge_at, p.link_gen, k.gen, t.upkeep FROM kept_pages k JOIN pages p ON p.id = k.page_id JOIN tracks t ON t.id = p.track_id WHERE k.person_id = ? AND p.place = ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.hidden_at IS NULL AND (p.lounge_at IS NOT NULL OR (k.gen = p.link_gen AND p.link_gen > 0)) ORDER BY k.at DESC LIMIT 24')
    .bind(personId, env.PLACE ?? '').all<{ id: string; title: string; color: string; cover: string | null; updated_at: number; lounge_at: number | null; link_gen: number; gen: number | null; upkeep: string | null }>()).results;
  return Promise.all(rows.map(async (r) => {
    const key = r.gen !== null && r.gen === r.link_gen ? await linkKey(env, r.id, r.gen) : null;
    return { id: r.id, title: r.title, tiffin: RECEIVED, color: r.color, likes: 0, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), kept: true as const, ...(key ? { key } : {}), ...dayOf(r) };
  }));
}

/** A page saved, by its id; anything else is not found. */
const savePage = async (env: SavedEnv, person: string, id: unknown, key: unknown): Promise<[unknown, number]> =>
  (typeof id === 'string' && PAGE.test(id) ? keepPage(env, person, id, typeof key === 'string' ? key : null) : [{ error: 'NOT_FOUND' }, 404]);

/** The saving route; null for anything else. `save`: how, where a place saves more than pages (src/store/fork.ts). */
export async function saving<E extends SavedEnv>(request: Request, env: E, save: (env: E, person: string, id: unknown, key: unknown) => Promise<[unknown, number]> = savePage): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== '/api/fork' || request.method !== 'POST') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const asked = (await request.json().catch(() => ({}))) as { id?: unknown; k?: unknown };
  const [body, status] = await save(env, p.id, asked.id, asked.k);
  return json(body, status);
}
