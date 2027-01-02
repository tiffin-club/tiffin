import { shownName, shownPicture } from '../account/shown.js';

/** One thing people say under a work, as its card in the Lounge carries it: whose, and its words. */
export interface Said { name: string; picture: string; text: string }
/** As much of it as a card has room for. */
const ROOM = 140;

/** What is said under each of these works that is loved most, then newest; none that anybody reported or that more turn a thumb down on. A work is asked for with its copy or its original (copy.ts groupsOf). */
export async function saidFor(db: D1Database, groups: ReadonlyMap<string, readonly string[]>): Promise<ReadonlyMap<string, Said>> {
  const ids = [...new Set([...groups.values()].flat())], best = new Map<string, Said & { likes: number; at: number }>(), out = new Map<string, Said>();
  // Asked in pieces: D1 binds at most 100 values to one query.
  await Promise.all(Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90)).map(async (part) => {
    const votes = (v: string): string => `(SELECT COUNT(*) FROM comment_votes v WHERE v.comment_id = c.id AND v.vote = '${v}')`;
    const rows = (await db.prepare(`SELECT s.page_id, s.text, s.at, s.likes, ${shownName('p')} AS name, ${shownPicture('p')} AS picture FROM (
        SELECT page_id, person_id, text, at, likes, ROW_NUMBER() OVER (PARTITION BY page_id ORDER BY likes DESC, at DESC, id) AS k
        FROM (SELECT c.id, c.page_id, c.person_id, c.text, c.at, ${votes('up')} AS likes, ${votes('down')} AS downs FROM comments c
          WHERE c.page_id IN (${part.map(() => '?').join(',')}) AND c.parent_id IS NULL AND NOT EXISTS (SELECT 1 FROM comment_reports x WHERE x.comment_id = c.id))
        WHERE downs <= likes) s JOIN people p ON p.id = s.person_id WHERE s.k = 1`).bind(...part).all<{ page_id: string; text: string; at: number; likes: number; name: string; picture: string | null }>()).results;
    for (const r of rows) best.set(r.page_id, { name: r.name.trim().split(/\s+/)[0] ?? '', picture: r.picture ?? '', text: r.text.replace(/\s+/g, ' ').slice(0, ROOM), likes: r.likes, at: r.at });
  }));
  for (const [id, group] of groups) {
    const top = group.flatMap((x) => best.get(x) ?? []).sort((a, b) => b.likes - a.likes || b.at - a.at)[0];
    if (top) out.set(id, { name: top.name, picture: top.picture, text: top.text });
  }
  return out;
}
