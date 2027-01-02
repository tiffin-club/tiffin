import { cookieOf, sessionHash, SESS } from '../account/auth.js';
import type { Chain } from '../play/chain.js';
import { VERSION, type WordsNow } from '../tongue/keep.js';
import { REPORTED_CHILD } from './report.js';
import { stampOf, type Files } from './versions.js';

/*
 * All a play asks of the database, in one read: whether the page plays at all, for whom, which files it has, and what this
 * person saw of it. The page's html reads it anew every time. Its files, asked for a moment later, go by what was read
 * then, for FILES_MS: so a page stopped, taken out or reported stops playing at once, and its files within FILES_MS.
 */
export const FILES_MS = 10_000;
/** The pages remembered at once, the oldest forgotten first. */
const REMEMBERED = 500;

/** What is so of a page, whoever asks. */
export interface PageNow {
  id: string; place: string; made_by: string; cover: string | null; lounge_at: number | null; link_gen: number;
  kit: string | null; datasets: string | null;
  /** Taken down, in the Trash. */ gone: boolean; /** Reported as endangering a child, and no person has decided. */ held: boolean;
  /** Its files by content (versions.ts stampOf). */ stamp: string | null; /** Those it asks for as it starts (weight.ts). */ chain: Chain | null;
  /** Its change that waits (next.ts), and the key that opens a stuck page to a person at tiffin (checks.ts). */ next: string | null; /** That change waits for its owner's word: the look is of the page. */ rests: number; checked: string | null; view: string | null;
  /** How its translations stand (tongue/keep.ts); null where it has none yet. */ words: WordsNow | null;
  /** When this was read. */ at: number;
}
/** And of the person asking. */
export interface PlayNow extends PageNow { viewer: string | null; /** They saved it by its live link. */ kept: boolean; /** The items they saw of it (fresh.ts). */ seen: string[] | null }

/** Put together when it is first asked: report.ts may be read after this file. */
let asked: string | null = null;
const sql = (): string => asked ??= `SELECT p.id, p.place, p.made_by, p.cover, p.link_gen, p.datasets, p.chain, t.kit,
    COALESCE(p.lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = p.take_of)) AS lounge_at,
    p.disabled_at IS NOT NULL OR p.deleted_at IS NOT NULL AS gone, EXISTS (${REPORTED_CHILD('p.id')}) AS held,
    (SELECT v.files FROM page_versions v WHERE v.page_id = p.id ORDER BY v.version DESC LIMIT 1) AS files,
    c.next, CASE WHEN c.yours = 1 THEN 1 ELSE 0 END AS rests, c.state AS checked, c.view, s.person_id AS viewer,
    CASE WHEN w.page_id IS NULL THEN NULL ELSE json_object('now', w.version = ${VERSION('p.id')}, 'engine', w.engine, 'state', w.state, 'next_at', w.next_at, 'made', w.made, 'at', w.at) END AS words,
    EXISTS (SELECT 1 FROM kept_pages k WHERE k.person_id = s.person_id AND k.page_id = p.id AND k.gen = p.link_gen AND k.gen > 0) AS kept,
    (SELECT e.items FROM page_seen e WHERE e.page_id = p.id AND e.person_id = s.person_id) AS seen
  FROM pages p LEFT JOIN tracks t ON t.id = p.track_id LEFT JOIN page_checks c ON c.page_id = p.id LEFT JOIN page_words w ON w.page_id = p.id
    LEFT JOIN sessions s ON s.token_hash = ?2 AND s.expires_at > ?3 WHERE p.id = ?1`;

const read = new WeakMap<D1Database, Map<string, PageNow>>();

/** The page as it is now, and what is this person's of it; null for no such page. */
export async function playNow(db: D1Database, request: Request, id: string, now = Date.now()): Promise<PlayNow | null> {
  const token = cookieOf(request, SESS);
  const r = await db.prepare(sql()).bind(id, token ? await sessionHash(token) : null, now).first<Omit<PlayNow, 'gone' | 'held' | 'kept' | 'seen' | 'stamp' | 'chain' | 'at' | 'words'> & { chain: string | null; gone: number; held: number; kept: number; seen: string | null; files: string | null; words: string | null }>();
  const pages = read.get(db) ?? new Map<string, PageNow>();
  read.set(db, pages);
  if (!r) { pages.delete(id); return null; }
  const { viewer, kept, seen, files, words, ...rest } = r;
  const page: PageNow = { ...rest, gone: r.gone === 1, held: r.held === 1, chain: JSON.parse(r.chain ?? 'null') as Chain | null, words: words === null ? null : JSON.parse(words) as WordsNow, stamp: await stampOf(JSON.parse(files ?? '{}') as Files), at: now };
  // Two reads at once may answer in either order: the later one stands.
  if ((pages.get(id)?.at ?? 0) <= now) { pages.delete(id); pages.set(id, page); }
  if (pages.size > REMEMBERED) pages.delete(pages.keys().next().value!);
  return { ...page, viewer, kept: kept === 1, seen: seen === null ? null : JSON.parse(seen) as string[] };
}

/** The page as its html, or a file of it, last read it here, while that is new enough for a file. */
export function playedLately(db: D1Database, id: string, now = Date.now()): PlayNow | null {
  const p = read.get(db)?.get(id);
  return p && now - p.at < FILES_MS ? { ...p, viewer: null, kept: false, seen: null } : null;
}
