import { plain } from '../safety/outside.js';

/*
 * What is said back and forth over an ask (CONTEXT.md Ask) once an AI of the person's is at it, one table of lines in the order they
 * came: what the AI says to them, in its own words; what they add, which it is given with whatever it calls next; and what it did here
 * for it, from the calls themselves. Nothing is a line that did not happen, and nobody but the person reads them.
 */
export interface Line { who: 'ai' | 'person' | 'did'; words: string; at: number; app?: string; /** What they added: when the AI was given it. */ told?: number }
/** How long one word of an AI's is, in letters, and how many of them an ask takes. */
export const SAY_MAX = 500, SAYS_MOST = 40;
/** Words as they were said or pasted: their lines stand, and no more than one empty between them. */
export const linesOf = (said: unknown): string => (typeof said === 'string' ? said : '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const DID: Record<string, string> = { get_page_source: 'read', get_page_version: 'read', tiffin_pages: 'read', find_in_lounge: 'studied', find_capabilities: 'studied', look_at_page: 'studied', watch_video: 'studied', preview_page: 'played', update_page: 'sent', publish_page: 'sent' };
/** What a call of an AI's is, to the person who waits for it; none where it says nothing of their work. */
export const didOf = (tool: string): string | null => (Object.hasOwn(DID, tool) ? DID[tool]! : null);

const put = (db: D1Database, ask: string, who: Line['who'], app: string | null, words: string, now: number, only = ''): D1PreparedStatement =>
  db.prepare(`INSERT INTO ask_lines (ask_id, n, at, who, app, words) SELECT ?1, COALESCE(MAX(n), 0) + 1, ?2, ?3, ?4, ?5 FROM ask_lines WHERE ask_id = ?1 HAVING 1 = 1 ${only}`).bind(ask, now, who, app, words);

/** The AI that has an ask says something to the person. False where it has said all an ask takes. */
export async function sayBack(db: D1Database, ask: string, app: string, said: unknown, now = Date.now()): Promise<boolean> {
  const words = [...linesOf(plain(String(said ?? '')))].slice(0, SAY_MAX).join('');
  return Boolean(words) && ((await put(db, ask, 'ai', app, words, now, `AND (SELECT COUNT(*) FROM ask_lines WHERE ask_id = ?1 AND who = 'ai') < ${SAYS_MOST}`).run()).meta.changes ?? 0) > 0;
}
/** The person adds to what they said. */
export const addTo = async (db: D1Database, ask: string, words: string, now = Date.now()): Promise<void> => { await put(db, ask, 'person', null, words, now).run(); };

/** What an app just did here, on the ask it did it for: the one it names, or that of the page it names; a page of no ask is none's, and where it names none, the one ask it has. */
export async function didFor(db: D1Database, person: string, app: string, tool: string, args: Record<string, unknown>, now = Date.now()): Promise<void> {
  const did = didOf(tool); if (!did) return;
  const of1 = (kind: RegExp, ...all: unknown[]): string | null => all.map((v) => (typeof v === 'string' ? kind.exec(v.trim())?.[0] : undefined)).find((v) => v) ?? null, page = of1(/^pg_[a-z0-9]+/, args.id, args.made_from, args.tiffin), named = of1(/^ak_[a-z0-9]+/, args.ask, args.tiffin);
  const open = (await db.prepare("SELECT id, page_id, seen_id FROM asks WHERE person_id = ?1 AND app = ?2 AND (state = 'taken' OR (state = 'done' AND ended_at > ?3)) ORDER BY taken_at DESC").bind(person, app, now - 60_000).all<{ id: string; page_id: string; seen_id: string }>()).results;
  const of = named ? open.find((a) => a.id === named) : page ? open.find((a) => a.page_id === page || a.seen_id === page) : did !== 'sent' && open.length === 1 ? open[0] : undefined;
  // The same thing over again is one thing.
  if (of) await put(db, of.id, 'did', app, did, now, "AND COALESCE((SELECT words FROM ask_lines WHERE ask_id = ?1 AND who <> 'person' ORDER BY n DESC LIMIT 1), '') <> ?5").run();
}

export interface Added { ask: string; n: number; words: string }
/** What the person added to what an app has, that it was not given: given to it now. `ask`: all that was added to that one, given before or not, for an app that takes it. */
export async function hearMore(db: D1Database, person: string, app: string, ask: string | null = null, now = Date.now()): Promise<Added[]> {
  const r = await db.prepare(`UPDATE ask_lines SET told_at = ?1 WHERE who = 'person' AND ${ask ? 'ask_id = ?4' : 'told_at IS NULL'} AND ask_id IN (SELECT id FROM asks WHERE person_id = ?2 AND app = ?3 AND state IN ('taken', 'done')) RETURNING ask_id AS ask, n, words`).bind(...[now, person, app, ...(ask ? [ask] : [])]).all<Added>();
  return r.results.sort((a, b) => (a.ask === b.ask ? a.n - b.n : a.ask < b.ask ? -1 : 1));
}
/** Given at an address whose line may have dropped, and not called for since: to be given anew. */
export const unhear = (db: D1Database, given: readonly string[]): Promise<unknown> => db.prepare("UPDATE ask_lines SET told_at = NULL WHERE who = 'person' AND ask_id || '#' || n IN (SELECT value FROM json_each(?)) AND told_at >= COALESCE((SELECT heard_at FROM asks WHERE id = ask_id), 0)").bind(JSON.stringify(given)).run();
export const keyOf = (a: Added): string => `${a.ask}#${a.n}`;
/** Those, as an app reads them. */
export const addedSaid = (all: readonly Added[]): string => all.map((a) => `They added to what they said (${a.ask}): "${a.words}"`).join('\n');

/** Each ask with what was said over it since. */
export async function withTalk<T extends { id: string; talk?: Line[] }>(db: D1Database, asks: T[]): Promise<T[]> {
  if (!asks.length) return asks;
  const by = new Map<string, Line[]>();
  for (const r of (await db.prepare('SELECT ask_id, at, who, app, words, told_at FROM ask_lines WHERE ask_id IN (SELECT value FROM json_each(?)) ORDER BY ask_id, n').bind(JSON.stringify(asks.map((a) => a.id))).all<{ ask_id: string; at: number; who: Line['who']; app: string | null; words: string; told_at: number | null }>()).results)
    by.set(r.ask_id, [...(by.get(r.ask_id) ?? []), { who: r.who, words: r.words, at: r.at, ...(r.app ? { app: r.app } : {}), ...(r.told_at ? { told: r.told_at } : {}) }]);
  return asks.map((a) => { const talk = by.get(a.id); return talk ? { ...a, talk } : a; });
}
