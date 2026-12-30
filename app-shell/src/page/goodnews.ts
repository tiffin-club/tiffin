import { shownName, shownPicture } from '../account/shown.js';
import { SHARED } from './copy.js';
import { COPIED } from './remix.js';
import { HELD } from './report.js';

/*
 * One piece of good news for a person, read from what others really did with their works: a work made from one of theirs,
 * else a comment under one, else likes. Nothing that asks something of them and nothing that failed is news. Only what plays
 * for everyone is told, and what they have been shown is not brought again (news_seen).
 */
/** How far back a person who has seen none is told of. */
const BACK = 14 * 24 * 3_600_000;

export interface GoodNews {
  kind: 'made' | 'comment' | 'liked'; /** When it happened: what is sent back as seen. */ at: number;
  /** What plays: the work made from theirs, or theirs that was spoken of. */ page: string; title: string; color: string; cover?: string;
  who?: { name: string; picture: string }; /** Theirs that it was made from. */ of?: { id: string; title: string; color: string; cover?: string }; text?: string; /** How many liked it since. */ n?: number;
}
interface Row { at: number; page: string; title: string; color: string; cover: string | null; who: string; picture: string | null; of_id: string | null; of_title: string | null; of_color?: string | null; of_cover?: string | null; text: string | null; n: number | null }

const live = (a: string): string => `${a}.hidden_at IS NULL AND ${a}.disabled_at IS NULL AND ${a}.deleted_at IS NULL AND ${a}.id NOT IN (${HELD})`;
// ?1 the person, ?2 the place, ?3 since when. `p`: theirs, an original; `q`: what plays of a work for everyone.
const mine = `p.made_by = ?1 AND p.place = ?2 AND p.origin NOT IN ('${SHARED}', 'journal') AND p.deleted_at IS NULL AND p.disabled_at IS NULL`;
const up = (of: string): string => `(SELECT c.id FROM pages c WHERE (c.id = ${of}.id OR c.copy_of = ${of}.id) AND c.lounge_at IS NOT NULL AND ${live('c')} LIMIT 1)`;

const made = (): string => `SELECT q.lounge_at AS at, q.id AS page, q.title, q.color, q.cover, ${shownName('a')} AS who, ${shownPicture('a')} AS picture, p.id AS of_id, p.title AS of_title, p.color AS of_color, p.cover AS of_cover, NULL AS text, NULL AS n
  FROM pages p JOIN pages k ON k.remixed_from = p.id AND k.made_by != ?1 AND k.origin != '${SHARED}' JOIN pages q ON q.id = ${up('k')} JOIN people a ON a.id = k.made_by
  WHERE ${mine} AND q.lounge_at > ?3
    AND NOT COALESCE((SELECT COUNT(*) = 1 AND MAX(v.by) = 'person' AND MAX(v.message) LIKE '${COPIED}%' FROM page_versions v WHERE v.page_id = k.id), 0)
  ORDER BY q.lounge_at DESC LIMIT 1`;
const COMMENT = `SELECT m.at, q.id AS page, q.title, q.color, q.cover, ${shownName('a')} AS who, ${shownPicture('a')} AS picture, NULL AS of_id, NULL AS of_title, m.text, NULL AS n
  FROM pages p JOIN pages q ON q.id = ${up('p')} JOIN comments m ON m.page_id IN (p.id, q.id) AND m.person_id != ?1 JOIN people a ON a.id = m.person_id
  WHERE ${mine} AND m.at > ?3 AND NOT EXISTS (SELECT 1 FROM comment_reports x WHERE x.comment_id = m.id AND x.person_id = ?1)
  ORDER BY m.at DESC LIMIT 1`;
const LIKED = `SELECT MAX(m.at) AS at, q.id AS page, q.title, q.color, q.cover, '' AS who, NULL AS picture, NULL AS of_id, NULL AS of_title, NULL AS text, COUNT(*) AS n
  FROM pages p JOIN pages q ON q.id = ${up('p')} JOIN marks m ON m.page_id IN (p.id, q.id) AND m.kind = 'like' AND m.person_id != ?1
  WHERE ${mine} AND m.at > ?3 GROUP BY p.id ORDER BY at DESC LIMIT 1`;

export async function goodNewsOf(db: D1Database, person: string, place: string, now = Date.now()): Promise<GoodNews | null> {
  const seen = (await db.prepare('SELECT at FROM news_seen WHERE person_id = ?').bind(person).first<{ at: number }>())?.at;
  const since = seen ?? now - BACK;
  for (const [kind, sql] of [['made', made()], ['comment', COMMENT], ['liked', LIKED]] as const) {
    const r = await db.prepare(sql).bind(person, place, since).first<Row>();
    if (!r) continue;
    return { kind, at: r.at, page: r.page, title: r.title, color: r.color, ...(r.cover ? { cover: `/play/${r.page}/assets/${r.cover}` } : {}),
      ...(r.who ? { who: { name: r.who, picture: r.picture ?? '' } } : {}), ...(r.of_id ? { of: { id: r.of_id, title: r.of_title!, color: r.of_color!, ...(r.of_cover ? { cover: `/play/${r.of_id}/assets/${r.of_cover}` } : {}) } } : {}), ...(r.text !== null ? { text: r.text } : {}), ...(r.n !== null ? { n: r.n } : {}) };
  }
  return null;
}

/** They have been shown what happened up to `at`; never a time still to come, and never back. */
export async function sawNews(db: D1Database, person: string, at: number, now = Date.now()): Promise<void> {
  await db.prepare('INSERT INTO news_seen (person_id, at) VALUES (?, ?) ON CONFLICT (person_id) DO UPDATE SET at = MAX(at, excluded.at)').bind(person, Math.min(at, now)).run();
}
