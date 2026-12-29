import { changeRow, type Change } from './changes.js';

/*
 * A page's versions (owner 2026-12-21). Every change to a page (put up, updated, new data,
 * restored) is a version: who made it, how, a line on what changed, and its files named by content. A page's files live
 * where they always have (pages/{id}/), as the current version has them; the bytes of a file about to be overwritten are
 * kept first, once, at vers/{id}/{content id}. So a page that never changes costs nothing more, and a file the same in ten
 * versions is kept once. Every version stays as long as its page does (owner 2026-12-27): only erasing the page takes them.
 * A content id is the file's SHA-256, or `e:` and its R2 etag where tiffin never held its bytes
 * (a file streamed in, a page older than its history).
 */

export type Via = 'mcp' | 'http' | 'app' | 'system';
export type Files = Record<string, string>;
export interface Version {
  version: number; title: string; subtitle: string | null; cover: string | null; color: string;
  html: string; sent: string | null; data: string | null; files: Files;
  by: string; via: Via; message: string | null; at: number;
  /** Marked by its maker. */ kept: boolean; /** tiffin's picture of the page as it then was, by content; '' where none could be shot. */ shot: string | null;
  /** The model that made it, and its level, as its agent said (meta.ts). */ model?: string; thinking?: string;
}
/** What a version is made of: the page as it now stands, and who changed it. */
export type Next = Omit<Version, 'version' | 'at' | 'kept' | 'shot' | 'model' | 'thinking'>;

type Row = { version: number; title: string; subtitle: string | null; cover: string | null; color: string; html_sha: string; sent_sha: string | null; data_sha: string | null; files: string; by: string; via: Via; message: string | null; at: number; kept: number; shot: string | null; model?: string | null; thinking?: string | null };
const COLS = 'version, title, subtitle, cover, color, html_sha, sent_sha, data_sha, files, by, via, message, at, kept, shot, model, thinking';
const fromRow = (r: Row): Version => ({ version: r.version, title: r.title, subtitle: r.subtitle, cover: r.cover, color: r.color, html: r.html_sha, sent: r.sent_sha, data: r.data_sha, files: JSON.parse(r.files) as Files, by: r.by, via: r.via, message: r.message, at: r.at, kept: r.kept === 1, shot: r.shot, ...(r.model ? { model: r.model, ...(r.thinking ? { thinking: r.thinking } : {}) } : {}) });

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

/** A version of the same html, brought back or with other data, is still that model's work until another says it is theirs (meta.ts). */
const same = (col: 'model' | 'thinking'): string => `SELECT s.${col} FROM page_versions s WHERE s.page_id = ?1 AND s.html_sha = ?6 AND s.model IS NOT NULL ORDER BY s.version DESC LIMIT 1`;
/** The open source the page stands on (terms.ts): a new version stands on the same, until its maker says another list of it. A Lounge copy's is its original's. */
const STANDS = "COALESCE((SELECT t.open_source FROM page_terms t WHERE t.page_id = COALESCE((SELECT p.copy_of FROM pages p WHERE p.id = ?1), ?1)), '[]')";
/** Keeps the page as it now stands as its next version, with the change that made it (changes.ts), both or neither. */
export async function record(db: D1Database, page: string, v: Next, at = Date.now(), change?: Omit<Change, 'at' | 'by'>): Promise<{ version: number; change: number | null }> {
  // One from before its list was kept with it is given it as the next takes its place.
  const stood = db.prepare(`UPDATE page_versions SET open_source = ${STANDS} WHERE page_id = ?1 AND open_source IS NULL AND version = (SELECT MAX(version) FROM page_versions WHERE page_id = ?1)`).bind(page);
  const made = db.prepare(`INSERT INTO page_versions (page_id, version, title, subtitle, cover, color, html_sha, sent_sha, data_sha, files, by, via, message, at, model, thinking, open_source)
    SELECT ?1, COALESCE(MAX(version), 0) + 1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, (${same('model')}), (${same('thinking')}), ${STANDS} FROM page_versions WHERE page_id = ?1 RETURNING version`)
    .bind(page, v.title, v.subtitle, v.cover, v.color, v.html, v.sent, v.data, JSON.stringify(v.files), v.by, v.via, v.message, at);
  const [, r, c] = await db.batch<{ version?: number; id?: number }>([stood, made, ...(change ? [changeRow(db, page, { ...change, at, by: v.by }, true)] : [])]);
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

/** Keeps a picture tiffin shot of a page with every version of the html it was shot of that has none yet. */
export async function keepShot(env: { DB: D1Database; R2: R2Bucket }, page: string, html: string, bytes: ArrayBuffer | Uint8Array): Promise<void> {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), id = await shaOf(b);
  await env.R2.put(blob(page, id), b, { httpMetadata: { contentType: 'image/jpeg' } });
  await env.DB.prepare('UPDATE page_versions SET shot = ? WHERE page_id = ? AND html_sha = ? AND shot IS NULL').bind(id, page, html).run();
}

/** Its maker marks a version, or takes the mark off; false where the page has no such version. */
export const keepVersion = async (db: D1Database, page: string, version: number, on: boolean): Promise<boolean> =>
  !!(await db.prepare('UPDATE page_versions SET kept = ? WHERE page_id = ? AND version = ? RETURNING version').bind(on ? 1 : 0, page, version).first());
