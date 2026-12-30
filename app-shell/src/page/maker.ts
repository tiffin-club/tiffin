import { groupsOf, madeFrom } from './copy.js';
import { countsFor } from './counts.js';
import { branchesOf, type Branch } from './line.js';
import { HELD, LISTED } from './report.js';
import { paidFor } from './terms.js';
import { slidesFor } from './slides.js';
import { sourceKey } from './opensource.js';
import { repoName } from './repo.js';
import { shownName, shownPicture } from '../account/shown.js';
import { LOOP_FILE } from './shots.js';

/**
 * A maker's public page (owner 2026-12-20, final spec: a tap on an author's name opens their @name page): the name and picture
 * they go by, the works they sent to the Lounge, newest first, and how often those were played and made someone's own. It is
 * asked by one of their works, never by their id, so no account id leaves the server, and it lists only what is already public.
 */
/** Who sent a Lounge work (or made a store tiffin), by the work: the id stays on the server. */
export async function madeByOf(db: D1Database, pageId: string): Promise<string | null> {
  const who = pageId.startsWith('t-')
    ? await db.prepare('SELECT made_by FROM tiffins WHERE id = ?').bind(pageId.replace(/\.\d+$/, '').slice(2)).first<{ made_by: string | null }>()
    : await db.prepare('SELECT made_by FROM pages WHERE id = ? AND lounge_at IS NOT NULL AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL').bind(pageId).first<{ made_by: string | null }>();
  return who?.made_by ?? null;
}

export interface Maker { name: string; picture: string; pages: { id: string; title: string; color: string; cover?: string; /** Who paid for it. */ paid?: string; /** Its moving cover, where it has one (loop.ts). */ loop?: string; pinned?: true; /** What it came of and what grew of it (line.ts branchesOf). */ branch?: Branch }[]; views: number; remixes: number; /** The person asking is this maker: their page shows its pins as switches. */ own?: true; /** How many people follow this maker, and whether the person asking is one (followOf). */ followers: number; following?: true }

/** How many works a maker pins to the top of their page. */
export const PINS = 3;

export async function makerOf(db: D1Database, pageId: string, place = '', since = 0, viewer: string | null = null): Promise<Maker | null> {
  // Its own maker opens it from any work of theirs, one that is in no Lounge as well; of such a one nobody else is told who made it.
  const who = { made_by: await madeByOf(db, pageId) ?? (viewer ? (await db.prepare('SELECT made_by FROM pages WHERE id = ? AND made_by = ? AND deleted_at IS NULL').bind(pageId, viewer).first<{ made_by: string }>())?.made_by ?? null : null) };
  if (!who.made_by) return null;
  const person = await db.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture FROM people a WHERE a.id = ?`).bind(who.made_by).first<{ name: string; picture: string }>();
  if (!person?.name) return null;
  const rows = (await db.prepare(`SELECT id, title, color, cover, loop, pinned_at FROM pages WHERE made_by = ? AND lounge_at IS NOT NULL AND lounge_at >= ? AND place = ? AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL AND take_of IS NULL AND id NOT IN (${HELD}) ORDER BY pinned_at IS NULL, pinned_at DESC, lounge_at DESC LIMIT 60`)
    .bind(who.made_by, since, place).all<{ id: string; title: string; color: string; cover: string | null; loop: string | null; pinned_at: number | null }>()).results;
  // Views are kept on originals, and so is what others made from them (copy.ts).
  const groups = await groupsOf(db, rows.map((r) => r.id)), ids = [...new Set([...groups.values()].flat())], [paid, slid] = await Promise.all([paidFor(db, groups), slidesFor(db, rows.map((r) => r.id))]);
  const viewed = async (): Promise<number> => ids.length
    ? ((await db.prepare(`SELECT COUNT(*) AS n FROM page_views WHERE page_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).first<{ n: number }>())?.n ?? 0) : 0;
  const [branches, views, remixes, followers, following] = await Promise.all([branchesOf(db, place, rows.map((r) => r.id), viewer ?? ''), viewed(), madeFrom(db, ids).then((m) => [...m.values()].reduce((a, b) => a + b, 0)),
    db.prepare('SELECT COUNT(*) AS n FROM follows WHERE maker_id = ?').bind(who.made_by).first<{ n: number }>().then((r) => r?.n ?? 0),
    viewer ? db.prepare('SELECT 1 FROM follows WHERE person_id = ? AND maker_id = ?').bind(viewer, who.made_by).first() : null]);
  return { name: person.name, picture: person.picture, pages: rows.map((r) => ({ id: r.id, title: r.title, color: r.color, ...(branches.has(r.id) ? { branch: branches.get(r.id)! } : {}), ...(slid.has(r.id) ? { slides: slid.get(r.id)! } : {}), ...(paid.has(r.id) ? { paid: paid.get(r.id)! } : {}), ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.loop ? { loop: `/play/${r.id}/${LOOP_FILE}?v=${r.loop}` } : {}), ...(r.pinned_at ? { pinned: true as const } : {}) })), views, remixes, followers, ...(following ? { following: true as const } : {}), ...(viewer && viewer === who.made_by ? { own: true as const } : {}) };
}

