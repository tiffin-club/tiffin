import { MARKUP } from './bundle.js';
import { privateFaults, privateKind } from '../make/private.js';

/**
 * Datasets are hidden (owner 12-21, the review's item 8: "데이터셋 숨김"): nobody used them on staging. Their tools are not
 * listed or answered, publish_page takes no `datasets`, and no page is handed window.__TIFFIN_DATASETS__, until a
 * Worker sets DATASETS = "on" (wrangler.toml). The tables and the code stay, so turning it on brings it all back.
 */
export const datasetsOn = (env: object): boolean => (env as { DATASETS?: string }).DATASETS === 'on';
/** The MCP tools that read and write datasets, hidden while datasets are off. */
export const DATASET_TOOLS = ['list_datasets', 'get_dataset', 'create_dataset', 'write_dataset_rows', 'delete_dataset'];

/*
 * Datasets (owner 2026-12-21): a person's named table of rows, kept outside any page, that several of
 * their pages read. A page names the datasets it reads (pages.datasets, given with publish_page or update_page) and gets
 * them in window.__TIFFIN_DATASETS__ from its first frame, read-only: { name: { row key: value } }.
 *
 * - Only the person's agents write rows (MCP); nobody who plays a page writes to a dataset.
 * - A name is looked up among the page owner's own datasets of the page's place: a page never reads another person's.
 * - private: only the owner, playing the page, gets it; link: whoever may play the page gets it. Any other caller of a
 *   name gets null, the same null as for a name that does not exist.
 * - A write that would take a dataset past what a page is ever handed (DATASET_CHARS) is refused, never cut at play:
 *   what was written is what the page reads. Past PLAY_CHARS together, a page's later datasets arrive as null.
 * - No SQL, joins or sums are offered: rows by key, and nothing else. No model is called here.
 */

/** How many datasets a person keeps in one place. */
export const DATASETS_A_PERSON = 20;
/** How many rows one dataset holds. */
export const DATASET_ROWS = 2000;
/** The longest a row's JSON may be, in characters. */
export const ROW_CHARS = 64 * 1024;
/** The most a dataset's rows may be together, in characters of JSON: what one page is handed at most. */
export const DATASET_CHARS = 250 * 1024;
/** The most a page is handed of all the datasets it names together. */
export const PLAY_CHARS = 250 * 1024;
/** How many datasets one page may name. */
export const PAGE_DATASETS = 4;
/** How many rows one write changes, and one read returns. */
export const ROWS_A_CALL = 200;
const KEY_CHARS = 200;
const NAME = /^[a-z0-9][a-z0-9_-]{0,39}$/;

export interface DataEnv { DB: D1Database; PLACE?: string; DATASET_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }
export type Visibility = 'private' | 'link';
export interface Dataset { name: string; visibility: Visibility; rows: number; chars: number; updated_at: number }

const placeOf = (env: { PLACE?: string }): string => env.PLACE ?? '';
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const stringsOf = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(stringsOf) : plain(v) ? Object.values(v).flatMap(stringsOf) : [];
const idOf = (): string => 'ds_' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('');
const find = (env: DataEnv, person: string, name: string) =>
  env.DB.prepare('SELECT id, visibility, row_count, bytes, updated_at FROM datasets WHERE person_id = ? AND place = ? AND name = ?').bind(person, placeOf(env), name)
    .first<{ id: string; visibility: Visibility; row_count: number; bytes: number; updated_at: number }>();

/** The names a page reads, as publish_page and update_page take them: undefined left as is, [] for none. */
export function bindingOf(v: unknown): string[] | undefined | { error: 'BAD_DATASETS' } {
  if (v === undefined) return undefined;
  if (v === null) return [];
  if (!Array.isArray(v) || v.length > PAGE_DATASETS || v.some((n) => typeof n !== 'string' || !NAME.test(n)) || new Set(v).size !== v.length) return { error: 'BAD_DATASETS' };
  return v as string[];
}

/** The person's datasets in this place, by name. */
export async function listDatasets(env: DataEnv, person: string): Promise<Dataset[]> {
  return (await env.DB.prepare('SELECT name, visibility, row_count, bytes, updated_at FROM datasets WHERE person_id = ? AND place = ? ORDER BY name').bind(person, placeOf(env))
    .all<{ name: string; visibility: Visibility; row_count: number; bytes: number; updated_at: number }>()).results.map((d) => ({ name: d.name, visibility: d.visibility, rows: d.row_count, chars: d.bytes, updated_at: d.updated_at }));
}

