import { shownName, shownPicture } from '../account/shown.js';
import { saidOf } from '../ask/asks.js';
import { historyOf, rowOf, type PageEnv, type Row } from './bundle.js';
import { copyIdOf, groupsOf, originalOf, SHARED } from './copy.js';
import { filesAt, type LinkEnv } from './link.js';
import { handleOf } from './node.js';
import { HELD } from './report.js';
import { COPIED, openTo } from './remix.js';
import { mergeOpenSource } from './opensource.js';
import { carriedFrom, keepTerms, shownTerms } from './terms.js';
import { sourceFor } from './views.js';
import { filesStamp, latest, shaOf, stampOf, versionOf, versionsOf } from './versions.js';

/*
 * The line of a work (docs/SPIN-OFF-LINE.md): the work, the one it was made from, and every work made from either, as one
 * picture. Each page keeps a row, a version a step, and a spin-off's row starts one step after the version it came from.
 * A person's own pages are told to them whole. Someone else's is told only while it is in the Lounge, as it plays now;
 * any other is left out, the walk does not go through it, and nothing says that it was. One its maker showed them is told too.
 * A copy that nothing has been changed in is the work it was copied from: it is no step of a line until its first change.
 */

/** What a page was made from: the original (never its Lounge copy) and its version, null where that is not known. */
export interface From { id: string; version: number | null }
type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
const up = (a: string): string => `${a}.disabled_at IS NULL AND ${a}.deleted_at IS NULL`;

/** The version of the original that a page, or its Lounge copy, plays now. A copy is known by what it holds: its html and its files. */
export async function playing(env: Pick<Env, 'DB' | 'R2'>, page: string): Promise<From> {
  const id = await originalOf(env.DB, page);
  if (id === page) return { id, version: (await latest(env.DB, page))?.version ?? 1 };
  const [html, stamp, all] = await Promise.all([env.R2.get(`pages/${page}/index.html`), filesStamp(env.DB, page), versionsOf(env.DB, id)]);
  const is = html ? ['e:' + html.etag, await shaOf(new Uint8Array(await html.arrayBuffer()))] : [];
  for (const v of all) if (is.includes(v.html) && await stampOf(v.files) === stamp) return { id, version: v.version };
  return { id, version: null };
}

/**
 * What an agent says a new page was made from, pg_x or pg_x@3: a page of the person's own, or one whose maker lets them make a
 * spin-off of it, and of that only what plays now, since its history is its maker's. Null for any other, as for no page.
 */
export async function cameFrom(env: Env, person: string, said: unknown): Promise<From | null> {
  const [, page, n] = typeof said === 'string' ? /^\s*(pg_[a-z0-9]+)(?:@(\d{1,9}))?\s*$/.exec(said) ?? [] : [];
  const row = page ? await rowOf(env.DB, page, env.PLACE ?? '') : null;
  if (!row || row.origin === 'journal' || (row.made_by !== person && !(await openTo(env, person, row.id)))) return null;
  const now = await playing(env, row.id);
  if (n === undefined || Number(n) === now.version) return now;
  return row.made_by === person && row.id === now.id && await versionOf(env.DB, row.id, Number(n)) ? { id: row.id, version: Number(n) } : null;
}

/**
 * What a page of the person's that is up already was made from, said after it went up: as cameFrom takes it, or 'none' to stand on
 * its own again. Nothing is kept until `keep`. With no version said none is known, and the page itself is not changed. One that
 * was made from somebody else's work goes on naming it, and no page is made from itself or from what came of it.
 */
