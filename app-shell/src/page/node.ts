import type { Gates } from '../make/verdict.js';
import { current, versionOf, versionsOf, type Version } from './versions.js';
import { pictureOf, type PageEnv, type Row } from './bundle.js';
import { metaOf } from './meta.js';
import { sourceFor } from './views.js';
import { stoodOn } from './opensource.js';
import { shownTerms, type OpenSource } from './terms.js';

/*
 * One version of a page, pointed at in one line and read whole. A person copies the line from under the page as it plays and hands
 * it to any agent of theirs; it holds the page's id and the version's number, and no key, so it opens nothing to anyone
 * else. It adds no state: what it reads is what the page's history, meta and origin already keep.
 */

/** The line that points at a version: pg_x@3. */
export const handleOf = (page: string, version: number): string => `${page}@${version}`;
export function pointed(id: unknown): { page: string; version: number } | null {
  const m = typeof id === 'string' ? /^(pg_[a-z0-9]+)@(\d{1,9})$/.exec(id.trim()) : null;
  return m && Number(m[2]) > 0 ? { page: m[1]!, version: Number(m[2]) } : null;
}

export interface PageNode {
  page_id: string; version: number; handle: string; current: boolean; title: string; at: number; by: string; via: string;
  /** Its line on what changed. */ changed: string | null;
  /** The work it was made from, where the asker may know it. */ parent_page_id: string | null; parent_title: string | null;
  /** The five gates, for the page as it is now and once it was played; null for an earlier version, whose gates are not kept. */
  gates: Pick<Gates, 'g1' | 'g2' | 'g3' | 'g4' | 'g5'> | null; gates_at: number | null;
  /** The open source the page stands on (opensource.ts), where it has any: the version's own list, and none for one whose list is not known. */
  open_source?: OpenSource[];
}
type Env = PageEnv & { DB: D1Database; R2: R2Bucket };

/** The caller has checked that the page is the asker's. No version given: the page as it is now. Null where it is not kept. */
export async function nodeOf(env: Env, row: Row, asker: string, version?: number): Promise<{ node: PageNode; v: Version; now: Version; picture: { type: string; body: ArrayBuffer } | null } | null> {
  const now = await current(env, row), v = version === undefined || version === now.version ? now : await versionOf(env.DB, row.id, version);
  if (!v) return null;
  const isNow = v.version === now.version;
  const [parent, gates, picture, stands] = await Promise.all([sourceFor(env.DB, row.id, asker), isNow ? gatesNow(env.DB, asker, row.id, now) : null, pictureOf(env, row, v.version), isNow ? shownTerms(env.DB, row.id).then((t) => t.openSource ?? []) : stoodOn(env.DB, row.id, v.version)]);
  return { v, now, picture, node: {
    page_id: row.id, version: v.version, handle: handleOf(row.id, v.version), current: isNow, title: v.title, at: v.at, by: v.by, via: v.via, changed: v.message,
    parent_page_id: parent?.id ?? null, parent_title: parent?.title ?? null,
    gates: gates && { g1: gates.g1, g2: gates.g2, g3: gates.g3, g4: gates.g4, g5: gates.g5 }, gates_at: gates?.at ?? null,
    ...(stands?.length ? { open_source: stands } : {}),
  } };
}

/** The gates as they stand for this html: none where it went up unplayed, or where they are older than the html before it. */
async function gatesNow(db: D1Database, asker: string, page: string, now: Version): Promise<Gates | null> {
  const [meta, un, all] = await Promise.all([metaOf(db, asker, page), db.prepare('SELECT unchecked FROM page_meta WHERE page_id = ?').bind(page).first<{ unchecked: number | null }>(), versionsOf(db, page)]);
  const before = all.find((v) => v.html !== now.html);
  return meta?.gate && un?.unchecked !== 1 && meta.gate.at >= (before?.at ?? 0) ? meta.gate : null;
}
