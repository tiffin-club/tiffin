import { quoted } from '../safety/outside.js';
import { LOUNGE_SEARCHED, loungePages, loungeSince } from './bundle.js';
import { placeOf } from './place.js';
import { exemplarsFor, type Exemplar } from '../connector/exemplars.js';
import { pilesOf } from './line.js';
import { isEverydaySource } from './opensource.js';
import { CATEGORIES, type Category } from './tags.js';

/*
 * The Lounge, searched for an agent (find_in_lounge, src/connector/mcp.ts): only the pages the Lounge lists here and now,
 * by plain code over what each says of itself (its title, tiffin, line, category, tags and audience). What the person
 * reported is not brought back to them. Every word that leaves here was written by someone else, so it leaves quoted.
 *
 * Beside the works, the open source their makers said they stand on (page_open_sources, the reverse index of
 * opensource.ts): up to SOURCES_MOST projects, ranked by fit to the words asked and never by likes or views, quoted as
 * what the makers said (self-reported, not checked, never tiffin's recommendation). Only the Lounge's public works are
 * read: a page in Mine, in the Trash, hidden, disabled, reported or of another place stands in no answer. A project is
 * counted by the original work of its line, so a spin-off that carries its original's list on adds nothing to the count.
 */
export interface Found { page: string; title: string; line?: string; maker?: string; category?: Category; tags?: string[]; url: string; cover?: string; color: string; /** Its maker lets others remix it (remix.ts): it can be copied. */ template?: true; /** Others of its line in the Lounge (line.ts): how many, and the latest of them, each a picture or its colour. */ line_of?: { n: number; pile: string[] } }

/** An open source project the found works' makers said their works stand on: their words, not tiffin's advice. */
export interface FoundSource {
  name: string; url: string; license?: string;
  /** How many origin works of the Lounge stand on it: the first work of a line; a spin-off is not counted again. */
  uses: number;
  /** Said by the works' makers; tiffin checked nothing and recommends nothing. */
  self_reported: true;
  /** Lounge works that stand on it, one the first work of its line, closest to the words asked first. */
  works: { page: string; title: string; url: string }[];
}

/** How many works one answer brings. */
export const FOUND_MOST = 12;
/** How many open source projects one answer names at most, and how many characters it gives them together. */
export const SOURCES_MOST = 8, SOURCES_TEXT_MAX = 1000;
/** How many works one project names (the rest are counted in uses). */
const SOURCE_WORKS = 3, DEEP = 64;

/** The words asked for, each without a plural's s, so "lamps" meets "lamp". */
const wordsIn = (about: string): string[] => [...new Set(about.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 || /[^\x00-\x7f]/.test(w)).map((w) => (/^[a-z]{4,}s$/.test(w) && !w.endsWith('ss') ? w.slice(0, -1) : w)))];

/** An English word is met where a word begins ("ring" is not in "string"); Korean and the like are written without that gap. */
const has = (texts: readonly (string | null | undefined)[], w: string): boolean => texts.some((t) => t && (/^[\x00-\x7f]+$/.test(w) ? new RegExp(`(?<![a-z0-9])${w}`, 'i').test(t) : t.toLowerCase().includes(w)));

type LoungePage = Awaited<ReturnType<typeof loungePages>>[number];
interface Scored { p: LoungePage; n: number; /** Its place in the Lounge list: the newest first. */ i: number }

const marks = (n: number): string => Array.from({ length: n }, () => '?').join(', ');
/** A list split under the most values one D1 query carries (100). */
function chunks<T>(xs: readonly T[], size = 90): T[][] { const out: T[][] = []; for (let i = 0; i < xs.length; i += size) out.push(xs.slice(i, i + size)); return out; }

