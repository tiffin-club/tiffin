import { originalOf } from './copy.js';
import type { Get } from '../safety/get.js';
import { changeOf, nextOf, putChange } from './next.js';
import { besides, listable, type LeftOut } from './listed.js';
import { buildOf, type Build } from './build.js';
import { isSpinOff, mergeOpenSource, stoodOn, withList } from './opensource.js';
import { repoOf } from './repo.js';
import { slidesOf, type Slides } from './slides.js';

/*
 * What an upload says of a page beside the page itself (owner 2026-12-24): what it sells (commerce), whose work and
 * money is in it (provenance), and the brief it was made to (for_whom). The first two are said in the page's Details,
 * to whoever may open them. The brief is never shown: only its owner's own agent reads it back (get_page_source), to
 * change the page to the same brief. The repository it is built from (repo.ts) is linked in Details too, and so is the open source it stands
 * on (open_source): what each project is called, where it is kept and its licence, as the maker or their agent says it. tiffin asks GitHub that the
 * project is there (listed.ts), and nobody whether the page stands on it. A project is known by its address, whatever it was called. Said of the original; its Lounge copy reads them there. A spin-off
 * carries the credits (provenance.attribution, remix.ts) and the open source (bundle.ts), since what they name is in it too, and nothing else of these:
 * what a work took to make (build_meta, build.ts) is of that work alone.
 */

export const FOR_WHOM_MAX = 300, LINE_MAX = 200, NAME_MAX = 80, LICENSE_MAX = 60, OPEN_SOURCE_MAX = 24;
export interface Commerce { product: string; price?: number; currency?: string; url?: string }
export interface Provenance { sponsor?: string; attribution?: string; disclosure?: string; /** Nobody paid for it, said by a Featured account in place of a sponsor (featured.ts). */ unpaid?: true }
/** An open source project a page stands on: its own name, its repository on GitHub, and its licence where that was said. */
export interface OpenSource { name: string; url: string; license?: string }
/** What an upload sent: a field left out stays as it was, null lets go of it. */
export interface Terms { commerce?: Commerce | null; provenance?: Provenance | null; for_whom?: string | null; repo?: string | null; open_source?: OpenSource[] | null; /** What a work of slides says of them (slides.ts). */ slides?: Slides | null; /** What it took to make (build.ts). */ build_meta?: Build | null }