export async function joinsLine(env: Env, person: string, page: string, said: unknown): Promise<{ error: 'NOT_FOUND' | 'BAD_ORIGINAL' | 'ORIGINAL_STAYS' } | { from: From | null; keep: (/** What is different from it. */ what: string | null) => Promise</** How its line says that now. */ string | null> }> {
  const id = await originalOf(env.DB, page), row = await rowOf(env.DB, id, env.PLACE ?? '');
  if (!row || row.made_by !== person || row.origin === 'journal' || row.origin === SHARED) return { error: 'NOT_FOUND' };
  if (await env.DB.prepare('SELECT 1 FROM pages p LEFT JOIN pages o ON o.id = p.remixed_from WHERE p.id = ? AND p.remixed_from IS NOT NULL AND o.made_by IS NOT p.made_by').bind(id).first()) return { error: 'ORIGINAL_STAYS' };
  const of = said === 'none' ? null : await cameFrom(env, person, said);
  if (said !== 'none' && (!of || await env.DB.prepare(`WITH RECURSIVE up (id) AS (SELECT ?1 UNION SELECT p.remixed_from FROM up JOIN pages p ON p.id = up.id WHERE p.remixed_from IS NOT NULL) SELECT 1 FROM up WHERE id = ?2`).bind(of.id, id).first())) return { error: 'BAD_ORIGINAL' };
  const from = of && { id: of.id, version: String(said).includes('@') ? of.version : null };
  return { from, keep: async (what) => {
    await env.DB.batch([
      env.DB.prepare('UPDATE pages SET remixed_from = ?1, remixed_version = ?2 WHERE id IN (?3, ?4) AND made_by = ?5').bind(from?.id ?? null, from?.version ?? null, id, await copyIdOf(id), person),
      // The last word on it stands: the first was often said of the joining, and not of the page.
      ...(from && what ? [env.DB.prepare(`UPDATE page_versions SET message = ?1 WHERE page_id = ?2 AND version = (SELECT MIN(version) FROM page_versions WHERE page_id = ?2) AND COALESCE(message, '') NOT LIKE '${COPIED}%'`).bind(what, id)] : []),
    ]);
    // The open source it stands on joins its own: the list of the page it was made from, under the list it already has.
    if (from) {
      const list = mergeOpenSource(await carriedFrom(env.DB, from), (await shownTerms(env.DB, id)).openSource ?? []);
      if (list.length) await keepTerms(env.DB, id, { open_source: list }, Date.now());
    }
    return from && (await env.DB.prepare('SELECT message FROM page_versions WHERE page_id = ? ORDER BY version LIMIT 1').bind(id).first<{ message: string | null }>())?.message || null;
  } };
}

/** What stands beside a page in its tiffin, of its maker's, the latest first: any of them it may have been made from. */
export const besideIt = async (db: D1Database, page: string): Promise<{ id: string; title: string }[]> => (await db.prepare(`SELECT o.id, o.title FROM pages p JOIN pages o ON o.track_id = p.track_id AND o.made_by = p.made_by AND o.id != p.id
  WHERE p.id = ? AND ${up('o')} AND o.origin NOT IN ('${SHARED}', 'journal') ORDER BY o.made_at DESC, o.id LIMIT 3`).bind(page).all<{ id: string; title: string }>()).results;

export interface LineNode {
  page_id: string;
  /** Null for someone else's work: its number is its maker's. */ version: number | null;
  /** What points at it: pg_x@3, or the page alone where the version is not told. */ handle: string;
  title: string; at: number | null; current: boolean;
  /** The app or agent that put the version up, on a page of the asker's own. */ by?: string;
  /** The model its agent said made it, and the level it thought at. */ model?: string; thinking?: string;
  /** Whose work it is, where it is not the asker's, and their picture. */ maker?: string; face?: string;
  /** What a work has as it plays now: its likes, and what people said of it. */ likes?: number; said?: number;
  changed: string | null; /** What was said to the work it came of, where the asker said it or it was shown to them. */ words?: string; /** The work proposed them (src/ask/proposed.ts). */ proposed?: true; picture?: string;
  /** On the first of a page's: the handle it was made from. That of the line's `from` stands in no line. */ made_from: string | null;
  /** A version something was made from that is kept no longer. */ gone?: true;
  /** The asker may make a spin-off from here. */ open?: true;
  /** On an earlier version of their own page: marked by them. */ kept?: true;
  /** Its place: a step along, and the row of its page. */ col: number; row: number;
}
export interface Line { /** The handle of the page asked for, as it plays now. */ at: string | null; nodes: LineNode[]; /** Works left out for length alone. */ more: number; /** What the first of the line was made from, where the asker is told its name alone (views.ts sourceFor). */ from?: { id: string; title: string } }