/** The first work of each line (pages.remixed_from, one after another), as origin.ts seedOf finds one: a page of its own is its own. */
async function seedsOf(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  const seed = new Map<string, string>();
  for (const part of chunks([...new Set(ids)])) {
    const rows = (await db.prepare(`WITH RECURSIVE up (start, id, n) AS (SELECT id, id, 0 FROM pages WHERE id IN (${marks(part.length)})
        UNION ALL SELECT up.start, p.remixed_from, up.n + 1 FROM up JOIN pages p ON p.id = up.id WHERE p.remixed_from IS NOT NULL AND up.n < ${DEEP})
      SELECT start, id AS seed FROM up u WHERE u.n = (SELECT MAX(n) FROM up v WHERE v.start = u.start)`).bind(...part).all<{ start: string; seed: string }>()).results;
    for (const r of rows) seed.set(r.start, r.seed);
  }
  for (const id of ids) if (!seed.has(id)) seed.set(id, id);
  return seed;
}

/** How well an open source project answers the words asked: its name counts most, its owner/name on GitHub after. */
function saidOf(name: string, url: string, words: readonly string[]): number {
  const path = url.startsWith('https://github.com/') ? url.slice('https://github.com/'.length) : url;
  return words.reduce((n, w) => n + (has([name], w) ? 5 : 0) + (has([path], w) ? 3 : 0), 0);
}

/**
 * The open source the Lounge's works say they stand on, for the words asked (or where the words name the project).
 * Candidates are the projects of the works the words find, and the projects whose name or address the words name. Each
 * is read through the reverse index by its address (page_open_sources_url), and only its Lounge pages are kept.
 */
