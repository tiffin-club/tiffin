import { changeRow, purgeChanges, type Change } from './changes.js';
import { VERSIONS_DAYS, VERSIONS_KEPT, VERSIONS_PURGE_PAGES } from './limits.js';

/*
 * A page's versions (owner 2026-12-21). Every change to a page (put up, updated, new data,
 * restored) is a version: who made it, how, a line on what changed, and its files named by content. A page's files live
 * where they always have (pages/{id}/), as the current version has them; the bytes of a file about to be overwritten are
 * kept first, once, at vers/{id}/{content id}. So a page that never changes costs nothing more, and a file the same in ten
 * versions is kept once. A content id is the file's SHA-256, or `e:` and its R2 etag where tiffin never held its bytes
 * (a file streamed in, a page older than its history).
 */

export type Via = 'mcp' | 'http' | 'app' | 'system';
export type Files = Record<string, string>;
export interface Version {
  version: number; title: string; subtitle: string | null; cover: string | null; color: string;
  html: string; sent: string | null; data: string | null; files: Files;
  by: string; via: Via; message: string | null; at: number;
  /** Its maker keeps it past the clock. */ kept: boolean; /** tiffin's picture of the page as it then was, by content; '' where none could be shot. */ shot: string | null;
}
/** What a version is made of: the page as it now stands, and who changed it. */
export type Next = Omit<Version, 'version' | 'at' | 'kept' | 'shot'>;

type Row = { version: number; title: string; subtitle: string | null; cover: string | null; color: string; html_sha: string; sent_sha: string | null; data_sha: string | null; files: string; by: string; via: Via; message: string | null; at: number; kept: number; shot: string | null };
const COLS = 'version, title, subtitle, cover, color, html_sha, sent_sha, data_sha, files, by, via, message, at, kept, shot';
const fromRow = (r: Row): Version => ({ version: r.version, title: r.title, subtitle: r.subtitle, cover: r.cover, color: r.color, html: r.html_sha, sent: r.sent_sha, data: r.data_sha, files: JSON.parse(r.files) as Files, by: r.by, via: r.via, message: r.message, at: r.at, kept: r.kept === 1, shot: r.shot });

export const shaOf = async (b: Uint8Array | string): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof b === 'string' ? new TextEncoder().encode(b) : b)), (x) => x.toString(16).padStart(2, '0')).join('');

/** How a change came: a connected app or Hermes over MCP, the person in the app, tiffin itself. */
export const viaOf = (by: string): Via => (by.startsWith('app:') || by === 'hermes' ? 'mcp' : by === 'person' ? 'http' : by === 'tiffin' ? 'system' : 'app');

const blob = (page: string, id: string): string => `vers/${page}/${id}`;
const file = (page: string, path: string): string => `pages/${page}/${path}`;

export async function latest(db: D1Database, page: string): Promise<Version | null> {
  const r = await db.prepare(`SELECT ${COLS} FROM page_versions WHERE page_id = ? ORDER BY version DESC LIMIT 1`).bind(page).first<Row>();
  return r ? fromRow(r) : null;
}
/** Files by content in ten hex, another only when a file is another; null for none. */
export async function stampOf(files: Files): Promise<string | null> {
  const named = Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1));
  return named.length ? (await shaOf(JSON.stringify(named))).slice(0, 10) : null;
}
/** The stamp of a page's files as they are now, carried by its base (link.ts filesAt). Null too for a page older than its versions, until its next change. */
export const filesStamp = async (db: D1Database, page: string): Promise<string | null> => stampOf((await latest(db, page))?.files ?? {});
export async function versionOf(db: D1Database, page: string, version: number): Promise<Version | null> {
  const r = await db.prepare(`SELECT ${COLS} FROM page_versions WHERE page_id = ? AND version = ?`).bind(page, version).first<Row>();
  return r ? fromRow(r) : null;
}
/** Newest first. */
export async function versionsOf(db: D1Database, page: string): Promise<Version[]> {
  return ((await db.prepare(`SELECT ${COLS} FROM page_versions WHERE page_id = ? ORDER BY version DESC`).bind(page).all<Row>()).results ?? []).map(fromRow);
}