/** How many works one line shows, and how far up it is walked. */
export const LINE_WORKS = 24;
const DEEP = 64;
type Work = Row & { made_at: number; remixed_from: string | null; remixed_version: number | null; remix_ok: number; seen: string | null; seen_title: string; seen_cover: string | null; maker: string; face: string | null; shown: number; blank: number };
/** Works the asker may be told of, ?1 the asker and ?2 the place: `seen` is what plays for everyone, the page itself or its Lounge copy. Written when asked: the modules it reads from import this one. */
const told = (): string => `SELECT p.id, p.track_id, p.made_by, p.title, p.subtitle, p.cover, p.color, p.made_at, p.updated_at, p.origin, p.lounge_at, p.link_gen, p.remixed_from, p.remixed_version, p.remix_ok,
    COALESCE(q.id, p.id) AS seen, COALESCE(q.title, p.title) AS seen_title, CASE WHEN q.id IS NULL THEN p.cover ELSE q.cover END AS seen_cover, ${shownName('a')} AS maker, ${shownPicture('a')} AS face, q.id IS NULL AND p.made_by != ?1 AS shown,
    p.remixed_from IS NOT NULL AND (SELECT COUNT(*) = 1 AND MAX(v.by) = 'person' AND MAX(v.message) LIKE '${COPIED}%' FROM page_versions v WHERE v.page_id = p.id) AS blank
  FROM pages p JOIN people a ON a.id = p.made_by LEFT JOIN pages q ON q.id = (SELECT c.id FROM pages c
    WHERE (c.id = p.id OR c.copy_of = p.id) AND c.lounge_at IS NOT NULL AND c.hidden_at IS NULL AND ${up('c')} AND c.id NOT IN (${HELD}) LIMIT 1)
  WHERE p.place = ?2 AND ${up('p')} AND p.origin NOT IN ('${SHARED}', 'journal') AND (p.made_by = ?1 OR q.id IS NOT NULL
    OR EXISTS (SELECT 1 FROM asks k WHERE k.made_id = p.id AND k.shown_to = ?1 AND k.shown_at IS NOT NULL AND k.put_at IS NULL))`;