/**
 * Pins a maker's work to the top of their page, or lets it go. The latest pin leads; past PINS, the oldest pin goes. The
 * route has asked the judge first (src/authz/judge.ts 'pin'): the work is theirs and in the Lounge.
 */
export async function pinOf(db: D1Database, maker: string, pageId: string, on: boolean): Promise<void> {
  if (!on) { await db.prepare('UPDATE pages SET pinned_at = NULL WHERE id = ? AND made_by = ?').bind(pageId, maker).run(); return; }
  // Later than every other pin of theirs, even one made in the same millisecond: the order is what leads and what goes.
  await db.prepare('UPDATE pages SET pinned_at = MAX(?, COALESCE((SELECT MAX(pinned_at) FROM pages WHERE made_by = ?), 0) + 1) WHERE id = ? AND made_by = ?').bind(Date.now(), maker, pageId, maker).run();
  await db.prepare(`UPDATE pages SET pinned_at = NULL WHERE made_by = ? AND pinned_at IS NOT NULL AND id NOT IN (SELECT id FROM pages WHERE made_by = ? AND pinned_at IS NOT NULL ORDER BY pinned_at DESC LIMIT ${PINS})`).bind(maker, maker).run();
}

/** A person follows the maker of a Lounge work, or stops. Nobody follows themself. */
export async function followOf(db: D1Database, person: string, pageId: string, on: boolean): Promise<'ok' | 'NOT_FOUND' | 'SELF'> {
  const maker = await madeByOf(db, pageId);
  if (!maker) return 'NOT_FOUND';
  if (maker === person) return 'SELF';
  await (on ? db.prepare('INSERT OR IGNORE INTO follows (person_id, maker_id, at) VALUES (?, ?, ?)').bind(person, maker, Date.now())
    : db.prepare('DELETE FROM follows WHERE person_id = ? AND maker_id = ?').bind(person, maker)).run();
  return 'ok';
}

/** Which of these Lounge works are by a maker the person follows: the Lounge brings those first (web/src/magazine.ts followedFirst). */
export async function followedOf(db: D1Database, person: string, ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    const rows = (await db.prepare(`SELECT p.id FROM pages p JOIN follows f ON f.maker_id = p.made_by WHERE f.person_id = ? AND p.id IN (${part.map(() => '?').join(',')})`).bind(person, ...part).all<{ id: string }>()).results;
    for (const r of rows) out.add(r.id);
  }
  return out;
}

/**
 * One open source project, known by its address, and what stands on it in the Lounge: `works`, how many in all, and as many of them as one
 * answer lists. The first is its cover: the most loved by whoever runs it (steward.ts), where they made one, or the most loved of all; the
 * others are the latest first. `makers` are the people who made them, whoever made the most first, each by one of their works. Its name is
 * the one half of them or more give it, and its own on GitHub where they give it many: a repository of many fonts is none of them. One that
 * only pages outside the Lounge stand on is as one nobody named.
 */