/** Keeps the page as it now stands as its next version, with the change that made it (changes.ts), both or neither. */
export async function record(db: D1Database, page: string, v: Next, at = Date.now(), change?: Omit<Change, 'at' | 'by'>): Promise<{ version: number; change: number | null }> {
  const made = db.prepare(`INSERT INTO page_versions (page_id, version, title, subtitle, cover, color, html_sha, sent_sha, data_sha, files, by, via, message, at)
    SELECT ?1, COALESCE(MAX(version), 0) + 1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13 FROM page_versions WHERE page_id = ?1 RETURNING version`)
    .bind(page, v.title, v.subtitle, v.cover, v.color, v.html, v.sent, v.data, JSON.stringify(v.files), v.by, v.via, v.message, at);
  const [r, c] = await db.batch<{ version?: number; id?: number }>([made, ...(change ? [changeRow(db, page, { ...change, at, by: v.by }, true)] : [])]);
  return { version: r?.results?.[0]?.version ?? 0, change: c?.results?.[0]?.id ?? null };
}

const idOf = async (r2: R2Bucket, key: string, o: { etag?: string }): Promise<string> => {
  if (o.etag) return 'e:' + o.etag;
  const got = await r2.get(key);
  return shaOf(new Uint8Array(got ? await got.arrayBuffer() : new ArrayBuffer(0)));
};

/**
 * The version a page made before its history began has: read from what is in R2 now, by etag, and kept as version 1.
 * Every writer asks for the page's latest version through here, before it writes.
 */