/** The line a page stands in, as the asker may see it. The caller has checked that the page plays for them. */
export async function lineOf(env: Env, page: string, asker: string | null): Promise<Line> {
  const ask = async (where: string, ids: readonly string[]): Promise<Work[]> => (await env.DB.prepare(`${told()} AND ${where} IN (${ids.map((_, i) => `?${i + 3}`).join(',')}) ORDER BY p.made_at DESC, p.id`).bind(asker ?? '', env.PLACE ?? '', ...ids).all<Work>()).results;
  const [asked] = await ask('p.id', [await originalOf(env.DB, page)]);
  if (!asked) return { at: null, nodes: [], more: 0 };
  // Up to the first of the line, then down from it, a hand at a time. The way to the page asked for is never what is left out.
  const way = new Map([[asked.id, asked]]);
  let top = asked;
  while (top.remixed_from && way.size < DEEP) { const [from] = await ask('p.id', [top.remixed_from]); if (!from || way.has(from.id)) break; way.set(from.id, from); top = from; }
  const began = top.remixed_from ? await sourceFor(env.DB, top.id, asker) : null, works = new Map([[top.id, top]]);
  let more = 0, blanks = 0;
  for (let level = [top.id]; level.length;) {
    const next: string[] = [];
    for (const w of await ask('p.remixed_from', level)) {
      if (works.has(w.id)) continue;
      if (w.blank ? blanks++ < LINE_WORKS || way.has(w.id) : works.size - blanks < LINE_WORKS || way.has(w.id)) { works.set(w.id, w); next.push(w.id); } else if (!w.blank) more++;
    }
    level = next;
  }
  // An unchanged copy is left out, but where something was made from it.
  for (let bare: Work | undefined; (bare = [...works.values()].find((w) => w.blank && ![...works.values()].some((o) => o.remixed_from === w.id)));) works.delete(bare.id);
  if (!works.has(asked.id)) return { at: null, nodes: [], more: 0 };
  const said = await saidOf(env.DB, asker, [...works.keys()]);
  const rows = new Map(await Promise.all([...works.values()].map(async (w) => [w.id, await stepsOf(env, w, w.made_by === asker, said)] as const)));
  /** Where on its original's row a work left it: the version it was made from, or the original as it is now where that is not known. */
  const left = (w: Work): LineNode | null => {
    const steps = w.remixed_from ? rows.get(w.remixed_from) : undefined, n = w.remixed_version;
    if (!steps) return null;
    if (n === null || steps[0]!.version === null) return steps.at(-1)!;
    const had = steps.find((s) => s.version === n);
    if (had) return had;
    const gone: LineNode = { ...steps[0]!, version: n, handle: handleOf(w.remixed_from!, n), at: null, current: false, changed: null, gone: true };
    delete gone.by; delete gone.picture; delete gone.open; delete gone.words; delete gone.proposed; delete gone.kept;
    steps.push(gone); steps.sort((a, b) => a.version! - b.version!);
    return gone;
  };
  const from = new Map([...works.values()].flatMap((w) => { const step = left(w); return step ? [[w.id, step] as const] : []; }));
  const nodes: LineNode[] = [];
  let row = 0;
  // The works that left latest lie nearest their original, so no way down crosses another's row.
  const lay = (w: Work): void => {
    const step = from.get(w.id), mine = row++;
    rows.get(w.id)!.forEach((s, i) => nodes.push(Object.assign(s, { col: (step ? step.col + 1 : 0) + i, row: mine, made_from: i ? null : step?.handle ?? (w === top && began?.id || null) })));
    for (const k of [...works.values()].filter((o) => o !== top && o.remixed_from === w.id).sort((a, b) => from.get(b.id)!.col - from.get(a.id)!.col)) lay(k);
  };
  lay(top);
  const counts = await lovedOf(env.DB, [...works.keys()]);
  for (const w of works.values()) { const now = rows.get(w.id)!.find((s) => s.current); if (now) Object.assign(now, counts.get(w.id)); }
  return { at: rows.get(asked.id)!.find((s) => s.current)!.handle, nodes, more, ...(began ? { from: { id: began.id, title: began.title } } : {}) };
}

/**
 * How many works came of a page, and of those in turn, that the asker may be told of (`told`), and how many of them by the version of it
 * they left from. One reached only through a work they are not told of is not counted, nor is an unchanged copy nothing was made from.
 */
export async function spunOf(env: Env, page: string, asker: string | null): Promise<{ spun: number; at: Record<number, number> }> {
  const root = await originalOf(env.DB, page), came = new Map<string, { from: string; of: number | null; blank: boolean }>();
  for (let level = [root], deep = 0; level.length && deep < DEEP; deep++) {
    const found: Work[] = [];
    for (let i = 0; i < level.length; i += 90) found.push(...(await env.DB.prepare(`${told()} AND p.remixed_from IN (${level.slice(i, i + 90).map((_, n) => `?${n + 3}`).join(',')})`).bind(asker ?? '', env.PLACE ?? '', ...level.slice(i, i + 90)).all<Work>()).results);
    level = [];
    for (const w of found) if (w.id !== root && !came.has(w.id)) { came.set(w.id, { from: w.remixed_from!, of: w.remixed_from === root ? w.remixed_version : came.get(w.remixed_from!)?.of ?? null, blank: Boolean(w.blank) }); level.push(w.id); }
  }
  const parents = new Set([...came.values()].map((w) => w.from)), at: Record<number, number> = {};
  let spun = 0;
  for (const [id, w] of came) if (!w.blank || parents.has(id)) { spun++; if (w.of !== null) at[w.of] = (at[w.of] ?? 0) + 1; }
  return { spun, at };
}

