import { HELD } from './report.js';
import { shownName, shownPicture } from '../account/shown.js';

/**
 * A maker's public page (owner 2026-12-20, final spec: a tap on an author's name opens their @name page): the name and picture
 * they go by, the works they sent to the Lounge, newest first, and how often those were played and made someone's own. It is
 * asked by one of their works, never by their id, so no account id leaves the server, and it lists only what is already public.
 */
export interface Maker { name: string; picture: string; pages: { id: string; title: string; color: string; cover?: string }[]; views: number; remixes: number }

export async function makerOf(db: D1Database, pageId: string, place = '', since = 0): Promise<Maker | null> {
  const who = pageId.startsWith('t-')
    ? await db.prepare('SELECT made_by FROM tiffins WHERE id = ?').bind(pageId.replace(/\.\d+$/, '').slice(2)).first<{ made_by: string | null }>()
    : await db.prepare('SELECT made_by FROM pages WHERE id = ? AND lounge_at IS NOT NULL AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL').bind(pageId).first<{ made_by: string | null }>();
  if (!who?.made_by) return null;
  const person = await db.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture FROM people a WHERE a.id = ?`).bind(who.made_by).first<{ name: string; picture: string }>();
  if (!person?.name) return null;
  const rows = (await db.prepare(`SELECT id, title, color, cover FROM pages WHERE made_by = ? AND lounge_at IS NOT NULL AND lounge_at >= ? AND place = ? AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL AND take_of IS NULL AND id NOT IN (${HELD}) ORDER BY lounge_at DESC LIMIT 60`)
    .bind(who.made_by, since, place).all<{ id: string; title: string; color: string; cover: string | null }>()).results;
  const ids = rows.map((r) => r.id);
  const count = async (table: 'page_views' | 'kept_pages'): Promise<number> => ids.length
    ? ((await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE page_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).first<{ n: number }>())?.n ?? 0) : 0;
  const [views, remixes] = await Promise.all([count('page_views'), count('kept_pages')]);
  return { name: person.name, picture: person.picture, pages: rows.map((r) => ({ id: r.id, title: r.title, color: r.color, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}) })), views, remixes };
}
