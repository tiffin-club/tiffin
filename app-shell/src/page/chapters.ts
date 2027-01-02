/*
 * A tiffin as a magazine (owner 2026-12-20, plan items 3 and 5): its chapters, first to latest, for the sheet Focus and Mine
 * open on it; the tiffins a person keeps in Mine, as covers (their own, and those they saved); and saving one. Saving keeps
 * their way back to the tiffin; it copies nothing. Someone else's tiffin shows only the chapters its maker sent to the Lounge.
 */
import { pilesOf, type Pile } from './line.js';
import { WAITS_FOR_WORD } from './next.js';
import { HELD } from './report.js';
import { featRead, type Feat, type Kind } from './feat.js';
import { madeFrom, type MadeWith } from './meta.js';
import { madeAt, SHARED } from './copy.js';
import { bundleKind, type BundleKind } from './bundlekind.js';

/** A chapter as the app lists it (web/src/api.ts PageInfo). */
export type ChapterOut = { id: string; title: string; tiffin: string; tr: string; made: number; color: string; likes: number; cover?: string; lounge?: true; feat?: Feat; /** The person asking has looked at it (page_seen). */ seen?: true; /** Its maker's own: the model it was made with last. */ model?: string };
type Row = { id: string; title: string; subject: string; tr: string; made_at: number; color: string; cover: string | null; lounge_at: number | null; feat: string | null; seen: number | null; likes: number; models: string | null; thinking: string | null; reported: number | null; remixed_from: string | null };
/** What people liked of it, its Lounge copy's with it (copy.ts). */
const LIKES = (p: string): string => `(SELECT COUNT(*) FROM marks k WHERE k.kind = 'like' AND (k.page_id = ${p}.id OR k.page_id IN (SELECT c.id FROM pages c WHERE c.copy_of = ${p}.id)))`;
const lastModel = (r: { models: string | null; thinking: string | null; reported: number | null }): string | undefined => madeFrom(r)?.models.at(-1);
const out = (r: Row): ChapterOut => ({ id: r.id, title: r.title, tiffin: r.subject, tr: r.tr, made: r.made_at, color: r.color, likes: r.likes, ...(lastModel(r) ? { model: lastModel(r)! } : {}), ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.lounge_at ? { lounge: true as const } : {}), ...(featRead(r.feat) ? { feat: featRead(r.feat)! } : {}), ...(r.seen ? { seen: true as const } : {}) });

/** Only bounds a runaway tiffin: at 60 the latest chapters of a longer one were left out while its cover counted them. */
export const CHAPTERS_SHOWN = 1000;

/** A tiffin's chapters, first to latest: all its maker's own for its maker but those they hid from Mine, as Mine counts them
 *  (mineTiffins); for anyone else those in the Lounge. Null for none to show, and for a tiffin of another place. */
export async function chaptersOf(db: D1Database, tr: string, personId: string | null, place: string): Promise<{ tiffin: { id: string; subject: string; own: boolean; saved: boolean; kind: BundleKind }; chapters: ChapterOut[] } | null> {
  const t = await db.prepare('SELECT id, subject, person_id FROM tracks WHERE id = ? AND place = ?').bind(tr, place).first<{ id: string; subject: string; person_id: string }>();
  if (!t) return null;
  const own = personId !== null && t.person_id === personId;
  // A maker's Lounge copies (copy.ts) are the same works as their pages: the maker sees each once, the others see the copies.
  const rows = (await db.prepare(`SELECT p.id, p.title, t.subject, t.id AS tr, ${madeAt('p')} AS made_at, p.color, p.cover, p.lounge_at, p.feat, (SELECT 1 FROM page_seen s WHERE s.page_id = p.id AND s.person_id = ?) AS seen, ${LIKES('p')} AS likes, m.models, m.thinking, m.reported, p.remixed_from FROM pages p JOIN tracks t ON t.id = p.track_id LEFT JOIN page_meta m ON m.page_id = p.id ${own ? '' : 'AND 0'}
      WHERE p.track_id = ? AND p.place = ? AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.take_of IS NULL
      AND ${own ? 'p.origin != ? AND p.mine_hidden_at IS NULL' : `p.lounge_at IS NOT NULL AND ? IS NOT NULL AND p.id NOT IN (${HELD})`} ORDER BY made_at, p.rowid LIMIT ?`).bind(personId, tr, place, SHARED, CHAPTERS_SHOWN).all<Row>()).results;
  if (!rows.length) return null;
  const saved = personId ? Boolean(await db.prepare('SELECT 1 FROM saved_tiffins WHERE person_id = ? AND track_id = ?').bind(personId, tr).first()) : false;
  return { tiffin: { id: t.id, subject: t.subject, own, saved, kind: bundleKind(t.subject, rows.map((r) => ({ id: r.id, title: r.title, made: r.made_at, from: r.remixed_from, ...(lastModel(r) ? { model: lastModel(r)! } : {}) }))) }, chapters: rows.map(out) };
}

