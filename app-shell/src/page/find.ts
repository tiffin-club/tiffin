import { quoted } from '../safety/outside.js';
import { LOUNGE_SEARCHED, loungePages, loungeSince } from './bundle.js';
import { placeOf } from './place.js';
import { copyIdOf } from './copy.js';
import { exemplarsFor, isExemplar, nearTo, STUDY_MOST, type Exemplar } from '../connector/exemplars.js';
import { pilesOf } from './line.js';
import { handleOf } from './node.js';
import { HELD } from './report.js';
import { FOUND, isEverydaySource } from './opensource.js';
import { CATEGORIES, categoryOf, type Category } from './tags.js';

/*
 * The Lounge, searched for an agent (find_in_lounge, src/connector/mcp/library.ts): only the pages the Lounge lists here and now,
 * by plain code over what each says of itself (its title, tiffin, line, category, tags and audience). What the person
 * reported is not brought back to them. Every word that leaves here was written by someone else, so it leaves quoted.
 *
 * Beside the works, the open source their makers said they stand on (page_open_sources, the reverse index of
 * opensource.ts): up to SOURCES_MOST projects, ranked by fit to the words asked and never by likes or views, quoted as
 * what the makers said (self-reported, not checked, never tiffin's recommendation). Only the Lounge's public works are
 * read: a page in Mine, in the Trash, hidden, disabled, reported or of another place stands in no answer. A project is
 * counted by the original work of its line, so a spin-off that carries its original's list on adds nothing to the count.
 */
export interface Found { page: string; title: string; line?: string; maker?: string; category?: Category; tags?: string[]; url: string; cover?: string; color: string; /** Its maker lets others remix it (remix.ts): it can be copied. */ template?: true; /** Others of its line in the Lounge (line.ts): how many, and the latest of them, each a picture or its colour. */ line_of?: { n: number; pile: string[] }; /** Where it was made from, where that lineage is public (the original stands in the Lounge, the same rule as sourceFor): pg_x@3, or pg_x where the version is not known. */ made_from?: string; /** The original's title, quoted as its maker's words. */ made_from_title?: string }
/**
 * Where the works found were made from, told only where the lineage is public: the original itself stands in the Lounge
 * and is not hidden, disabled, deleted or held, or its Lounge copy does (src/page/views.ts sourceFor, the one rule for who
 * may know an original). Any other original is not named, and nothing says that one was left out.
 */
async function lineageOf(db: D1Database, ids: readonly string[]): Promise<Map<string, { made_from: string; made_from_title: string }>> {
  const out = new Map<string, { made_from: string; made_from_title: string }>();
  for (const part of chunks([...new Set(ids)])) {
    const rows = (await db.prepare(`SELECT p.id, p.remixed_from AS from_id, p.remixed_version AS ver, s.title AS from_title,
        (s.lounge_at IS NOT NULL OR EXISTS (SELECT 1 FROM pages c WHERE c.copy_of = s.id AND c.lounge_at IS NOT NULL AND c.hidden_at IS NULL AND c.disabled_at IS NULL AND c.deleted_at IS NULL AND c.id NOT IN (${HELD}))) AS open
      FROM pages p JOIN pages s ON s.id = p.remixed_from
      WHERE p.id IN (${marks(part.length)}) AND p.remixed_from IS NOT NULL AND s.disabled_at IS NULL AND s.deleted_at IS NULL`).bind(...part).all<{ id: string; from_id: string; ver: number | null; from_title: string; open: number }>()).results;
    for (const r of rows) if (r.open) out.set(r.id, { made_from: r.ver !== null ? handleOf(r.from_id, r.ver) : r.from_id, made_from_title: quoted(r.from_title, 80) });
  }
  return out;
}

/**
 * A work to study before a page is designed: one tiffin picked by hand and wrote of (`exemplar`), or any other of the Lounge.
 * `near`: how it stands to what was asked. On the `subject`, by its own words; of its `kind`, the category the ask reads as;
 * or there as the `bar` alone. Not said where nothing was asked.
 */
export interface StudyWork { found: Found; exemplar?: Exemplar; near?: Near }
export type Near = (typeof NEAR)[number];
const NEAR = ['subject', 'kind', 'bar'] as const;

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

/** Words that name no subject, and words that name only what a work is made as: "a recipe in 3d" is about a recipe. */
const PLAIN = new Set('the and for with from into that this these your our its my how what why who when where are is was be it in on of to an at by as or not no all one new about page web app site work'.split(' '));
const MEDIUM = new Set('3d 2d webgl webgl2 webgpu three js gsap css svg html canvas shader code video film clip motion graphic animation animated interactive realtime render demo short'.split(' '));
/** How many of the Lounge's own works stand among the works to study; the rest are tiffin's picks. */
const OWN_MOST = STUDY_MOST - 1;

/** The category an ask reads as: the one it names, else by the words that point to one (tags.ts); none where nothing does. */
const kindOf = (subject: readonly string[]): Category | undefined => {
  const named = (Object.keys(CATEGORIES) as Category[]).find((c) => subject.includes(wordsIn(c)[0]!)), read = categoryOf(subject.join(' '));
  return named ?? (read === 'life' ? undefined : read);
};
/** What an ask is about, of its words: the medium only where it names nothing else. */
const subjectOf = (words: readonly string[]): string[] => { const said = words.filter((w) => !PLAIN.has(w)), of = said.filter((w) => !MEDIUM.has(w)); return of.length ? of : said; };

