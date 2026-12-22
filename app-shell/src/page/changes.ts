/*
 * A page's changes (owner 2026-12-22): every change a person can see is one row in page_changes, in order, with the one
 * line a shelf shows for it. A version (versions.ts) is what can be brought back whole; a change is what happened, so a
 * pipe that refills a page's data makes a change and no version. The row is written beside the change it tells of, and
 * its place is the page's own, whichever Worker wrote it (staging's clock keeps the pages on Hermes).
 */
export type ChangeVia = 'publish' | 'update' | 'data' | 'pipe' | 'restore' | 'system';
export interface Change { at: number; by: string; via: ChangeVia; line: string; dataSha?: string | null; keys?: string[]; moved?: Moved[] }
/** A change as its page's owner reads it. */
export interface ChangeRow { id: number; at: number; by: string; via: ChangeVia; version: number | null; data_sha: string | null; line: string; keys: string[] | null; moved: Moved[] | null }
/** A plain value of a page's data that a change moved: its name there, what it was and what it is; null where there was none. */
export type Plain = string | number | boolean;
export type Moved = [name: string, was: Plain | null, now: Plain | null];

export const LINE_MAX = 200, KEYS_MAX = 20, MOVED_MAX = 3, CHANGES_PER_READ = 100;
/** How long a page's changes are kept: its last 200, none older than 90 days, and always its newest. */
export const CHANGES_KEPT = 200, CHANGES_DAYS = 90;
/** Rows one tick takes out, so a tick stays small. */
const CHANGES_PURGE = 2000;

const cut = (s: string, n: number): string => { const c = [...s]; return c.length > n ? c.slice(0, n - 1).join('') + '…' : s; };
/** One line, no control characters, at most LINE_MAX code points, never empty. */
export const oneLine = (s: string): string => cut(s.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').trim(), LINE_MAX) || '변경';

const named = (what: string, keys: string[]): string => (keys.length ? `${what} — ${keys.slice(0, 3).join(', ')}` : what);
/** The words of a change nobody described, all in one place. */
export const LINES = {
  publish: (title: string): string => `처음 올라감 — ${cut(title, 80)}`,
  update: (version: number | null): string => (version ? `내용 수정 — 판 ${version}` : '내용 수정'),
  data: (keys: string[]): string => named('데이터 수정', keys),
  pipe: (keys: string[]): string => named('자동 갱신', keys),
  back: (version: number): string => `판 ${version}로 되돌림`,
  dataBack: '데이터 되돌림',
  system: 'tiffin이 다듬음',
} as const;

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const at = (v: unknown, path: string): unknown => path.split('.').reduce<unknown>((x, k) => (Array.isArray(x) ? x[Number(k)] : isObject(x) && Object.hasOwn(x, k) ? x[k] : undefined), v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** What differs between two of a page's data: of the paths given, or else its top-level keys. */
export function keysOf(was: unknown, now: unknown, paths?: string[]): string[] {
  const all = paths ?? [...new Set([...Object.keys(isObject(now) ? now : {}), ...Object.keys(isObject(was) ? was : {})])];
  return all.filter((p) => (paths ? !same(at(was, p), at(now, p)) : !same(isObject(was) ? was[p] : undefined, isObject(now) ? now[p] : undefined))).slice(0, KEYS_MAX);
}

/** The first plain values that differ between two of a page's data, of the paths given or of all of it. A list's items go by the list's own name. */
export function movedOf(was: unknown, now: unknown, paths?: string[]): Moved[] {
  const out: Moved[] = [];
  const plain = (v: unknown): Plain | null | undefined => (v === null || v === undefined ? null : typeof v === 'string' ? cut(v.trim(), 60) : typeof v === 'number' || typeof v === 'boolean' ? v : undefined);
  const walk = (a: unknown, b: unknown, name: string): void => {
    if (out.length >= MOVED_MAX || same(a, b)) return;
    const x = plain(a), y = plain(b);
    if (x !== undefined && y !== undefined) { if (name && x !== y) out.push([name, x, y]); return; }
    const o = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? v as Record<string, unknown> : {}), from = o(a), to = o(b);
    for (const k of new Set([...Object.keys(to), ...Object.keys(from)])) walk(Object.hasOwn(from, k) ? from[k] : undefined, Object.hasOwn(to, k) ? to[k] : undefined, /^\d+$/.test(k) ? name : k);
  };
  if (paths) for (const p of paths) walk(at(was, p), at(now, p), p.split('.').filter((k) => !/^\d+$/.test(k)).at(-1) ?? '');
  else walk(was, now, '');
  return out;
}

/** Who made it, as a change names them: the journal's worker is tiffin's own. */
const whoOf = (by: string): string => (by === 'worker' ? 'tiffin' : by);
/** The row, to be written in the same batch as what it tells of. `versioned`: it made the page's newest version. */
export const changeRow = (db: D1Database, page: string, c: Change, versioned = false): D1PreparedStatement =>
  db.prepare(`INSERT INTO page_changes (page_id, place, at, by, via, version, data_sha, line, keys, moved)
    SELECT p.id, p.place, ?2, ?3, ?4, ${versioned ? '(SELECT MAX(version) FROM page_versions WHERE page_id = p.id)' : 'NULL'}, ?5, ?6, ?7, ?8 FROM pages p WHERE p.id = ?1 RETURNING id`)
    .bind(page, c.at, whoOf(c.by), c.via, c.dataSha ?? null, oneLine(c.line), c.keys?.length ? JSON.stringify(c.keys.slice(0, KEYS_MAX)) : null, c.moved?.length ? JSON.stringify(c.moved) : null);

/** Writes a change that made no version, and gives its id. */
export async function noted(db: D1Database, page: string, c: Change): Promise<number | null> {
  return (await changeRow(db, page, c).first<{ id: number }>())?.id ?? null;
}

/** A page's changes newer than `after`, newest first. */
export async function changesOf(db: D1Database, page: string, after = 0, limit = CHANGES_PER_READ): Promise<ChangeRow[]> {
  const { results } = await db.prepare('SELECT id, at, by, via, version, data_sha, line, keys, moved FROM page_changes WHERE page_id = ? AND id > ? ORDER BY id DESC LIMIT ?')
    .bind(page, after, Math.min(CHANGES_PER_READ, Math.max(1, limit))).all<Omit<ChangeRow, 'keys' | 'moved'> & { keys: string | null; moved: string | null }>();
  return results.map((r) => ({ ...r, keys: r.keys ? JSON.parse(r.keys) as string[] : null, moved: r.moved ? JSON.parse(r.moved) as Moved[] : null }));
}

/** The change that made each of a page's versions; a version from before changes were kept has none. */
export async function changeOfVersions(db: D1Database, page: string): Promise<Map<number, number>> {
  const { results } = await db.prepare('SELECT version, MAX(id) AS id FROM page_changes WHERE page_id = ? AND version IS NOT NULL GROUP BY version').bind(page).all<{ version: number; id: number }>();
  return new Map(results.map((r) => [r.version, r.id]));
}

/** The clock's tick (versions.ts purgeVersions): what is past its keeping goes. */
export async function purgeChanges(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare(`DELETE FROM page_changes WHERE id IN (SELECT id FROM (SELECT id, at, ROW_NUMBER() OVER (PARTITION BY page_id ORDER BY id DESC) AS n FROM page_changes) WHERE n > ?1 OR (n > 1 AND at < ?2) LIMIT ?3)`)
    .bind(CHANGES_KEPT, now - CHANGES_DAYS * 86_400_000, CHANGES_PURGE).run();
}