/** One chapter as a cover shows it. */
type Face = { id: string; title: string; color: string; cover?: string };

/** A tiffin's cover in Mine. `latest` is when it last moved: a page of it sent or changed, or something said to one that waits for an AI. Its own face (`id`, `title`, `color`, `cover`) is the chapter to go on from: the one the person
 *  looked at last, or the first where they have looked at none; `at` is where that one stands, from 1. A tiffin whose chapters are
 *  all one line is one work, whatever its versions: it counts as one, and its face is the latest. */
export type Cover = Face & { /** What was asked for the version now standing, by the person whose work it is. */ words?: string; /** The model its latest was made with, and what it holds (feat.ts): their own works, for the filter. */ madeWith?: MadeWith; has?: Kind[];  tr: string; subject: string; own: boolean; count: number; latest: number; at: number;
  /** Its latest chapters, newest first: what a tiffin of several shows before it is laid out (web/src/MineCovers.tsx). */
  faces: Face[];
  /** All of its chapters, first to latest, so Mine lays them out with nothing more to ask. */
  line: (Face & { made: number; likes: number; model?: string; lounge?: true; seen?: true; yours?: true })[];
  /** Of a tiffin of several: how it is laid out (bundlekind.ts). */ kind?: BundleKind;
  /** How many of its chapters the person has seen (page_seen), whether its latest is still new to them, and when its first chapter came: Mine's shelves (web/src/shelves.ts). */
  seen: number; fresh: boolean; began: number;
  /** It is one line of more than one step (line.ts): one work. `pile`: the other works of that line, where there are any; `was`: the page as it was before, the latest first. */ lined?: true; pile?: Pile; was?: Pile['of'];
  /** Every page in it is a spin-off. */ spun?: true;
  /** Its own page's versions, where it has more than the one. */ versions?: number;
  /** A change an app sent to one of its pages waits for their word (confirm.ts). */ yours?: true; /** The AI it came from. */ from?: string; /** The change that waits for their word, which `cover`, `words` and `versions` are already of (src/page/waiting.ts); `plays`, the picture everyone else has. */ waits?: { at: number; picture?: string; said?: string; plays: string | null };
  /** The group their agent put it in, and where that one stands among the groups (groups.ts); none where it stands in no group. */
  group?: { name: string; at: number } };

/** Most chapters a cover's mosaic shows, and most earlier versions that stand behind a page. */
const FACES = 4, WAS = 4;

/** The tiffins in a person's Mine: their own (with any page), then those they saved, latest chapter first. All of them
 * (P2-20, audit 12-21: Mine stopped at 60 without a word); 10,000 chapters only bounds a runaway account. */
