import type { OpenSource } from './terms.js';

/*
 * The open source a page stands on (owner 2026-12-28): its list is JSON in page_terms.open_source (terms.ts), said in
 * the page's Details. The same list, one row a project by its address in lower case, is in page_open_sources: a page
 * is found by what it is built with (the reverse index: SELECT page_id FROM page_open_sources WHERE url = ?), whatever
 * its maker called the project. And a spin-off keeps the list of the page it came from: what its own says is merged by
 * address, the address said again updating its place and a new one joining the end.
 */

/** The address a project is known by in page_open_sources: its url in lower case. */
export const sourceKey = (url: string): string => url.toLowerCase();

/** Whether a page stands on the list of another: a spin-off, made from a page (pages.remixed_from). */
export const isSpinOff = async (db: D1Database, page: string): Promise<boolean> =>
  Boolean((await db.prepare('SELECT remixed_from FROM pages WHERE id = ?').bind(page).first<{ remixed_from: string | null }>())?.remixed_from);

/** The list of a spin-off: the list of the page it came from (base) under its own; an address in both is its own. */
export function mergeOpenSource(base: readonly OpenSource[], own: readonly OpenSource[]): OpenSource[] {
  const out = base.map((x) => ({ ...x }));
  for (const s of own) {
    const i = out.findIndex((x) => sourceKey(x.url) === sourceKey(s.url));
    if (i >= 0) out[i] = { ...s }; else out.push({ ...s });
  }
  return out;
}

/** The rows the reverse index reads: one a project, by its address in lower case, for every page that stands on it. */
export async function indexOpenSource(db: D1Database, page: string, list: readonly OpenSource[], now: number): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM page_open_sources WHERE page_id = ?').bind(page),
    ...list.map((s, i) => db.prepare('INSERT INTO page_open_sources (page_id, url, name, license, pos, at) VALUES (?, ?, ?, ?, ?, ?)').bind(page, sourceKey(s.url), s.name, s.license ?? null, i, now)),
  ]);
}