/** The likes and the words of these works, a Lounge copy's with its original's (copy.ts). */
async function lovedOf(db: D1Database, ids: readonly string[]): Promise<Map<string, { likes: number; said: number }>> {
  const of = new Map((await Promise.all(ids.map(async (id) => [[id, id], [await copyIdOf(id), id]] as const))).flat()), out = new Map(ids.map((id) => [id, { likes: 0, said: 0 }])), all = [...of.keys()];
  // D1 binds at most 100 values to one query.
  for (let i = 0; i < all.length; i += 90) {
    const part = all.slice(i, i + 90), holds = part.map(() => '?').join(',');
    const [likes, said] = await db.batch<{ page_id: string; n: number }>([db.prepare(`SELECT page_id, COUNT(*) AS n FROM marks WHERE kind = 'like' AND page_id IN (${holds}) GROUP BY page_id`).bind(...part), db.prepare(`SELECT page_id, COUNT(*) AS n FROM comments WHERE page_id IN (${holds}) GROUP BY page_id`).bind(...part)]);
    for (const r of likes!.results) out.get(of.get(r.page_id)!)!.likes += r.n;
    for (const r of said!.results) out.get(of.get(r.page_id)!)!.said += r.n;
  }
  return out;
}

/** What stands with a work, in the Lounge or in its person's Mine: the others of its line told there. */
export interface Pile { /** How many they are. */ n: number; /** The first work of the line, where that is another than this. */ root?: string; /** Who else made one of them, the latest first. */ by?: { name: string; face?: string }[]; /** The latest of them, for the shape of it. */ of: { cover?: string; color: string }[] }
const PILE_SHOWN = 2, PILE_BY = 3;

/**
 * The lines a person is told of, each work with the others of its own, in one read: the Lounge's where nobody is `asker`, their own
 * besides for them. `ids`: the works asked for, else every one. A work left out is not said to be, and nothing is joined through it, as
 * in lineOf; an unchanged copy is one of them only where something was made from it.
 */
export async function pilesOf(db: D1Database, place: string, ids?: readonly string[], asker = '', shown = PILE_SHOWN): Promise<Map<string, Pile>> {
  const all = new Map((await db.prepare(`${told()} AND (p.remixed_from IS NOT NULL OR EXISTS (SELECT 1 FROM pages k WHERE k.remixed_from = p.id)) ORDER BY p.made_at DESC, p.id`).bind(asker, place).all<Work>()).results.map((w) => [w.id, w]));
  for (let bare: Work | undefined; (bare = [...all.values()].find((w) => w.blank && ![...all.values()].some((o) => o.remixed_from === w.id)));) all.delete(bare.id);
  const byOf = (works: Work[]): Pick<Pile, 'by'> => {
    const by = asker ? [...new Map(works.filter((w) => w.made_by !== asker).map((w) => [w.made_by, { name: w.maker, ...(w.face ? { face: w.face } : {}) }])).values()].slice(0, PILE_BY) : [];
    return by.length ? { by } : {};
  };
  const lines = new Map<string, Work[]>(), out = new Map<string, Pile>(), asked = ids && new Set(ids);
  // Their own by its own id, anyone else's by the Lounge's.
  const as = (w: Work): string => (w.made_by === asker ? w.id : w.seen!);
  // One shown to them plays by a key of its own (stepsOf): here it is a colour.
  const face = (w: Work): Pile['of'][number] => { const cover = w.made_by === asker ? w.cover : w.shown ? null : w.seen_cover; return { color: w.color, ...(cover ? { cover: `/play/${as(w)}/assets/${cover}` } : {}) }; };
  for (const w of all.values()) {
    let top = w;
    for (let i = 0; i < DEEP && top.remixed_from && all.has(top.remixed_from); i++) top = all.get(top.remixed_from)!;
    lines.set(top.id, [...(lines.get(top.id) ?? []), w]);
  }
  for (const [top, works] of lines) for (const w of works.length > 1 ? works : []) if (!asked || asked.has(as(w)))
    out.set(as(w), { n: works.length - 1, ...(w.id === top ? {} : { root: as(all.get(top)!) }), ...byOf(works), of: works.filter((o) => o !== w).slice(0, shown).map(face) });
  return out;
}

