import { idsOf } from '../page/copy.js';

/*
 * What a change answers of what people said under a work (migrations/0117_comment_answered.sql). The maker's agent names the
 * comments as it sends the change (update_page `answers`). They are kept with the change and marked with its version as it takes
 * the page's place: one that waits, does not pass or is undone marks nothing. A page brought back to before a version no longer
 * holds what that one answered, so those comments are open again.
 */
export const ANSWERS_MOST = 20;
/** What an agent gave as ids, each once, in one short line: one that is no comment's is told back to it as it wrote it. */
export const idsSaid = (said: unknown): string[] => (Array.isArray(said) ? [...new Set(said.filter((x): x is string => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean))].slice(0, ANSWERS_MOST) : []);

/** Those of them that stand under this page. */
export async function underIt(db: D1Database, page: string, ids: readonly string[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = (await db.prepare(`SELECT id FROM comments WHERE page_id IN (?, ?) AND id IN (${ids.map(() => '?').join(',')})`).bind(...await idsOf(db, page), ...ids).all<{ id: string }>()).results;
  return ids.filter((x) => rows.some((r) => r.id === x));
}

/** The page's version `version` is up, and answers these. */
export async function answered(db: D1Database, page: string, ids: readonly string[], version: number): Promise<void> {
  if (ids.length) await db.prepare(`UPDATE comments SET answered_in = ? WHERE page_id IN (?, ?) AND id IN (${ids.map(() => '?').join(',')})`).bind(version, ...await idsOf(db, page), ...ids).run();
}
/** What the versions after this one answered, for a change that is taken back to stand apart again. */
export const answeredSince = async (db: D1Database, page: string, version: number): Promise<string[]> =>
  (await db.prepare('SELECT id FROM comments WHERE page_id IN (?, ?) AND answered_in > ?').bind(...await idsOf(db, page), version).all<{ id: string }>()).results.map((r) => r.id);
/** The page is as it was at `version` again. */
export async function openAgain(db: D1Database, page: string, version: number): Promise<void> {
  await db.prepare('UPDATE comments SET answered_in = NULL WHERE page_id IN (?, ?) AND answered_in > ?').bind(...await idsOf(db, page), version).run();
}
