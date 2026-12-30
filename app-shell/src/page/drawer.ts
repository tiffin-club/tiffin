import { shownName, shownPicture } from '../account/shown.js';
import { featRead } from './feat.js';
import { fansOf, kindsOf, type Drawer } from './kinds.js';
import { followedOf } from './maker.js';
import { FOUND, isEverydaySource } from './opensource.js';
import { LISTED } from './report.js';
import { slidesFor } from './slides.js';

/** The open source each work says it stands on, by the work's id, without what is only read in its code: a copy in the Lounge has its original's. */
export async function sourcesFor(db: D1Database, ids: readonly string[]): Promise<Map<string, { url: string; name: string }[]>> {
  const out = new Map<string, { url: string; name: string }[]>(), parts = Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90));
  for (const { results } of await Promise.all(parts.map((part) => db.prepare(`SELECT p.id, s.url, s.name FROM pages p JOIN page_open_sources s ON s.page_id = COALESCE(p.copy_of, p.id) WHERE s.pos < ${FOUND} AND p.id IN (${part.map(() => '?').join(',')}) ORDER BY s.pos`).bind(...part).all<{ id: string; url: string; name: string }>())))
    for (const r of results) out.set(r.id, [...(out.get(r.id) ?? []), { url: r.url, name: r.name }]);
  return out;
}

const CHANNELS = 3;
/** How far back the drawer looks. */
const LOOKED = 400;
export async function drawerOf(db: D1Database, place: string, since: number, asker: string | null): Promise<Drawer> {
  const rows = (await db.prepare(`SELECT p.id, p.title, p.color, p.cover, p.feat, p.made_by, ${shownName('c')} AS name, ${shownPicture('c')} AS picture FROM pages p JOIN tracks t ON t.id = p.track_id LEFT JOIN people c ON c.id = p.made_by WHERE ${LISTED} ORDER BY p.lounge_at DESC LIMIT ?`)
    .bind(since, place, LOOKED).all<{ id: string; title: string; color: string; cover: string | null; feat: string | null; made_by: string | null; name: string | null; picture: string | null }>()).results;
  const ids = rows.map((r) => r.id), [slid, from, followed] = await Promise.all([slidesFor(db, ids), sourcesFor(db, ids), asker ? followedOf(db, asker, ids) : new Set<string>()]);
  const faces = rows.map((r) => ({ id: r.id, title: r.title, color: r.color, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(slid.has(r.id) ? { slides: slid.get(r.id)! } : {}), kinds: kindsOf({ tags: featRead(r.feat)?.tags, slides: slid.has(r.id), sources: from.has(r.id) }) }));
  const libs = new Map<string, { url: string; name: string; n: number }>();
  for (const list of from.values()) for (const s of list) if (!isEverydaySource(s.url)) { const l = libs.get(s.url); if (l) l.n++; else libs.set(s.url, { ...s, n: 1 }); }
  const people = new Map<string, { page: string; name: string; picture: string }>();
  for (const r of [...rows.filter((x) => followed.has(x.id)), ...rows]) if (r.made_by && r.name && r.made_by !== asker && !people.has(r.made_by)) people.set(r.made_by, { page: r.id, name: r.name, picture: r.picture ?? '' });
  return {
    // A kind's row leads with the works that have a picture.
    kinds: fansOf([...faces.filter((f) => f.cover || f.slides), ...faces.filter((f) => !f.cover && !f.slides)]).map(({ id, of }) => ({ id, of: of.map(({ kinds: _, ...f }) => f) })),
    libs: [...libs.values()].sort((a, b) => b.n - a.n).slice(0, CHANNELS).map(({ n: _, ...l }) => l), people: [...people.values()].slice(0, CHANNELS),
  };
}
