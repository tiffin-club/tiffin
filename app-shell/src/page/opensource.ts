import { listed } from './bundle.js';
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

/**
 * Projects that say nothing of a work's subject: tiffin's own default guidance tools (the one three.js it serves, the
 * libraries find_capabilities names, the fonts it hosts) and generic skeletons many pages carry. find_in_lounge leaves
 * them out of the open source it names unless the words asked for name them (owner 2026-12-28), so the same few are
 * not shown under every subject. Each is a repository's owner/name in lower case, as page_open_sources.url holds it.
 */
const EVERYDAY_REPOS: ReadonlySet<string> = new Set([
  // The one three.js tiffin serves (src/play/three.ts).
  'mrdoob/three.js',
  // The libraries find_capabilities names (src/connector/tools.ts LIBRARIES).
  'juliangarnier/anime', 'motiondivision/motion', 'greensock/gsap', 'theatre-js/theatre', 'pixijs/pixijs', 'dimforge/rapier.js', 'dimforge/rapier3d-compat', 'dimforge/rapier',
  'mkkellogg/gaussiansplats3d', 'liabru/matter-js', 'rive-app/rive-wasm', 'rive-app/rive', 'airbnb/lottie-web', 'statelyai/xstate', 'tonejs/tone.js',
  // The fonts tiffin hosts (src/play/fonts.ts, googlefonts.ts).
  'orioncactus/pretendard', 'ibm/plex', 'google/fonts', 'productiontype/newsreader',
  // Generic skeletons almost any page could carry.
  'facebook/react', 'vuejs/core', 'sveltejs/svelte', 'preactjs/preact', 'tailwindlabs/tailwindcss', 'twbs/bootstrap', 'alpinejs/alpine', 'jquery/jquery', 'lucide-icons/lucide', 'fortawesome/font-awesome', 'vitejs/vite',
]);
/** Whether a project is one tiffin's own guidance already names, or a generic skeleton (EVERYDAY_REPOS). */
export const isEverydaySource = (url: string): boolean => EVERYDAY_REPOS.has(sourceKey(url).replace(/^https:\/\/github\.com\//, ''));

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

/**
 * How many of the Lounge's works stand on each project, by sourceKey, and what most of their makers call it. A Lounge copy stands
 * on its original's list (copy.ts). No other page is counted or quoted: that someone's own page uses a project is theirs to know.
 * `but`: a work left out of the count, by its page and its Lounge copy.
 */
export async function worksOn(db: D1Database, urls: readonly string[], place: string, since: number, but: readonly [string, string] = ['', '']): Promise<Map<string, { name: string; works: number }>> {
  const out = new Map<string, { name: string; works: number }>();
  if (!urls.length) return out;
  const rows = (await db.prepare(`SELECT s.url, s.name, COUNT(*) AS n FROM page_open_sources s JOIN pages p ON p.id = s.page_id OR p.copy_of = s.page_id
    WHERE s.url IN (${urls.map((_, i) => `?${i + 5}`).join(',')}) AND ${listed()} AND p.id NOT IN (?3, ?4) GROUP BY s.url, s.name ORDER BY n DESC, s.name`)
    .bind(since, place, ...but, ...urls.map(sourceKey)).all<{ url: string; name: string; n: number }>()).results;
  for (const r of rows) { const had = out.get(r.url); if (had) had.works += r.n; else out.set(r.url, { name: r.name, works: r.n }); }
  return out;
}