/** One work of a branch, as a list draws it: it plays by its id. */
export interface Twig { id: string; title: string; color: string; cover?: string; maker: string; face?: string }
/** What stands above and below one work: what it was made from, and the works made from it, each with the first made from it in turn. */
export interface Branch { from?: Twig; /** The first of them: the asker's own, then the most loved. */ kids: (Twig & { next?: Twig })[]; /** Every work that came of it, however far down: what the list opens. */ n: number }
const KIDS = 4;

/**
 * The branch of each of these works, in one read, for a list that draws it under the work (the Lounge, a maker's page, a project's).
 * Only works that play for everyone are of it, so the number and what opens are the same for whoever asks; an unchanged copy is one only
 * where something was made from it. A work with nothing above or below it is left out. `ids`: originals' or their Lounge copies'.
 */
export async function branchesOf(db: D1Database, place: string, ids: readonly string[], asker = ''): Promise<Map<string, Branch>> {
  const [works, groups, mine] = await Promise.all([
    db.prepare(`${told()} AND q.id IS NOT NULL AND (p.remixed_from IS NOT NULL OR EXISTS (SELECT 1 FROM pages k WHERE k.remixed_from = p.id)) ORDER BY p.made_at DESC, p.id`).bind('', place).all<Work>(),
    groupsOf(db, ids), asker ? db.prepare('SELECT id FROM pages WHERE made_by = ?').bind(asker).all<{ id: string }>().then((r) => new Set(r.results.map((x) => x.id))) : new Set<string>(),
  ]);
  const all = new Map(works.results.map((w) => [w.id, w]));
  const under = new Map<string, Work[]>();
  for (const w of all.values()) if (w.remixed_from) under.set(w.remixed_from, [...(under.get(w.remixed_from) ?? []), w]);
  for (let bare: Work | undefined; (bare = [...all.values()].find((w) => w.blank && !under.get(w.id)?.length));) { all.delete(bare.id); under.set(bare.remixed_from!, under.get(bare.remixed_from!)!.filter((o) => o !== bare)); }
  const roots = new Map(ids.map((id) => [id, groups.get(id)![0]]));
  const loved = await lovedOf(db, [...new Set([...roots.values()].flatMap((r) => (under.get(r) ?? []).map((w) => w.id)))]);
  const sorted = (of: string): Work[] => [...(under.get(of) ?? [])].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || (loved.get(b.id)?.likes ?? 0) - (loved.get(a.id)?.likes ?? 0) || b.made_at - a.made_at);
  const twig = (w: Work): Twig => ({ id: w.seen!, title: w.seen_title, color: w.color, ...(w.seen_cover ? { cover: `/play/${w.seen}/assets/${w.seen_cover}` } : {}), maker: w.maker, ...(w.face ? { face: w.face } : {}) });
  const count = (of: string): number => { const seen = new Set([of]); for (const at of seen) for (const w of under.get(at) ?? []) seen.add(w.id); return seen.size - 1; };
  // The one a work was made from is told where it plays for everyone, whether or not it came of anything itself.
  const ups = [...new Set([...roots.values()].flatMap((r) => all.get(r)?.remixed_from ?? []))].filter((u) => !all.has(u));
  for (let i = 0; i < ups.length; i += 90) for (const w of (await db.prepare(`${told()} AND q.id IS NOT NULL AND p.id IN (${ups.slice(i, i + 90).map((_, n) => `?${n + 3}`).join(',')})`).bind('', place, ...ups.slice(i, i + 90)).all<Work>()).results) all.set(w.id, w);
  const out = new Map<string, Branch>();
  for (const [id, root] of roots) {
    const up = all.get(all.get(root)?.remixed_from ?? ''), kids = sorted(root).slice(0, KIDS);
    if (!up && !kids.length) continue;
    out.set(id, { ...(up ? { from: twig(up) } : {}), kids: kids.map((w) => { const next = sorted(w.id)[0]; return { ...twig(w), ...(next ? { next: twig(next) } : {}) }; }), n: count(root) });
  }
  return out;
}

