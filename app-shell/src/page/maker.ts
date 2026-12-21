import { HELD } from './report.js';
import { shownName, shownPicture } from '../account/shown.js';

/**
 * A maker's public page (owner 2026-12-20, final spec: a tap on an author's name opens their @name page): the name and picture
 * they go by, the works they sent to the Lounge, newest first, and how often those were played and made someone's own. It is
 * asked by one of their works, never by their id, so no account id leaves the server, and it lists only what is already public.
 */
export interface Maker { name: string; picture: string; pages: { id: string; title: string; color: string; cover?: string; pinned?: true }[]; views: number; remixes: number; /** The person asking is this maker: their page shows its pins as switches. */ own?: true }

/** How many works a maker pins to the top of their page. */
export const PINS = 3;

export async function makerOf(db: D1Database, pageId: string, place = '', since = 0, viewer: string | null = null): Promise<Maker | null> {
  const who = pageId.startsWith('t-')
    ? await db.prepare('SELECT made_by FROM tiffins WHERE id = ?').bind(pageId.replace(/\.\d+$/, '').slice(2)).first<{ made_by: string | null }>()
    : await db.prepare('SELECT made_by FROM pages WHERE id = ? AND lounge_at IS NOT NULL AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL').bind(pageId).first<{ made_by: string | null }>();
  if (!who?.made_by) return null;
  const person = await db.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture FROM people a WHERE a.id = ?`).bind(who.made_by).first<{ name: string; picture: string }>();
  if (!person?.name) return null;
  const rows = (await db.prepare(`SELECT id, title, color, cover, pinned_at FROM pages WHERE made_by = ? AND lounge_at IS NOT NULL AND lounge_at >= ? AND place = ? AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL AND take_of IS NULL AND id NOT IN (${HELD}) ORDER BY pinned_at IS NULL, pinned_at DESC, lounge_at DESC LIMIT 60`)
    .bind(who.made_by, since, place).all<{ id: string; title: string; color: string; cover: string | null; pinned_at: number | null }>()).results;
  const ids = rows.map((r) => r.id);
  const count = async (table: 'page_views' | 'kept_pages'): Promise<number> => ids.length
    ? ((await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE page_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).first<{ n: number }>())?.n ?? 0) : 0;
  const [views, remixes] = await Promise.all([count('page_views'), count('kept_pages')]);
  return { name: person.name, picture: person.picture, pages: rows.map((r) => ({ id: r.id, title: r.title, color: r.color, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.pinned_at ? { pinned: true as const } : {}) })), views, remixes, ...(viewer && viewer === who.made_by ? { own: true as const } : {}) };
}

/**
 * Pins a maker's work to the top of their page, or lets it go. The latest pin leads; past PINS, the oldest pin goes. The
 * route has asked the judge first (src/authz/judge.ts 'pin'): the work is theirs and in the Lounge.
 */
export async function pinOf(db: D1Database, maker: string, pageId: string, on: boolean): Promise<void> {
  if (!on) { await db.prepare('UPDATE pages SET pinned_at = NULL WHERE id = ? AND made_by = ?').bind(pageId, maker).run(); return; }
  await db.prepare('UPDATE pages SET pinned_at = ? WHERE id = ? AND made_by = ?').bind(Date.now(), pageId, maker).run();
  await db.prepare(`UPDATE pages SET pinned_at = NULL WHERE made_by = ? AND pinned_at IS NOT NULL AND id NOT IN (SELECT id FROM pages WHERE made_by = ? AND pinned_at IS NOT NULL ORDER BY pinned_at DESC LIMIT ${PINS})`).bind(maker, maker).run();
}