export interface Built { url: string; name: string; works: number; makers: { page: string; name: string; picture: string; works: number; likes: number; comments: number; /** The most loved of theirs. */ top: string[] }[]; pages: { id: string; title: string; color: string; subtitle?: string; cover?: string; paid?: string; likes: number; comments: number; tr: string; tiffin: string; maker?: { name: string; picture: string }; branch?: Branch }[] }
/** How many of its works are looked at, and how many are listed. */
const LOOKED = 400, LISTS = 60;
export async function builtWith(db: D1Database, url: string, place = '', since = 0, asker: string | null = null, now = Date.now()): Promise<Built> {
  const key = sourceKey(url);
  const rows = (await db.prepare(`SELECT p.id, p.title, p.subtitle, p.color, p.cover, p.track_id AS tr, p.made_by, t.subject, s.name, COUNT(*) OVER () AS works, ${shownName('a')} AS maker, ${shownPicture('a')} AS picture,
      p.made_by IN (SELECT person_id FROM library_stewards WHERE url = ? AND until > ?) AS theirs FROM page_open_sources s JOIN pages p ON COALESCE(p.copy_of, p.id) = s.page_id JOIN tracks t ON t.id = p.track_id LEFT JOIN people a ON a.id = p.made_by
      WHERE s.url = ? AND ${LISTED} ORDER BY p.lounge_at DESC LIMIT ${LOOKED}`)
    .bind(key, now, key, since, place).all<{ id: string; title: string; subtitle: string | null; color: string; cover: string | null; tr: string; made_by: string | null; subject: string; name: string; works: number; maker: string | null; picture: string | null; theirs: number | null }>()).results;
  const said = new Map<string, number>(); for (const r of rows) said.set(r.name, (said.get(r.name) ?? 0) + 1);
  const [most, times] = [...said].sort((a, b) => b[1] - a[1])[0] ?? [key.split('/').at(-1)!, 1];
  const groups = await groupsOf(db, rows.map((r) => r.id)), count = await countsFor(db, groups, asker);
  const loved = [...rows].sort((a, b) => count(b.id).likes - count(a.id).likes), makers = new Map<string, Built['makers'][number]>();
  for (const r of rows) if (r.made_by && r.maker && !makers.has(r.made_by)) {
    const theirs = loved.filter((x) => x.made_by === r.made_by), sum = (k: 'likes' | 'comments'): number => theirs.reduce((n, x) => n + count(x.id)[k], 0);
    makers.set(r.made_by, { page: r.id, name: r.maker, picture: r.picture ?? '', works: theirs.length, likes: sum('likes'), comments: sum('comments'), top: theirs.slice(0, 3).map((x) => x.id) });
  }
  const lead = loved.find((r) => r.theirs) ?? loved[0], listed = lead ? [lead, ...rows.filter((r) => r !== lead)].slice(0, LISTS) : [];
  const [paid, slid, branches] = await Promise.all([paidFor(db, new Map(listed.map((r) => [r.id, groups.get(r.id)!]))), slidesFor(db, listed.map((r) => r.id)), branchesOf(db, place, listed.map((r) => r.id), asker ?? '')]);
  return { url, name: (times > 1 ? times * 2 >= rows.length : rows.length < 2) ? most : repoName(url), works: rows[0]?.works ?? 0, makers: [...makers.values()].sort((a, b) => b.works - a.works),
    pages: listed.map((r) => ({ id: r.id, title: r.title, color: r.color, ...count(r.id), ...(branches.has(r.id) ? { branch: branches.get(r.id)! } : {}), ...(slid.has(r.id) ? { slides: slid.get(r.id)! } : {}), tr: r.tr, tiffin: r.subject, ...(r.subtitle ? { subtitle: r.subtitle } : {}), ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(paid.has(r.id) ? { paid: paid.get(r.id)! } : {}), ...(r.maker ? { maker: { name: r.maker, picture: r.picture ?? '' } } : {}) })) };
}

/** How many works of the Lounge stand on each of these projects, in their order. */
export async function worksOn(db: D1Database, urls: readonly string[], place = '', since = 0): Promise<number[]> {
  const keys = urls.map(sourceKey), n = new Map((await db.prepare(`SELECT s.url, COUNT(*) AS n FROM page_open_sources s JOIN pages p ON COALESCE(p.copy_of, p.id) = s.page_id WHERE s.url IN (${keys.map(() => '?').join(',')}) AND ${LISTED} GROUP BY s.url`)
    .bind(...keys, since, place).all<{ url: string; n: number }>()).results.map((r) => [r.url, r.n]));
  return keys.map((k) => n.get(k) ?? 0);
}