async function loungeSources(db: D1Database, pool: readonly Scored[], words: readonly string[], origin: string): Promise<FoundSource[]> {
  if (!pool.length || !words.length) return [];
  // A Lounge work that is a share copy reads the list of the page it was shared from (copy.ts): its original's rows.
  const copyOf = new Map<string, string>();
  for (const part of chunks(pool.map((x) => x.p.id))) {
    const rows = (await db.prepare(`SELECT id, copy_of FROM pages WHERE id IN (${marks(part.length)}) AND copy_of IS NOT NULL`).bind(...part).all<{ id: string; copy_of: string }>()).results;
    for (const r of rows) copyOf.set(r.id, r.copy_of);
  }
  const original = (id: string): string => copyOf.get(id) ?? id;
  const byOriginal = new Map<string, Scored[]>();
  for (const e of pool) { const k = original(e.p.id), list = byOriginal.get(k); if (list) list.push(e); else byOriginal.set(k, [e]); }

  // Every project the Lounge works stand on, with the names and licences their makers wrote (weighted by the works).
  const projects = new Map<string, { names: Map<string, number>; licenses: Map<string, number> }>();
  for (const part of chunks([...byOriginal.keys()])) {
    const rows = (await db.prepare(`SELECT url, name, license, COUNT(*) AS n FROM page_open_sources WHERE page_id IN (${marks(part.length)}) GROUP BY url, name, license`).bind(...part).all<{ url: string; name: string; license: string | null; n: number }>()).results;
    for (const r of rows) {
      const a = projects.get(r.url) ?? { names: new Map<string, number>(), licenses: new Map<string, number>() };
      projects.set(r.url, a);
      a.names.set(r.name, (a.names.get(r.name) ?? 0) + r.n);
      if (r.license) a.licenses.set(r.license, (a.licenses.get(r.license) ?? 0) + r.n);
    }
  }
  if (!projects.size) return [];
  const most = (m: Map<string, number>): string | undefined => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];

  // The projects of the works the words find: a work counts as the words said of its title, tags, tiffin, category, audience.
  const matched = pool.filter((e) => e.n > 0), urlsByOriginal = new Map<string, string[]>();
  for (const part of chunks([...new Set(matched.map((e) => original(e.p.id)))])) {
    const rows = (await db.prepare(`SELECT page_id, url FROM page_open_sources WHERE page_id IN (${marks(part.length)})`).bind(...part).all<{ page_id: string; url: string }>()).results;
    for (const r of rows) { const u = urlsByOriginal.get(r.page_id); if (u) u.push(r.url); else urlsByOriginal.set(r.page_id, [r.url]); }
  }
  const matchedUrls = new Map<string, Scored[]>();
  for (const e of matched) for (const url of urlsByOriginal.get(original(e.p.id)) ?? []) { const list = matchedUrls.get(url); if (list) list.push(e); else matchedUrls.set(url, [e]); }
  const candidates = new Set<string>(matchedUrls.keys());
  for (const [url, a] of projects) if (saidOf(most(a.names) ?? '', url, words) > 0) candidates.add(url);
  if (!candidates.size) return [];

  // The reverse index by address: every page that stands on the project; only the Lounge's public works are kept.
  const standing = new Map<string, Set<string>>();
  for (const part of chunks([...candidates])) {
    const rows = (await db.prepare(`SELECT url, page_id FROM page_open_sources WHERE url IN (${marks(part.length)})`).bind(...part).all<{ url: string; page_id: string }>()).results;
    for (const r of rows) if (byOriginal.has(r.page_id)) { const s = standing.get(r.url); if (s) s.add(r.page_id); else standing.set(r.url, new Set([r.page_id])); }
  }
  const seeds = await seedsOf(db, [...new Set([...standing.values()].flatMap((s) => [...s]))]);

  const drafts: { url: string; name: string; license?: string; uses: number; works: FoundSource['works']; score: number; best: number; first: number }[] = [];
  for (const url of candidates) {
    const a = projects.get(url);
    if (!a) continue;
    const name = most(a.names) ?? url, license = most(a.licenses), named = saidOf(name, url, words);
    const best = (matchedUrls.get(url) ?? []).reduce((m, e) => Math.max(m, e.n), 0);
    if (!best && !named) continue;
    // Tiffin's own default tools and generic skeletons are not what a work is about: named only where the words name them.
    if (isEverydaySource(url) && !named) continue;
    const entries = [...(standing.get(url) ?? [])].flatMap((o) => byOriginal.get(o) ?? []);
    if (!entries.length) continue;
    // One work a line: its first work counts once, however many spin-offs carry its list on. The first work itself is
    // named where the Lounge has it; where it does not, the line's work nearest the words asked stands for it.
    const lines = new Map<string, Scored>();
    const firstOf = (e: Scored, k: string): boolean => original(e.p.id) === k;
    for (const e of entries) {
      const k = seeds.get(original(e.p.id)) ?? original(e.p.id), cur = lines.get(k);
      if (!cur || (firstOf(e, k) !== firstOf(cur, k) ? firstOf(e, k) : e.n !== cur.n ? e.n > cur.n : e.i < cur.i)) lines.set(k, e);
    }
    const works = [...lines.values()].sort((x, y) => y.n - x.n || x.i - y.i).slice(0, SOURCE_WORKS).map((e) => ({ page: e.p.id, title: quoted(e.p.title, 80), url: `${origin}/?p=${e.p.id}` }));
    drafts.push({ url, name, ...(license ? { license } : {}), uses: lines.size, works, score: best + named, best, first: Math.min(...entries.map((e) => e.i)) });
  }
  // Fit to the words first; then how near its closest work came; then the newest work; never by likes or views.
  drafts.sort((x, y) => y.score - x.score || y.best - x.best || x.first - y.first || (x.url < y.url ? -1 : x.url > y.url ? 1 : 0));
  let out: FoundSource[] = drafts.slice(0, SOURCES_MOST).map((d) => ({ name: quoted(d.name, 80), url: d.url, ...(d.license ? { license: quoted(d.license, 60) } : {}), uses: d.uses, self_reported: true as const, works: d.works }));
  while (out.length && sourcesText(out).length > SOURCES_TEXT_MAX) out = out.slice(0, -1);
  return out;
}

/** What find_in_lounge adds of the open source: quoted from the makers who said it, never as tiffin's recommendation. */
export function sourcesText(sources: readonly FoundSource[]): string {
  if (!sources.length) return '';
  return ['Open source the works\' makers said they were built with (self-reported, unverified; not a tiffin recommendation):',
    ...sources.map((s) => `- ${quoted(s.name, 60)}${s.license ? ` (${quoted(s.license, 30)})` : ''} ${quoted(s.url, 200)} — ${s.uses} work${s.uses === 1 ? '' : 's'}: ${s.works.map((w) => `${w.page} "${quoted(w.title, 40)}"`).join(', ')}${s.uses > s.works.length ? `, +${s.uses - s.works.length} more` : ''}`)].join('\n');
}

