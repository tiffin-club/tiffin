/*
 * The talk with the tiffin agent, kept (owner 12-09: "B로 해야하는 의무가 있을걸? 그리고 그것이 개선에 도움이 될걸?").
 * The server writes each line as it is said, never trusting a window to: the person's words when they reach it, the
 * agent's when they are whole. Every window and device the person has open reads the lines after its cursor, and skips
 * the ones it said itself (`win`).
 */

/** A window's own id, made when it opens: lines it said come back to it without showing twice. */
export const WIN_RE = /^w_[A-Za-z0-9]{8,32}$/;
const AFTER_MAX = 50, TEXT_MAX = 4000;
/** How many of the last lines a window gets back when it opens (owner 12-10: a reload kept the talk but showed none of it). */
export const RESTORED = 40;

/** What the agent showed with its words. */
export interface Shows { offers?: string[]; unsure?: string; store?: { url: string; name: string }; visual?: string; /** The agent asked about Google in this line (kept, so it can tell how long ago). */ google?: boolean }
/** One line of the talk, as every window reads it. */
export interface TalkLine extends Shows { n: number; win: string; who: 'me' | 'agent'; text: string; att?: number; tap?: boolean; at: number }
interface Row { n: number; win: string; who: 'me' | 'agent'; text: string; att: number; tap: number; shows: string | null; at: number }

export const winOf = (request: Request): string => {
  const w = request.headers.get('x-tiffin-window') ?? '';
  return WIN_RE.test(w) ? w : '';
};

/** Keeps one line; its cursor. */
export async function keepLine(db: D1Database, personId: string, win: string, line: { who: 'me' | 'agent'; text: string; att?: number; tap?: boolean; shows?: Shows }, at = Date.now()): Promise<number> {
  const shows = line.shows && Object.keys(line.shows).length ? JSON.stringify(line.shows) : null;
  const r = await db.prepare('INSERT INTO talk_lines (person_id, win, who, text, att, tap, shows, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING n')
    .bind(personId, win, line.who, line.text.slice(0, TEXT_MAX), Math.min(Math.max(line.att ?? 0, 0), 9), line.tap ? 1 : 0, shows, at).first<{ n: number }>();
  return r?.n ?? 0;
}

const lineOf = (r: Row): TalkLine => ({
  n: r.n, win: r.win, who: r.who, text: r.text, at: r.at,
  ...(r.att ? { att: r.att } : {}), ...(r.tap ? { tap: true } : {}), ...(r.shows ? JSON.parse(r.shows) as Shows : {}),
});

/**
 * The lines after a cursor. With none, a window just opened (or the app was reloaded): it gets the last RESTORED lines
 * back, oldest first, and reads on from the last one.
 */
export async function linesAfter(db: D1Database, personId: string, after: number | null): Promise<{ lines: TalkLine[]; cursor: number }> {
  if (after === null) {
    const rows = (await db.prepare('SELECT * FROM talk_lines WHERE person_id = ? ORDER BY n DESC LIMIT ?').bind(personId, RESTORED).all<Row>()).results.reverse();
    return { lines: rows.map(lineOf), cursor: rows.at(-1)?.n ?? 0 };
  }
  const rows = (await db.prepare('SELECT * FROM talk_lines WHERE person_id = ? AND n > ? ORDER BY n LIMIT ?').bind(personId, after, AFTER_MAX).all<Row>()).results;
  return { lines: rows.map(lineOf), cursor: rows.at(-1)?.n ?? after };
}

/**
 * How long the talk is kept (owner 12-10): a window opens on the last RESTORED lines and reads on from there, so lines
 * past this serve no purpose and are deleted (PIPA art. 21, GDPR 5(1)(e); docs/research/talk-retention-law.md).
 */
export const TALK_DAYS = 30;

/** Deletes every person's lines older than TALK_DAYS (`at` is ms); run on the keeper's tick. */
export async function forgetOld(db: D1Database, now = Date.now()): Promise<void> {
  await db.prepare('DELETE FROM talk_lines WHERE at < ?').bind(now - TALK_DAYS * 86_400_000).run();
}

/**
 * The working screen the agent drew in the last few lines of a person's talk, if it drew one: a page made now builds
 * on it (src/page/make.ts), so what was worked out in the talk is not drawn again from nothing.
 */
export async function recentVisual(db: D1Database, personId: string, within = 6): Promise<string | undefined> {
  const rows = (await db.prepare('SELECT who, shows FROM talk_lines WHERE person_id = ? ORDER BY n DESC LIMIT ?').bind(personId, within).all<{ who: string; shows: string | null }>()).results;
  for (const r of rows) {
    if (r.who !== 'agent' || !r.shows) continue;
    const v = (JSON.parse(r.shows) as Shows).visual;
    if (typeof v === 'string' && v) return v;
  }
  return undefined;
}
