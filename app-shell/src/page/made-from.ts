import { originalOf } from './copy.js';
import { madeOf } from './line.js';

/** A work someone else made from one of this person's, as Mine shows it: what it was made from, and whether their AI was asked to bring it in. */
export interface MadeFrom { id: string; title: string; maker: string; face?: string; color: string; cover?: string; of: { id: string; title: string }; asked?: true; /** Their AI has sent the new version. */ brought?: true }
/** As many as Mine lays out, the latest first. */
const MOST = 60;

export async function madeFromYours(db: D1Database, person: string, place: string): Promise<MadeFrom[]> {
  const works = await madeOf(db, place, person, MOST);
  if (!works.length) return [];
  const asks = (await db.prepare("SELECT with_id AS id, state FROM asks WHERE person_id = ? AND state IN ('waiting', 'taken', 'done') AND with_id IS NOT NULL").bind(person).all<{ id: string; state: string }>()).results;
  const open = new Set<string>(), done = new Set<string>();
  for (const a of asks) (a.state === 'done' ? done : open).add(await originalOf(db, a.id));
  return works.map(({ page, ...w }) => ({ ...w, ...(open.has(page) ? { asked: true as const } : done.has(page) ? { brought: true as const } : {}) }));
}