/** What others made from this person's works and everyone may play, the latest first: `page` is the work itself, `id` what plays. An unchanged copy is none. */
export async function madeOf(db: D1Database, place: string, person: string, most: number): Promise<(Omit<Twig, 'next'> & { page: string; of: { id: string; title: string } })[]> {
  const rows = (await db.prepare(`SELECT w.*, o.title AS of_title FROM (${told()} AND q.id IS NOT NULL) w JOIN pages o ON o.id = w.remixed_from
    WHERE o.made_by = ?3 AND o.deleted_at IS NULL AND w.made_by != ?3 AND COALESCE(w.blank, 0) = 0 ORDER BY w.made_at DESC, w.id LIMIT ?4`).bind('', place, person, most).all<Work & { of_title: string }>()).results;
  return rows.map((w) => ({ page: w.id, id: w.seen!, title: w.seen_title, color: w.color, ...(w.seen_cover ? { cover: `/play/${w.seen}/assets/${w.seen_cover}` } : {}), maker: w.maker, ...(w.face ? { face: w.face } : {}), of: { id: w.remixed_from!, title: w.of_title } }));
}

/** What was said for a step, where a step is named by it. */
const begins = (words: string): string => { const all = [...words.replace(/\s+/g, ' ')]; return all.length > 200 ? all.slice(0, 199).join('') + '…' : all.join(''); };
/** A work's steps, the first first: every version kept of the asker's own; of anyone else's, the one that plays. */
async function stepsOf(env: Env, w: Work, own: boolean, said: ReadonlyMap<string, { words: string; proposed?: true; said: string | null }>): Promise<LineNode[]> {
  const place = { made_from: null, col: 0, row: 0 }, as = said.get(handleOf(w.id, 1)), at = own ? '' : w.shown ? await filesAt(env as LinkEnv & Env, { id: w.id, link_gen: w.link_gen ?? 0, lounge_at: null }) : `/play/${w.seen}/`;
  if (!own) return [{ page_id: w.seen!, version: null, handle: w.seen!, title: w.seen_title, at: w.made_at, current: true, maker: w.maker, ...(w.face ? { face: w.face } : {}), changed: as?.said ?? null, ...(as ? { words: begins(as.words) } : {}), ...(w.remix_ok || w.shown ? { open: true as const } : {}), ...(w.seen_cover ? { picture: `${at}assets/${w.seen_cover}` } : {}), ...place }];
  return (await historyOf(env, w)).reverse().map((v) => ({ page_id: w.id, version: v.version, handle: handleOf(w.id, v.version), title: v.title, at: v.at, current: v.current, by: v.by, ...(v.model ? { model: v.model, ...(v.thinking ? { thinking: v.thinking } : {}) } : {}), changed: v.message, ...(said.has(handleOf(w.id, v.version)) ? { words: begins(said.get(handleOf(w.id, v.version))!.words), ...(said.get(handleOf(w.id, v.version))!.proposed ? { proposed: true as const } : {}) } : {}), open: true, ...(v.kept ? { kept: true as const } : {}), ...(v.picture ? { picture: v.picture } : {}), ...place }));
}