/** One line of plain words: no control, no markup, no character that turns the line around. */
const line = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu, ' ').replace(/\s+/g, ' ').trim();
  return s && s.length <= max ? s : null;
};
const web = (v: unknown): string | null => {
  if (typeof v !== 'string' || v.length > 500) return null;
  try { const u = new URL(v.trim()); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') ? u.href : null; } catch { return null; }
};
const parsed = (v: unknown): unknown => { if (typeof v === 'string') try { return JSON.parse(v); } catch { return null; } return v; };
/** Its fields as an object, or none: an app that holds an older list sends an object as its JSON. */
const fields = (v: unknown): Record<string, unknown> | null => {
  v = parsed(v);
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
};
const given = (v: unknown): boolean => v !== undefined && v !== null && v !== '';

function commerceOf(v: unknown): Commerce | null {
  const f = fields(v), product = line(f?.product, NAME_MAX);
  if (!f || !product) return null;
  const out: Commerce = { product };
  if (given(f.price) || given(f.currency)) {
    // A price with no currency reads as the reader's own money.
    const code = typeof f.currency === 'string' ? f.currency.trim().toUpperCase() : '';
    if (typeof f.price !== 'number' || !Number.isFinite(f.price) || f.price < 0 || f.price > 1e12 || !/^[A-Z]{3}$/.test(code)) return null;
    out.price = f.price; out.currency = code;
  }
  if (given(f.url)) { const u = web(f.url); if (!u) return null; out.url = u; }
  return out;
}
function provenanceOf(v: unknown): Provenance | null {
  const f = fields(v), out: Provenance = {};
  if (!f) return null;
  for (const [k, max] of [['sponsor', NAME_MAX], ['attribution', LINE_MAX], ['disclosure', LINE_MAX]] as const) {
    if (!given(f[k])) continue;
    const s = line(f[k], max);
    if (!s) return null;
    out[k] = s;
  }
  if (f.unpaid === true) out.unpaid = true;
  // It cannot be paid for and not.
  return Object.keys(out).length && !(out.sponsor && out.unpaid) ? out : null;
}

/** The whole list, each project once, in the order it was said; null where any part of it is not as asked. */
function openSourceOf(v: unknown): OpenSource[] | null {
  const l = parsed(v), out = new Map<string, OpenSource>();
  if (!Array.isArray(l) || l.length > OPEN_SOURCE_MAX) return null;
  for (const x of l) {
    const f = fields(x), name = line(f?.name, NAME_MAX), url = repoOf(f?.url), license = given(f?.license) ? line(f?.license, LICENSE_MAX) : undefined;
    if (!name || !url || license === null) return null;
    // GitHub reads an address in either case.
    const key = url.toLowerCase();
    if (!out.has(key)) out.set(key, { name, url, ...(license ? { license } : {}) });
  }
  return [...out.values()];
}

export function termsOf(b: Record<string, unknown>): Terms | { error: 'BAD_COMMERCE' | 'BAD_PROVENANCE' | 'BAD_FOR_WHOM' | 'BAD_REPO' | 'BAD_OPEN_SOURCE' | 'BAD_SLIDES' } {
  const out: Terms = {};
  if (b.commerce !== undefined) { out.commerce = b.commerce === null ? null : commerceOf(b.commerce); if (b.commerce !== null && !out.commerce) return { error: 'BAD_COMMERCE' }; }
  if (b.provenance !== undefined) { out.provenance = b.provenance === null ? null : provenanceOf(b.provenance); if (b.provenance !== null && !out.provenance) return { error: 'BAD_PROVENANCE' }; }
  if (b.for_whom !== undefined) { out.for_whom = b.for_whom === null ? null : line(b.for_whom, FOR_WHOM_MAX); if (b.for_whom !== null && !out.for_whom) return { error: 'BAD_FOR_WHOM' }; }
  // Empty, it is taken off: a tool's text argument has no null.
  if (b.repo !== undefined) { const none = b.repo === null || b.repo === ''; out.repo = none ? null : repoOf(b.repo); if (!none && !out.repo) return { error: 'BAD_REPO' }; }
  if (b.open_source !== undefined) { const l = b.open_source === null || b.open_source === '' ? [] : openSourceOf(b.open_source); if (!l) return { error: 'BAD_OPEN_SOURCE' }; out.open_source = l.length ? l : null; }
  if (b.slides !== undefined) { const none = b.slides === null || b.slides === ''; out.slides = none ? null : slidesOf(b.slides); if (!none && !out.slides) return { error: 'BAD_SLIDES' }; }
  // Nothing in it keeps a page back: what is no number is left out, and with none the page says what it did (build.ts).
  if (b.build_meta !== undefined) { const none = b.build_meta === null || b.build_meta === '', { build } = none ? { build: null } : buildOf(b.build_meta); if (none || build) out.build_meta = build; }
  return out;
}

export async function keepTerms(db: D1Database, page: string, t: Terms, now: number): Promise<void> {
  const cols = (['commerce', 'provenance', 'for_whom', 'repo', 'open_source', 'slides', 'build_meta'] as const).filter((k) => t[k] !== undefined);
  if (!cols.length) return;
  const of = (k: (typeof cols)[number]): string | null => { const v = t[k]; return v === null || v === undefined ? null : typeof v === 'string' ? v : JSON.stringify(v); };
  const row = db.prepare(`INSERT INTO page_terms (page_id, at, ${cols.join(', ')}) VALUES (?, ?${', ?'.repeat(cols.length)}) ON CONFLICT (page_id) DO UPDATE SET at = excluded.at, ${cols.map((k) => `${k} = excluded.${k}`).join(', ')}${t.slides !== undefined ? ', slides_ok = CASE WHEN page_terms.slides IS excluded.slides THEN page_terms.slides_ok ELSE 0 END, slides_at = CASE WHEN page_terms.slides IS excluded.slides THEN page_terms.slides_at END' : ''}`)
    .bind(page, now, ...cols.map(of));
  // The same list for the reverse index and the version that plays (opensource.ts), all or none.
  await db.batch([row, ...(t.open_source !== undefined ? withList(db, page, t.open_source ?? [], now) : [])]);
}

/** What a page's Details say of it; never the brief. */
export async function shownTerms(db: D1Database, page: string): Promise<{ commerce?: Commerce; provenance?: Provenance; repo?: string; openSource?: OpenSource[]; build?: Build }> {
  const r = await db.prepare('SELECT commerce, provenance, repo, open_source, build_meta FROM page_terms WHERE page_id = ?').bind(await originalOf(db, page)).first<{ commerce: string | null; provenance: string | null; repo: string | null; open_source: string | null; build_meta: string | null }>();
  return { ...(r?.commerce ? { commerce: JSON.parse(r.commerce) as Commerce } : {}), ...(r?.provenance ? { provenance: JSON.parse(r.provenance) as Provenance } : {}), ...(r?.repo ? { repo: r.repo } : {}), ...(r?.open_source ? { openSource: JSON.parse(r.open_source) as OpenSource[] } : {}), ...(r?.build_meta ? { build: JSON.parse(r.build_meta) as Build } : {}) };
}
/** Who paid for each of these pages, by the ids asked for: said wherever its maker's name stands. `groups`, a page's original first (copy.ts groupsOf). */
export async function paidFor(db: D1Database, groups: ReadonlyMap<string, readonly string[]>): Promise<Map<string, string>> {
  const of = [...new Set([...groups.values()].map((g) => g[0]!))], paid = new Map<string, string>();
  for (let i = 0; i < of.length; i += 90) {
    const part = of.slice(i, i + 90);
    for (const r of (await db.prepare(`SELECT page_id, json_extract(provenance, '$.sponsor') AS s FROM page_terms WHERE provenance IS NOT NULL AND page_id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ page_id: string; s: string | null }>()).results) if (r.s) paid.set(r.page_id, r.s);
  }
  return new Map([...groups].flatMap(([id, g]) => (paid.has(g[0]!) ? [[id, paid.get(g[0]!)!] as const] : [])));
}
/** What a spin-off carries on: the open source of the version it was made from; of one whose list is not known, what that page names now. */
export const carriedFrom = async (db: D1Database, from: { id: string; version: number | null }): Promise<OpenSource[]> =>
  (from.version === null ? null : await stoodOn(db, from.id, from.version)) ?? (await shownTerms(db, from.id)).openSource ?? [];
type Stores = { DB: D1Database; R2: R2Bucket };
type Apart = { day?: true; terms?: Terms };
/** The open source a page stands on as its change `next` has it (src/page/next.ts); as it plays, where the change says none or there is none. */
export async function standsOn(env: Stores, page: string, next: string | null): Promise<OpenSource[] | undefined> {
  const said = next ? (await changeOf<Apart>(env.R2, page, next))?.terms?.open_source : undefined;
  return said === undefined ? (await shownTerms(env.DB, page)).openSource : said ?? undefined;
}
/**
 * Its maker says the repository or the open source alone, of the page or of its Lounge copy: the page itself is not sent again. Null for a
 * page that is not theirs. The open source is of what its agent reads (source.ts): the change that waits, where there is one (`waits`), and
 * then the page as it plays names what it did. A day's data that waits is no change of what the page stands on. What is no public repository
 * on GitHub is left out (`unlisted`, listed.ts).
 */
export async function sayAlone(env: Stores, person: string, id: string, t: Pick<Terms, 'repo' | 'open_source' | 'slides' | 'build_meta'>, now = Date.now(), get: Get = fetch): Promise<{ openSource?: OpenSource[]; waits?: true; unlisted?: LeftOut[] } | null> {
  const db = env.DB, page = await originalOf(db, id), { open_source: said, ...rest } = t;
  if (!(await db.prepare("SELECT 1 FROM pages WHERE id = ? AND made_by = ? AND origin != 'journal'").bind(page, person).first())) return null;
  await keepTerms(db, page, rest, now);
  if (said === undefined) return {};
  if (said === null) return sayList(env, page, () => null, now);
  const { list, out } = await listable(db, said, await standsOn(env, page, await changeWaiting(env, page)) ?? [], get, now), spin = await isSpinOff(db, page);
  // A spin-off keeps the list of the page it came from: what its maker says is merged by address with the list it has.
  const kept = await sayList(env, page, (has) => (spin ? mergeOpenSource(has, list) : list), now), unlisted = besides(out, kept.openSource ?? []);
  return { ...kept, ...(unlisted.length ? { unlisted } : {}) };
}
/** The change that waits, where it is one of the page and not of a day's data. */
async function changeWaiting(env: Stores, page: string): Promise<string | null> {
  const next = (await nextOf(env.DB, page))?.name ?? null, change = next && await changeOf<Apart>(env.R2, page, next);
  return change && !change.day ? next : null;
}
/** Puts a page's open source where it belongs, the change that waits or the page as it plays: what `say` makes of the list that stands there. */
async function sayList(env: Stores, page: string, say: (has: OpenSource[]) => OpenSource[] | null, now: number): Promise<{ openSource?: OpenSource[]; waits?: true }> {
  const into = await changeWaiting(env, page), said = say(await standsOn(env, page, into) ?? []), list = said?.length ? said : null, named = list ? { openSource: list } : {};
  if (!into) { await keepTerms(env.DB, page, { open_source: list }, now); return named; }
  const change = await changeOf<Apart>(env.R2, page, into);
  if (change) await putChange(env.R2, page, into, { ...change, terms: { ...change.terms, open_source: list } });
  // Landed meanwhile, or another made upon it, it is said of what stands now.
  return (await nextOf(env.DB, page))?.name === into ? { ...named, waits: true } : sayList(env, page, say, now);
}
/** The brief, for its owner's own agent. The caller has checked whose page it is. */
export const briefOf = async (db: D1Database, page: string): Promise<string | null> => (await db.prepare('SELECT for_whom FROM page_terms WHERE page_id = ?').bind(page).first<{ for_whom: string | null }>())?.for_whom ?? null;

/** What it says of its slides, for its owner's own agent and for a spin-off of it. */
export const saysSlides = async (db: D1Database, page: string): Promise<Slides | null> => slidesOf((await db.prepare('SELECT slides FROM page_terms WHERE page_id = ?').bind(await originalOf(db, page)).first<{ slides: string | null }>())?.slides ?? null);

/** The rows of the pages `pages` names (a `?` or a subquery), let go with them: what they say of themselves, and the open source they stand on. */
export const dropTerms = (db: D1Database, pages: string, ...bind: unknown[]): D1PreparedStatement[] => [
  db.prepare(`DELETE FROM page_terms WHERE page_id IN (${pages})`).bind(...bind),
  db.prepare(`DELETE FROM page_open_sources WHERE page_id IN (${pages})`).bind(...bind),
];