export async function mineTiffins(db: D1Database, personId: string, place = ''): Promise<Cover[]> {
  const [read, piles, before, asked] = await Promise.all([db.prepare(`SELECT t.id AS tr, t.subject, t.person_id = ?1 AS own, p.id, p.title, p.color, p.cover, ${madeAt('p')} AS made_at, p.lounge_at, p.remixed_from, p.feat, m.models, m.thinking, m.reported, ${LIKES('p')} AS likes, (SELECT COUNT(*) FROM page_versions v WHERE v.page_id = p.id AND p.made_by = ?1) AS changed, (SELECT 1 FROM page_checks c WHERE c.page_id = p.id AND p.made_by = ?1 AND ${WAITS_FOR_WORD}) AS yours, (SELECT k.app FROM page_checks c JOIN asks k ON k.page_id = p.id AND k.made_id = p.id AND k.person_id = ?1 AND k.state = 'done' WHERE c.page_id = p.id AND p.made_by = ?1 AND ${WAITS_FOR_WORD} ORDER BY k.ended_at DESC LIMIT 1) AS came_from, s.at AS seen_at,
      MAX(p.made_at, COALESCE((SELECT MAX(v.at) FROM page_versions v WHERE v.page_id = p.id AND p.made_by = ?1 AND v.by != 'tiffin'), 0), COALESCE((SELECT MAX(k.at) FROM asks k WHERE k.page_id = p.id AND k.person_id = ?1 AND k.state IN ('waiting', 'taken')), 0), COALESCE((SELECT c.at FROM page_checks c WHERE c.page_id = p.id AND p.made_by = ?1 AND ${WAITS_FOR_WORD}), 0)) AS moved, g.name AS grp, g.pos
    FROM tracks t JOIN pages p ON p.track_id = t.id LEFT JOIN page_seen s ON s.page_id = p.id AND s.person_id = ?1 LEFT JOIN page_meta m ON m.page_id = p.id AND p.made_by = ?1 LEFT JOIN mine_groups g ON g.track_id = t.id AND g.person_id = ?1
    WHERE p.place = ?2 AND p.hidden_at IS NULL AND (p.mine_hidden_at IS NULL OR t.person_id != ?1) AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.take_of IS NULL
      AND ((t.person_id = ?1 AND p.made_by = ?1 AND p.origin != ?3) OR (p.lounge_at IS NOT NULL AND p.id NOT IN (${HELD}) AND (t.id IN (SELECT track_id FROM saved_tiffins WHERE person_id = ?1) OR t.id IN (SELECT q.track_id FROM kept_pages k JOIN pages q ON q.id = k.page_id WHERE k.person_id = ?1))))
    ORDER BY own DESC, made_at DESC, p.rowid DESC LIMIT 10000`).bind(personId, place, SHARED).all<{ came_from: string | null; tr: string; subject: string; own: number; id: string; title: string; color: string | null; cover: string | null; made_at: number; lounge_at: number | null; remixed_from: string | null; feat: string | null; models: string | null; thinking: string | null; reported: number | null; likes: number; changed: number; yours: number | null; moved: number; seen_at: number | null; grp: string | null; pos: number | null }>(), pilesOf(db, place, undefined, personId, 4),
    db.prepare(`SELECT page_id, version, color, pictured FROM (SELECT v.page_id, v.version, v.color, v.shot != '' OR EXISTS (SELECT 1 FROM json_each(v.files) f WHERE f.key = v.cover) AS pictured, ROW_NUMBER() OVER (PARTITION BY v.page_id ORDER BY v.version DESC) AS back
      FROM page_versions v JOIN pages p ON p.id = v.page_id WHERE p.made_by = ?1 AND p.place = ?2 AND p.deleted_at IS NULL) WHERE back BETWEEN 2 AND ${WAS + 1} ORDER BY page_id, version DESC`).bind(personId, place).all<{ page_id: string; version: number; color: string | null; pictured: number | null }>(),
    db.prepare("SELECT made_id, words FROM asks WHERE person_id = ?1 AND state = 'done' AND made_id IS NOT NULL AND made_version = (SELECT MAX(v.version) FROM page_versions v WHERE v.page_id = made_id) ORDER BY ended_at").bind(personId).all<{ made_id: string; words: string }>()]), rows = read.results;
  const said = new Map(asked.results.map((a) => [a.made_id, a.words]));
  const was = new Map<string, Pile['of']>();
  for (const v of before.results) was.set(v.page_id, [...(was.get(v.page_id) ?? []), { color: v.color || '#111', ...(v.pictured ? { cover: `/api/pages/${v.page_id}/versions/${v.version}/picture` } : {}) }]);
  // Latest first within a tiffin, and the tiffins in the order of their latest: the Map keeps it.
  const by = new Map<string, typeof rows>();
  for (const r of rows) by.get(r.tr)?.push(r) ?? by.set(r.tr, [r]);
  const face = (r: (typeof rows)[number]): Face => ({ id: r.id, title: r.title, color: r.color || '#111', ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}) });
  return [...by.values()].map((all) => {
    const top = all[0]!, first = all[all.length - 1]!;
    const pile = piles.get(top.id), lined = (pile || top.changed > 1) && new Set(all.map((r) => piles.get(r.id)?.root ?? r.id)).size === 1, works = lined ? [top] : all;
    const on = lined ? top : all.reduce((a, b) => ((b.seen_at ?? 0) > (a.seen_at ?? 0) ? b : a), first);
    const like = top.own ? { ...(said.has(on.id) ? { words: said.get(on.id)! } : {}), ...(madeFrom(top) ? { madeWith: madeFrom(top)! } : {}), has: featRead(top.feat)?.has ?? [] } : {};
    return { ...face(on), ...like, tr: top.tr, subject: top.subject, own: Boolean(top.own), count: works.length, latest: Math.max(...all.map((r) => r.moved)), at: works.length - works.indexOf(on),
      ...(lined ? { lined: true as const, ...(top.changed > 1 ? { versions: Number(top.changed) } : {}), ...(pile ? { pile } : {}), ...(was.has(top.id) ? { was: was.get(top.id)! } : {}) } : {}), faces: works.slice(0, FACES).map(face), ...(works.length > 1 ? { kind: bundleKind(top.subject, all.map((r) => ({ id: r.id, title: r.title, made: r.made_at, from: r.remixed_from, ...(lastModel(r) ? { model: lastModel(r)! } : {}) }))) } : {}), line: all.map((r) => ({ ...face(r), made: r.made_at, likes: r.likes, ...(lastModel(r) ? { model: lastModel(r)! } : {}), ...(r.lounge_at ? { lounge: true as const } : {}), ...(r.seen_at !== null ? { seen: true as const } : {}), ...(r.yours ? { yours: true as const } : {}) })).reverse(), seen: works.filter((r) => r.seen_at !== null).length, fresh: top.seen_at === null, began: first.made_at, ...(all.every((r) => r.remixed_from !== null) ? { spun: true as const } : {}), ...(all.some((r) => r.yours) ? { yours: true as const } : {}), ...(top.came_from ? { from: top.came_from } : {}),
      ...(top.grp !== null ? { group: { name: top.grp, at: top.pos! } } : {}) };
  });
}