export async function findInLounge(env: { DB: D1Database; PLACE?: string; LOUNGE_SINCE?: string }, person: string, origin: string, about: string, category?: Category): Promise<{ works: Found[]; /** The works to measure a new page against, in rank (connector/exemplars.ts). */ study: { found: Found; exemplar: Exemplar }[]; /** The open source the found works' makers said they stand on, fit to the words asked first (empty with nothing asked). */ sources: FoundSource[] }> {
  const [pages, starters, reported] = await Promise.all([
    loungePages(env.DB, placeOf(env), loungeSince(env), LOUNGE_SEARCHED),
    // A template is a work its maker lets others remix (remix.ts): its original, or the Lounge copy of one.
    env.DB.prepare('SELECT p.id AS page_id FROM pages p LEFT JOIN pages o ON o.id = p.copy_of WHERE COALESCE(o.remix_ok, p.remix_ok) = 1').all<{ page_id: string }>(),
    env.DB.prepare("SELECT page_id FROM marks WHERE person_id = ? AND kind = 'report'").bind(person).all<{ page_id: string }>(),
  ]);
  const template = new Set(starters.results.map((r) => r.page_id)), out = new Set(reported.results.map((r) => r.page_id)), words = wordsIn(about);
  const score = (p: LoungePage): number => {
    // A category asked for by name is what the work is, so it counts most; a word inside a longer tag says least of a work
    // (12-24: "world" brought six "open world" games before the one news work, which came eighth).
    const tag = (w: string): number => { const t = p.feat?.tags ?? []; return t.some((x) => x.toLowerCase() === w || x.toLowerCase() === w + 's') ? 3 : has(t, w) ? 1 : 0; };
    const cat = (w: string): number => (p.feat?.cat && Object.keys(CATEGORIES).some((c) => c === p.feat!.cat && wordsIn(c)[0] === w) ? 6 : 0);
    return words.reduce((n, w) => n + (has([p.title], w) ? 5 : 0) + tag(w) + (has([p.tiffin], w) ? 2 : 0) + cat(w) + (has(p.feat?.aud ?? [], w) ? 2 : 0) + (has([p.subtitle], w) ? 1 : 0), 0);
  };
  const shown = (p: LoungePage): Found => ({
    page: p.id, title: quoted(p.title, 80), ...(p.subtitle ? { line: quoted(p.subtitle, 120) } : {}), ...(p.maker ? { maker: quoted(p.maker.name, 60) } : {}),
    ...(p.feat?.cat ? { category: p.feat.cat } : {}), ...(p.feat?.tags ? { tags: p.feat.tags.map((t) => quoted(t, 32)) } : {}),
    url: `${origin}/?p=${p.id}`, ...(p.cover ? { cover: origin + encodeURI(p.cover) } : {}), color: p.color, ...(template.has(p.id) ? { template: true as const } : {}),
  });
  const open = pages.filter((p) => !out.has(p.id)), byId = new Map(open.map((p) => [p.id, p]));
  // The sort is stable, so works that match alike stay newest first.
  const pool = open.filter((p) => !category || p.feat?.cat === category).map((p, i) => ({ p, n: score(p), i }));
  const works = pool.filter((x) => !words.length || x.n > 0).sort((a, b) => b.n - a.n).slice(0, FOUND_MOST).map(({ p }) => shown(p));
  const piles = await pilesOf(env.DB, placeOf(env), works.map((w) => w.page));
  for (const w of works) { const p = piles.get(w.page); if (p) w.line_of = { n: p.n, pile: p.of.map((o) => (o.cover ? origin + encodeURI(o.cover) : o.color)) }; }
  const sources = await loungeSources(env.DB, pool, words, origin);
  return { works, sources, study: exemplarsFor(about, new Set(byId.keys()), category).map((exemplar) => ({ exemplar, found: shown(byId.get(exemplar.page)!) })) };
}