/**
 * How many words of the subject a work meets, where it is on it: a whole tag of its is one of them, or its title holds more
 * than half. A word inside a longer tag is not enough ("world" in "open world"), nor is its category (that is its kind): 0.
 */
function onSubject(p: LoungePage, words: readonly string[], subject: readonly string[]): number {
  const tags = p.feat?.tags ?? [], title = wordsIn(p.title), whole = new Set(tags.map(wordsIn).filter((t) => t.every((w) => words.includes(w))).flat());
  const named = subject.filter((w) => title.includes(w) || (/[^\x00-\x7f]/.test(w) && has([p.title], w)));
  if (named.length * 2 <= subject.length && !subject.some((w) => whole.has(w))) return 0;
  return subject.filter((w) => named.includes(w) || has([...tags, p.feat?.cat, p.tiffin, p.subtitle, ...(p.feat?.aud ?? [])], w)).length;
}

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
    const rows = (await db.prepare(`SELECT url, name, license, COUNT(*) AS n FROM page_open_sources WHERE pos < ${FOUND} AND page_id IN (${marks(part.length)}) GROUP BY url, name, license`).bind(...part).all<{ url: string; name: string; license: string | null; n: number }>()).results;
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
    const rows = (await db.prepare(`SELECT page_id, url FROM page_open_sources WHERE pos < ${FOUND} AND page_id IN (${marks(part.length)})`).bind(...part).all<{ page_id: string; url: string }>()).results;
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
    const rows = (await db.prepare(`SELECT url, page_id FROM page_open_sources WHERE pos < ${FOUND} AND url IN (${marks(part.length)})`).bind(...part).all<{ url: string; page_id: string }>()).results;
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

export async function findInLounge(env: { DB: D1Database; PLACE?: string; LOUNGE_SINCE?: string }, person: string, origin: string, about: string, category?: Category): Promise<{ works: Found[]; /** The works to study before a page is designed, the nearest the subject first: the Lounge's own by their fit alone (never by likes or views), and tiffin's picks. */ study: StudyWork[]; /** tiffin's picks alone, the nearest first. */ picks: StudyWork[]; /** A work the Lounge lists here, by its id or by its original's. */ at: (page: string) => Promise<StudyWork | undefined>; /** The open source the found works' makers said they stand on, fit to the words asked first (empty with nothing asked). */ sources: FoundSource[] }> {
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
  // Beside them, the Lounge's own to study, each one an agent can be shown: on the subject first, then of its kind.
  const subject = subjectOf(words), kind = category ?? kindOf(subject);
  // Asked for by its category alone, that is the subject.
  const whole: Near = subject.every((w) => kind !== undefined && wordsIn(kind)[0] === w) ? 'subject' : 'kind';
  const close = pool.filter(({ p }) => p.cover).map((x) => ({ ...x, on: onSubject(x.p, words, subject) })).filter((x) => x.on || (kind && x.p.feat?.cat === kind)).sort((a, b) => b.on - a.on || (a.on ? b.n - a.n : 0)).slice(0, FOUND_MOST);
  const piles = await pilesOf(env.DB, placeOf(env), [...new Set([...works.map((w) => w.page), ...close.map((x) => x.p.id)])]);
  for (const w of works) { const p = piles.get(w.page); if (p) w.line_of = { n: p.n, pile: p.of.map((o) => (o.cover ? origin + encodeURI(o.cover) : o.color)) }; }
  const picksOf = exemplarsFor(about, new Set(byId.keys()), category), lineage = await lineageOf(env.DB, [...works.map((w) => w.page), ...close.map((x) => x.p.id), ...picksOf.map((e) => e.page)]);
  for (const w of works) { const l = lineage.get(w.page); if (l) Object.assign(w, l); }
  const sources = await loungeSources(env.DB, pool, words, origin);
  const work = (p: LoungePage, near?: Near): StudyWork => { const exemplar = isExemplar(p.id), l = lineage.get(p.id), found = shown(p); return { found: l ? { ...found, ...l } : found, ...(exemplar ? { exemplar } : {}), ...(near ? { near } : {}) }; };
  const fits = nearTo(subject.join(' '), category), asked = subject.length > 0 || category !== undefined;
  const picks = picksOf.map((e) => work(byId.get(e.page)!, !asked ? undefined : fits(e) ? 'subject' : 'bar'));
  // One of a line of spin-offs and one of a tiffin, so two works of one thing do not stand for the subject.
  const own: StudyWork[] = [], had = new Set<string>();
  for (const { p, on } of close) {
    const line = piles.get(p.id)?.root ?? p.id;
    if (own.length < OWN_MOST && !had.has(line) && !had.has(p.tr)) own.push(work(p, on ? 'subject' : whole));
    had.add(line).add(p.tr);
  }
  const study = [...own, ...picks].sort((a, b) => (asked ? NEAR.indexOf(a.near!) - NEAR.indexOf(b.near!) : 0)).filter((x, i, all) => all.findIndex((y) => y.found.page === x.found.page) === i).slice(0, STUDY_MOST);
  const at = async (page: string): Promise<StudyWork | undefined> => { const p = byId.get(page) ?? byId.get(await copyIdOf(page)); if (!p) return undefined; const l = lineage.get(p.id) ?? (await lineageOf(env.DB, [p.id])).get(p.id), found = shown(p), exemplar = isExemplar(p.id); return { found: l ? { ...found, ...l } : found, ...(exemplar ? { exemplar } : {}) }; };
  return { works, sources, study, picks, at };
}