/** Saves a tiffin to a person's Mine, or lets it go. Only a tiffin of this place with a chapter in the Lounge can be saved. */
export async function saveTiffin(db: D1Database, personId: string, tr: string, on: boolean, place: string, now = Date.now()): Promise<boolean> {
  if (await db.prepare('SELECT 1 FROM tracks WHERE id = ? AND place != ?').bind(tr, place).first()) return false;
  if (!on) { await db.prepare('DELETE FROM saved_tiffins WHERE person_id = ? AND track_id = ?').bind(personId, tr).run(); return true; }
  if (!(await db.prepare('SELECT 1 FROM pages WHERE track_id = ? AND lounge_at IS NOT NULL AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL LIMIT 1').bind(tr).first())) return false;
  await db.prepare('INSERT INTO saved_tiffins (person_id, track_id, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(personId, tr, now).run();
  return true;
}

/** A page its owner hid from Mine (D3), as Profile → Hidden lists it. */
export type HiddenPage = { id: string; title: string; tiffin: string; color: string; cover?: string };

/** The person's own pages hidden from Mine, the latest hidden first: what Profile → Hidden shows them again from. */
export async function hiddenOf(db: D1Database, personId: string, place = ''): Promise<HiddenPage[]> {
  const rows = (await db.prepare(`SELECT p.id, p.title, t.subject, p.color, p.cover FROM pages p JOIN tracks t ON t.id = p.track_id
    WHERE p.made_by = ? AND p.place = ? AND p.mine_hidden_at IS NOT NULL AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND p.origin != ?
    ORDER BY p.mine_hidden_at DESC LIMIT 200`).bind(personId, place, SHARED).all<{ id: string; title: string; subject: string; color: string; cover: string | null }>()).results;
  return rows.map((r) => ({ id: r.id, title: r.title, tiffin: r.subject, color: r.color, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}) }));
}