/** Makes a dataset, or sets the visibility of the one of that name. */
export async function createDataset(env: DataEnv, person: string, name: unknown, visibility: unknown, now = Date.now()): Promise<{ name: string; visibility: Visibility; created: boolean } | { error: 'BAD_NAME' | 'BAD_VISIBILITY' | 'DATASET_LIMIT' }> {
  if (typeof name !== 'string' || !NAME.test(name)) return { error: 'BAD_NAME' };
  if (visibility !== undefined && visibility !== 'private' && visibility !== 'link') return { error: 'BAD_VISIBILITY' };
  const was = await find(env, person, name);
  if (was) {
    if (visibility !== undefined && visibility !== was.visibility) await env.DB.prepare('UPDATE datasets SET visibility = ?, updated_at = ? WHERE id = ?').bind(visibility, now, was.id).run();
    return { name, visibility: (visibility as Visibility | undefined) ?? was.visibility, created: false };
  }
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM datasets WHERE person_id = ? AND place = ?').bind(person, placeOf(env)).first<{ n: number }>())!.n;
  if (n >= DATASETS_A_PERSON) return { error: 'DATASET_LIMIT' };
  const v: Visibility = visibility === 'link' ? 'link' : 'private';
  await env.DB.prepare('INSERT INTO datasets (id, person_id, place, name, visibility, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(idOf(), person, placeOf(env), name, v, now, now).run();
  return { name, visibility: v, created: true };
}

/** Up to ROWS_A_CALL rows of one of the person's datasets, by key, after the key given. */
export async function readDataset(env: DataEnv, person: string, name: unknown, after: unknown): Promise<(Dataset & { list: { key: string; value: unknown }[]; next?: string }) | { error: 'NO_DATASET' }> {
  const d = typeof name === 'string' ? await find(env, person, name) : null;
  if (!d) return { error: 'NO_DATASET' };
  const rows = (await env.DB.prepare('SELECT row_key, data_json FROM dataset_rows WHERE dataset_id = ? AND row_key > ? ORDER BY row_key LIMIT ?').bind(d.id, typeof after === 'string' ? after : '', ROWS_A_CALL + 1)
    .all<{ row_key: string; data_json: string }>()).results;
  const list = rows.slice(0, ROWS_A_CALL).map((r) => ({ key: r.row_key, value: JSON.parse(r.data_json) as unknown }));
  return { name: name as string, visibility: d.visibility, rows: d.row_count, chars: d.bytes, updated_at: d.updated_at, list, ...(rows.length > ROWS_A_CALL ? { next: list[list.length - 1]!.key } : {}) };
}

export type WriteError = 'NO_DATASET' | 'BAD_ROWS' | 'ROW_TOO_BIG' | 'DATASET_FULL' | 'DATASET_TOO_BIG' | 'MARKUP' | 'PRIVATE' | 'WRITE_LIMIT';
/**
 * Writes rows by key, in one transaction: a value puts the row, null takes it out. Refused whole when one row is too big,
 * holds markup, or the dataset would pass its rows or its size.
 */
export async function writeRows(env: DataEnv, person: string, name: unknown, rows: unknown, by: string, now = Date.now()): Promise<{ rows: number; chars: number; put: number; removed: number } | { error: WriteError }> {
  const d = typeof name === 'string' ? await find(env, person, name) : null;
  if (!d) return { error: 'NO_DATASET' };
  if (!plain(rows)) return { error: 'BAD_ROWS' };
  const keys = Object.keys(rows);
  if (!keys.length || keys.length > ROWS_A_CALL || keys.some((k) => !k || k.length > KEY_CHARS)) return { error: 'BAD_ROWS' };
  const put = new Map<string, string>(), gone: string[] = [];
  for (const k of keys) {
    const v = rows[k];
    if (v === null) { gone.push(k); continue; }
    const json = JSON.stringify(v);
    if (json === undefined) return { error: 'BAD_ROWS' };
    if (json.length > ROW_CHARS) return { error: 'ROW_TOO_BIG' };
    // A page draws its data as text: markup in a row would make it something else (as page data, bundle.ts markupFaults).
    if (stringsOf(v).some((t) => MARKUP.test(t))) return { error: 'MARKUP' };
    if (privateKind(k) || privateFaults(v).length) return { error: 'PRIVATE' };
    put.set(k, json);
  }
  if (env.DATASET_LIMIT && !(await env.DATASET_LIMIT.limit({ key: person })).success) return { error: 'WRITE_LIMIT' };
  const have = new Map((await env.DB.prepare('SELECT row_key, length(data_json) AS n FROM dataset_rows WHERE dataset_id = ?').bind(d.id).all<{ row_key: string; n: number }>()).results.map((r) => [r.row_key, r.n]));
  let count = have.size, chars = [...have.values()].reduce((a, b) => a + b, 0);
  for (const [k, json] of put) { chars += json.length - (have.get(k) ?? 0); if (!have.has(k)) count++; }
  for (const k of gone) if (have.has(k)) { chars -= have.get(k)!; count--; }
  if (count > DATASET_ROWS) return { error: 'DATASET_FULL' };
  if (chars > DATASET_CHARS) return { error: 'DATASET_TOO_BIG' };
  await env.DB.batch([
    ...[...put].map(([k, json]) => env.DB.prepare('INSERT INTO dataset_rows (dataset_id, row_key, data_json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (dataset_id, row_key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at').bind(d.id, k, json, now)),
    ...gone.map((k) => env.DB.prepare('DELETE FROM dataset_rows WHERE dataset_id = ? AND row_key = ?').bind(d.id, k)),
    // Counted from the rows themselves, so two writes at once never leave the counts wrong.
    env.DB.prepare('UPDATE datasets SET row_count = (SELECT COUNT(*) FROM dataset_rows WHERE dataset_id = ?1), bytes = (SELECT COALESCE(SUM(length(data_json)), 0) FROM dataset_rows WHERE dataset_id = ?1), updated_at = ?2, updated_by = ?3 WHERE id = ?1').bind(d.id, now, by),
  ]);
  return { rows: count, chars, put: put.size, removed: gone.filter((k) => have.has(k)).length };
}

/** Takes one of the person's datasets away, rows and all. A page that named it reads null from then on. */
export async function dropDataset(env: DataEnv, person: string, name: unknown): Promise<boolean> {
  const d = typeof name === 'string' ? await find(env, person, name) : null;
  if (!d) return false;
  await env.DB.batch([env.DB.prepare('DELETE FROM dataset_rows WHERE dataset_id = ?').bind(d.id), env.DB.prepare('DELETE FROM datasets WHERE id = ?').bind(d.id)]);
  return true;
}

/**
 * What a page that names these datasets is handed as it plays: each name, in the order the page gave, to its rows by key,
 * or null where the viewer may not have it, it does not exist, or it would pass PLAY_CHARS with the ones before it.
 */
export async function datasetsFor(db: D1Database, owner: string, place: string, names: string[], viewer: string | null): Promise<Record<string, Record<string, unknown> | null>> {
  const rows = (await db.prepare(`SELECT d.name, d.bytes, r.row_key, r.data_json FROM datasets d LEFT JOIN dataset_rows r ON r.dataset_id = d.id
      WHERE d.person_id = ? AND d.place = ? AND d.name IN (${names.map(() => '?').join(', ')}) AND (d.visibility = 'link' OR d.person_id = ?) ORDER BY d.name, r.row_key`)
    .bind(owner, place, ...names, viewer ?? '').all<{ name: string; bytes: number; row_key: string | null; data_json: string | null }>()).results;
  const sets = new Map<string, { chars: number; rows: Record<string, unknown> }>();
  for (const r of rows) {
    const s = sets.get(r.name) ?? { chars: r.bytes, rows: {} };
    if (r.row_key !== null) s.rows[r.row_key] = JSON.parse(r.data_json!) as unknown;
    sets.set(r.name, s);
  }
  let left = PLAY_CHARS;
  return Object.fromEntries(names.map((n) => {
    const s = sets.get(n);
    if (!s || s.chars > left) return [n, null];
    left -= s.chars;
    return [n, s.rows];
  }));
}
