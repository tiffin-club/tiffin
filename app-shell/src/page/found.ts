import { foundIn, unnamed } from './loads.js';
import { nextFile, nextFiles, nextHtml } from './next.js';
import { FOUND, sourceKey } from './opensource.js';
import type { OpenSource } from './terms.js';
import { bytesOf, current, type Version } from './versions.js';

/*
 * The open source read in a page's own code (loads.ts foundIn), beside the list its maker said (opensource.ts). A list is only as whole as whoever wrote
 * it; what the page loads is there for anyone to read, so both are shown, each as what it is. In the reverse index what was read stands after what was
 * said, from FOUND on (opensource.ts), so that a project has the works that load it too; the list itself is the maker's and is not written to.
 */
const MOST = 12, HEAVY = 6_000_000;

/** Read once: what is under one address there never changes. */
async function once(at: string, read: () => Promise<{ html: string | undefined; code: (string | undefined)[] }>): Promise<OpenSource[]> {
  const kept = (globalThis as { caches?: { default?: Cache } }).caches?.default, url = `https://tiffin.club/found/1/${at}`, had = await kept?.match(url);
  if (had) return await had.json() as OpenSource[];
  const { html, code } = await read(); if (html === undefined) return [];
  const list = foundIn(html, code.filter((x): x is string => typeof x === 'string'));
  await kept?.put(url, Response.json(list, { headers: { 'cache-control': 'public, max-age=2592000' } }));
  return list;
}
const isCode = (name: string): boolean => /\.m?js$/i.test(name);

/** The page's html and its scripts by name, as they play. */
export async function codeOf(r2: R2Bucket, page: string): Promise<{ html: string | undefined; scripts: Map<string, string> }> {
  const files = `pages/${page}/assets/`; let left = HEAVY;
  const [html, { objects }] = await Promise.all([r2.get(`pages/${page}/index.html`).then((o) => o?.text()), r2.list({ prefix: files })]);
  const scripts = await Promise.all(objects.filter((o) => isCode(o.key) && (left -= o.size) >= 0).slice(0, MOST).map(async (o) => [o.key.slice(files.length), await (await r2.get(o.key))?.text() ?? ''] as const));
  return { html, scripts: new Map(scripts) };
}
/** A page as it was sent, its files by name. */
export interface Sent { html: string; assets: readonly { name: string; bytes: Uint8Array }[] }
/** The same of it, as it was sent. */
export function codeSent({ html, assets }: Sent): Awaited<ReturnType<typeof codeOf>> {
  let left = HEAVY;
  return { html, scripts: new Map(assets.filter((a) => isCode(a.name) && (left -= a.bytes.length) >= 0).slice(0, MOST).map((a) => [a.name, new TextDecoder().decode(a.bytes)] as const)) };
}
/** What they say they load; `changed`, when they last did; `had`, where they were read already. */
export const foundOf = (r2: R2Bucket, page: string, changed: number, had?: Awaited<ReturnType<typeof codeOf>>): Promise<OpenSource[]> => once(`${page}/${changed}`, async () => {
  const { html, scripts } = had ?? await codeOf(r2, page);
  return { html, code: [...scripts.values()] };
});
/** The same of a version of it. */
export const foundAt = (env: { DB: D1Database; R2: R2Bucket }, page: Parameters<typeof current>[1], v: Version): Promise<OpenSource[]> => once(`${page.id}/v${v.version}`, async () => {
  const now = await current(env, page), text = async (path: string, id: string): Promise<string | undefined> => (await bytesOf(env.R2, page.id, path, id, now))?.text();
  return { html: await text('index.html', v.html), code: await Promise.all(Object.entries(v.files).filter(([n]) => isCode(n)).slice(0, MOST).map(([n, id]) => text('assets/' + n, id))) };
});

/** The same of a change that waits: its own html and scripts, over the page's. */
export const foundNext = (r2: R2Bucket, page: string, name: string): Promise<OpenSource[]> => once(`${page}/next/${name}`, async () => ({
  html: await nextHtml(r2, page, name) ?? undefined,
  code: await Promise.all((await nextFiles(r2, page, name)).filter((f) => isCode(f.path)).slice(0, MOST).map(async (f) => (await nextFile(r2, page, name, 'assets/' + f.path))?.text())),
}));

/** Of those, the ones its list does not name already. */
export const besideList = (found: readonly OpenSource[], list: readonly OpenSource[]): OpenSource[] =>
  found.filter((f) => !list.some((x) => sourceKey(x.url) === sourceKey(f.url)) && unnamed([f.url.replace('https://', '').toLowerCase()], list).length > 0 && unnamed([f.name.toLowerCase()], list).length > 0);

/** The index has what was read, and nothing read before that is gone from the code. It is written only where that is not so already. */
export async function indexFound(db: D1Database, page: string, found: readonly OpenSource[], now = Date.now()): Promise<void> {
  const had = (await db.prepare('SELECT url, name, pos FROM page_open_sources WHERE page_id = ?').bind(page).all<{ url: string; name: string; pos: number }>()).results;
  const was = had.filter((h) => h.pos >= FOUND).map((h) => h.url).sort(), is = besideList(found, had.filter((h) => h.pos < FOUND));
  if (JSON.stringify(was) === JSON.stringify(is.map((f) => sourceKey(f.url)).sort())) return;
  await db.batch([db.prepare('DELETE FROM page_open_sources WHERE page_id = ? AND pos >= ?').bind(page, FOUND),
    ...is.map((f, i) => db.prepare('INSERT OR IGNORE INTO page_open_sources (page_id, url, name, license, pos, at) VALUES (?, ?, ?, ?, ?, ?)').bind(page, sourceKey(f.url), f.name, f.license ?? null, FOUND + i, now))]);
}