export async function current(env: { DB: D1Database; R2: R2Bucket }, page: { id: string; title: string; subtitle: string | null; cover: string | null; color: string; updated_at: number }): Promise<Version> {
  const was = await latest(env.DB, page.id);
  if (was) return was;
  const files: Files = {};
  let html = '', sent: string | null = null;
  for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `pages/${page.id}/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects as { key: string; etag?: string }[]) {
      const path = o.key.slice(`pages/${page.id}/`.length);
      if (path === 'index.html') html = await idOf(env.R2, o.key, o);
      else if (path === 'sent.html') sent = await idOf(env.R2, o.key, o);
      else if (path.startsWith('assets/')) files[path.slice(7)] = await idOf(env.R2, o.key, o);
    }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  const data = (await env.DB.prepare('SELECT sha FROM page_revisions WHERE page_id = ? ORDER BY at DESC, id DESC LIMIT 1').bind(page.id).first<{ sha: string }>())?.sha ?? null;
  const v: Next = { title: page.title, subtitle: page.subtitle, cover: page.cover, color: page.color, html, sent, data, files, by: 'tiffin', via: 'system', message: null };
  await record(env.DB, page.id, v, page.updated_at);
  return { ...v, version: 1, at: page.updated_at, kept: false, shot: null };
}

/** Before pages/{page}/{path} is overwritten or removed: its bytes, named `id` by the current version, are kept once. */
export async function keepBefore(r2: R2Bucket, page: string, path: string, id: string | null | undefined): Promise<void> {
  if (!id) return;
  const k = blob(page, id);
  if (r2.head ? await r2.head(k) : await r2.get(k)) return;
  const o = await r2.get(file(page, path));
  if (o) await r2.put(k, await o.arrayBuffer(), { httpMetadata: o.httpMetadata });
}

/** The bytes a version names at `path`: where the page has them now, or kept at vers/. */
export async function bytesOf(r2: R2Bucket, page: string, path: string, id: string, now: Version): Promise<R2ObjectBody | null> {
  const here = path === 'index.html' ? now.html : path === 'sent.html' ? now.sent : now.files[path.slice(7)];
  if (here === id) { const o = await r2.get(file(page, path)); if (o) return o; }
  const kept = await r2.get(blob(page, id));
  if (kept) return kept;
  // A file the current version does not name (left by a restore) may still stand at its path, as it was.
  const there = here === undefined ? await r2.get(file(page, path)) : null;
  if (there) {
    const bytes = new Uint8Array(await there.arrayBuffer());
    if ((id.startsWith('e:') ? 'e:' + there.etag : await shaOf(bytes)) === id) return { ...there, arrayBuffer: async () => bytes.slice().buffer } as R2ObjectBody;
  }
  // The same bytes may stand at another of the page's paths now.
  const asset = Object.entries(now.files).find(([, s]) => s === id)?.[0];
  const at = now.html === id ? 'index.html' : now.sent === id ? 'sent.html' : asset ? 'assets/' + asset : null;
  return at ? r2.get(file(page, at)) : null;
}

/** Every content id a set of versions names. */
const named = (vs: Version[]): Set<string> => new Set(vs.flatMap((v) => [v.html, v.sent, v.shot, ...Object.values(v.files)].filter((x): x is string => Boolean(x))));

/** Keeps a picture tiffin shot of a page with every version of the html it was shot of that has none yet. */
export async function keepShot(env: { DB: D1Database; R2: R2Bucket }, page: string, html: string, bytes: ArrayBuffer | Uint8Array): Promise<void> {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), id = await shaOf(b);
  await env.R2.put(blob(page, id), b, { httpMetadata: { contentType: 'image/jpeg' } });
  await env.DB.prepare('UPDATE page_versions SET shot = ? WHERE page_id = ? AND html_sha = ? AND shot IS NULL').bind(id, page, html).run();
}

/** Its maker keeps a version past the clock, or lets it go as the others do; false where the page has no such version. */
export const keepVersion = async (db: D1Database, page: string, version: number, on: boolean): Promise<boolean> =>
  !!(await db.prepare('UPDATE page_versions SET kept = ? WHERE page_id = ? AND version = ? RETURNING version').bind(on ? 1 : 0, page, version).first());

/**
 * The clock's tick: a page keeps its last VERSIONS_KEPT versions, none older than VERSIONS_DAYS, and always its current
 * one, its first (the oldest there is) and those its maker keeps; the bytes kept for the rest go, unless a version that stays names them. A few pages a tick.
 */
export async function purgeVersions(env: { DB: D1Database; R2: R2Bucket }, now = Date.now()): Promise<{ page: string; dropped: number }[]> {
  await purgeChanges(env.DB, now);
  const before = now - VERSIONS_DAYS * 86_400_000;
  const pages = ((await env.DB.prepare(`SELECT DISTINCT page_id FROM (SELECT page_id, at, kept, ROW_NUMBER() OVER (PARTITION BY page_id ORDER BY version DESC) AS n, ROW_NUMBER() OVER (PARTITION BY page_id ORDER BY version) AS up FROM page_versions)
    WHERE n > 1 AND up > 1 AND kept = 0 AND (n > ?1 OR at < ?2) LIMIT ?3`)
    .bind(VERSIONS_KEPT, before, VERSIONS_PURGE_PAGES).all<{ page_id: string }>()).results ?? []).map((r) => r.page_id);
  const out: { page: string; dropped: number }[] = [];
  for (const page of pages) {
    const all = await versionsOf(env.DB, page);
    const stay = all.filter((v, i) => i === 0 || i === all.length - 1 || v.kept || (i < VERSIONS_KEPT && v.at >= before));
    const go = all.filter((v) => !stay.includes(v));
    if (!go.length) continue;
    await env.DB.prepare(`DELETE FROM page_versions WHERE page_id = ? AND version IN (${go.map(() => '?').join(',')})`).bind(page, ...go.map((v) => v.version)).run();
    const keep = named(stay);
    for (let cursor: string | undefined, more = true; more;) {
      const l = await env.R2.list({ prefix: `vers/${page}/`, ...(cursor ? { cursor } : {}) });
      const drop = l.objects.map((o) => o.key).filter((k) => !keep.has(k.slice(`vers/${page}/`.length)));
      if (drop.length) await env.R2.delete(drop);
      more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
    }
    out.push({ page, dropped: go.length });
  }
  return out;
}
