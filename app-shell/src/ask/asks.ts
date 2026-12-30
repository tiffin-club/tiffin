import { personOf } from '../account/auth.js';
import { shownName, shownPicture } from '../account/shown.js';
import { originalOf } from '../page/copy.js';
import { playing } from '../page/line.js';
import { privateFaults } from '../make/private.js';
import { canSee, filesAt, linkOpens, type LinkEnv } from '../page/link.js';
import { lookOn, type Looked } from '../page/checks.js';
import { changeOf, nextOf, shownOf, uponOf } from '../page/next.js';
import { waitsFor, type Kept } from '../page/confirm.js';
import { openTo } from '../page/remix.js';
import { HELD } from '../page/report.js';
import { rowOf, type PageEnv, type Row } from '../page/bundle.js';
import type { Get } from '../safety/get.js';
import { oneLine } from '../page/changes.js';
import { ring, type BellEnv } from '../connector/bell.js';
import { NEED, tellAsk } from '../connector/events.js';
import { connected } from '../connector/oauth.js';
import { latest, versionOf } from '../page/versions.js';
import { handleOf } from '../page/node.js';
import { labelOf, PROPOSED_MAX, proposedWords } from './proposed.js';
import { ticketFits } from './ticket.js';
import { noticedOn, putNotice, type Noticed } from './notice.js';
import { secondsIn, secondsOf, type Second } from './second.js';
import { giftsOf, keepGifts, putLine, saysOf, withSays, wordsFor, type Asking, type Gift, type Given, type Say } from './says.js';

/*
 * An ask (CONTEXT.md): what a person says to a work while it plays, kept until an AI of theirs takes it, and what came of it.
 * tiffin makes nothing itself. The words wait here; an app the person connected takes them (src/connector/mcp/asked.ts take_ask),
 * and the page it then sends ends the ask: the person's own page changed, or, of someone else's work, a spin-off, which is
 * made by that page and never by the asking. Every state here is something that happened: an ask is `taken` when an app
 * of theirs called for it, and `heard_at` is that app's last call.
 *
 * It is said to one of their AIs by name, or to none, for whichever comes. One said to an AI is that AI's alone: no other is
 * sent it, reads it, takes it or answers it, until the person says it to another.
 */
export type AskState = 'waiting' | 'taken' | 'done' | 'failed' | 'stopped';
export interface AskRow { id: string; person_id: string; page_id: string; seen_id: string; version: number | null; words: string; at: number; state: AskState; app: string | null; taken_at: number | null; heard_at: number | null; made_id: string | null; made_version: number | null; said: string | null; ended_at: number | null; seen_at: number | null; shown_to: string | null; shown_at: number | null; met_at: number | null; told_app: string | null; told_at: number | null; for_app: string | null; made_next: string | null; apart: string | null; from_version: number | null; model: string | null; thinking: string | null; with_id: string | null; proposed: number | null; label: string | null; working: string | null; working_at: number | null; asking: string | null; more_at: number | null; claim: string | null }
/** An ask as the person who said it reads it. */
export interface Ask { id: string; /** What was said over it since, and given with its first words (says.ts). */ says?: Say[]; files?: Given[]; /** What the AI that has it asks back, till it is answered. */ asking?: Asking; page: string; /** What they played it as: itself, or its Lounge copy. */ as: string; /** The earlier version of their own page that was on the stage. */ from?: number; /** The other work they put with it. */ with?: Second; /** What the AI that took it said it runs on, and how hard it thinks: its word, never tiffin's. */ model?: string; thinking?: string; words: string; /** The work proposed the words, and the person sent them (proposed.ts). */ proposed?: true; /** The work's own name for the control the person pressed (tiffin.ask words, label), up to 60 letters. */ label?: string; at: number; state: AskState; /** The AI of theirs it was said to, where they named one. */ for?: string; /** While it waits: the app of theirs it was sent to, which has it and has not taken it. */ told?: { app: string; at: number }; app?: string; /** When that app took it, and last called. */ taken?: number; heard?: number; /** What that app last said of how its work goes, while it has it (take_ask with working), and when. */ working?: { said: string; at: number }; made?: { page: string; version: number | null; /** What it is seen against, where there is something: a version, or the change it was made upon. */ before?: number | string; /** Its maker's alone: it waits for their word, its check has not passed yet, or did not. */ check?: 'yours' | 'waits' | 'no'; /** Its name, where it is the one they are to say it of (src/page/confirm.ts). */ change?: string }; said?: string; ended?: number; /** What it came to has been on the stage. */ seen?: true;
  /** Of theirs: the maker of the work it was made from, whom it can be shown to; when it was, and what came back. */ to?: { name: string; shown?: number; seen?: true; liked?: true };
  /** Someone else's, shown to the reader: whose. `seen` is then the reader's. */ by?: { name: string; picture: string } }
/** Someone else's, under way on the same work: who, and with which AI. Never the words. */
export interface Beside { name: string; picture: string; app: string; since: number }

export const WORDS_MAX = 4000;
/** Words as they were said or pasted: their lines stand, and no more than one empty between them. */
export const linesOf = (said: unknown): string => (typeof said === 'string' ? said : '').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/** How many a person may show in a day. */
export const SHOW_A_DAY = 40;
/** How many of those shown to a person are listed, latest first. */
const SENT = 60;
/** How many asks of a person's may be open at once. */
export const OPEN_MAX = 20;
/** A waiting ask no app of theirs has taken in this long is let go: it does not hold one of the twenty places for ever. */
export const WAITING_TTL = 2 * 24 * 60 * 60_000;
/** How many asks one person may put up in a minute, and one work: a script that skips the page's own gate still cannot flood. */
export const ASKS_A_MINUTE = 20, PAGE_ASKS_A_MINUTE = 10;
/** As many letters of the AI's own line on how its work goes as are kept (take_ask with working). */
export const WORKING_MAX = 200;
/** An app that has not called for this long is not said to be at it. */
export const QUIET_MS = 10 * 60_000;
/** The asks a work shows its person: those open, and the last few that ended. */
const SHOWN = 6;

type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
const placeOf = (env: PageEnv): string => env.PLACE ?? '';
const idOf = (): string => 'ak_' + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('');
export const isAsk = (v: unknown): v is string => typeof v === 'string' && /^ak_[a-z0-9]{12}(\.[1-9]\d{0,3}([a-z]{4})?)?$/.test(v.trim());
/**
 * An ask as one session of an AI holds it, which tells two sessions of one AI apart. Taken by its id, it is held by its id. The
 * list names one that a session did not finish by the number of the next taking (ak_....2), which takes it over once: who does is
 * given a claim of its own to go on by (ak_....2kqfm), and what the session before still sends is refused.
 */
const holdIn = (v: string): { id: string; claim: string | null } => { const [id, claim] = v.trim().split('.'); return { id: id!, claim: claim ?? null }; };
const holdOf = (id: string, claim: string): string => (/[a-z]/.test(claim) ? `${id}.${claim}` : id);
/** The claim that stands; one taken before claims were kept is its first, and one nobody took has none. */
const stands = (r: Pick<AskRow, 'claim' | 'state'>): string => r.claim ?? (r.state === 'taken' ? '1' : '0');
/** Whether it is held as that says. */
const holds = (r: Pick<AskRow, 'claim' | 'state'>, claim: string | null): boolean => { const c = stands(r); return c !== '0' && (/[a-z]/.test(c) ? claim === c : claim === null); };
/** The number of the taking after it. */
const nextOne = (claim: string): string => String(parseInt(claim, 10) + 1);
const lettersOf = (): string => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => String.fromCharCode(97 + (b % 26))).join('');
/** What a waiting ask no app has taken in WAITING_TTL ends with: not made, by nobody, so its person is told once and may say it again. It reads so wherever it is read, and is kept so as its person's asks are (sweepWaits). */
export const LEFT = 'No AI of yours came for it in two days';
const saidAt = (r: Pick<AskRow, 'at' | 'more_at'>): number => Math.max(r.at, r.more_at ?? 0);
const SAID_AT = 'MAX(at, COALESCE(more_at, 0))';
const staleWait = (r: Pick<AskRow, 'state' | 'at' | 'more_at'>, now: number): boolean => r.state === 'waiting' && saidAt(r) <= now - WAITING_TTL;
/** It ended with nobody having taken it. */
const left = (r: Pick<AskRow, 'state' | 'app' | 'at' | 'more_at'>, now: number): boolean => staleWait(r, now) || (r.state === 'failed' && !r.app);
const view = (r: AskRow, now = Date.now()): Ask => {
  const stale = staleWait(r, now);
  return {
  id: r.id, page: r.page_id, as: r.seen_id, words: r.words, ...(r.proposed ? { proposed: true as const } : {}), ...(r.label ? { label: r.label } : {}), at: r.at, state: stale ? 'failed' : r.state, ...(r.for_app ? { for: r.for_app } : {}), ...(r.state === 'waiting' && !stale && r.told_app && r.told_at ? { told: { app: r.told_app, at: r.told_at } } : {}), ...(r.app ? { app: r.app } : {}), ...(r.taken_at ? { taken: r.taken_at } : {}), ...(r.heard_at ? { heard: r.heard_at } : {}),
  ...(r.from_version ? { from: r.from_version } : {}), ...(r.model ? { model: r.model, ...(r.thinking ? { thinking: r.thinking } : {}) } : {}), ...(r.working && r.state === 'taken' ? { working: { said: r.working, at: r.working_at ?? 0 } } : {}), ...(r.asking && r.state === 'taken' ? { asking: JSON.parse(r.asking) as Asking } : {}), ...(r.made_id ? { made: { page: r.made_id, version: r.made_version } } : {}), ...(stale ? { said: LEFT } : r.said ? { said: r.said } : {}), ...(r.ended_at ? { ended: r.ended_at } : stale ? { ended: saidAt(r) + WAITING_TTL } : {}), ...(r.seen_at ? { seen: true as const } : {}),
  };
};
/** Those waiting too long end, as their person's asks are read or they write again: they stop holding the twenty places, and are told once, as what ended is. */
const sweepWaits = async (db: D1Database, person: string, now: number): Promise<void> => { await db.prepare(`UPDATE asks SET state = 'failed', said = ?4, ended_at = ${SAID_AT} + ?3 WHERE person_id = ?1 AND state = 'waiting' AND ${SAID_AT} <= ?2`).bind(person, now - WAITING_TTL, WAITING_TTL, LEFT).run(); };

/** A work the person may ask something of: their own, or one whose maker lets others make spin-offs of it. Null for any other. */
async function askable(env: Env, person: string, page: string, key: string | null): Promise<Row | null> {
  const id = await originalOf(env.DB, page), own = await rowOf(env.DB, id, placeOf(env));
  if (own?.made_by === person) return own.origin === 'journal' ? null : own;
  return openTo(env, person, page, key);
}

/** The AI an ask is said to, by name: one they have connected, that is on and may send pages. Null where none is named; `false` where it is not one of those. */
async function named(db: D1Database, person: string, to: unknown): Promise<string | null | false> {
  if (to === undefined || to === null || to === '') return null;
  return (await connected(db, person)).find((a) => a.name === to && a.live && a.may.some((x) => NEED.includes(x)))?.name ?? false;
}

/** What it says where they put another work with this one and wrote nothing. */
export const TOGETHER = 'Put these two together';
/** Each with the work they put with it, while that is up. */
const brought = async (env: Env, rows: readonly AskRow[], asks: Ask[]): Promise<Ask[]> => { const by = await secondsIn(env as LinkEnv & Env, rows.map((r) => r.with_id)); return asks.map((a, i) => { const s = by.get(rows[i]!.with_id ?? ''); return s ? { ...a, with: s } : a; }); };
/** The same words of one person's, waiting or being made, on the same work, over the same version, with the same other work and to the same AI. */
const ALIKE = "person_id = ?1 AND page_id = ?2 AND seen_id = ?3 AND state IN ('waiting', 'taken') AND words = ?4 AND COALESCE(with_id, '') = ?5 AND COALESCE(from_version, 0) = ?6 AND COALESCE(for_app, '') = ?7 AND COALESCE(proposed, 0) = ?8";
/** Kept, for an AI of theirs to take: the one it is said to, or whichever comes. */
export async function askOf(env: Env, person: string, page: string, said: unknown, key: string | null, to: unknown = null, /** The earlier version of their own page they said it over. */ over: unknown = null, /** The other work they put with it. */ second: unknown = null, now = Date.now(), /** The ticket the work served for its words (ticket.ts): with one, they are the work's; without, the person's own, whatever the body calls them. */ ticket: unknown = null, /** The work's own name for the control the person pressed. */ label: unknown = null, /** What they gave with the words. */ gifts: readonly Gift[] = []): Promise<{ ask: Ask; /** Already open: the same words on the same work, from the same person, and not told again. */ existing?: true } | { error: 'NOT_FOUND' | 'BAD_WORDS' | 'ASK_LIMIT' | 'NOT_CONNECTED' | 'RATE_LIMITED' }> {
  const mine = await ticketFits(env, person, page, ticket, now);
  const words = mine ? proposedWords(said) : linesOf(said) || (second ? TOGETHER : wordsFor(gifts));
  if (!words || [...words].length > (mine ? PROPOSED_MAX : WORDS_MAX)) return { error: 'BAD_WORDS' };
  const row = await askable(env, person, page, key);
  if (!row) return { error: 'NOT_FOUND' };
  const other = typeof second === 'string' && second ? await askable(env, person, second, null) : null;
  if (second && (!other || await originalOf(env.DB, other.id) === await originalOf(env.DB, row.id))) return { error: 'NOT_FOUND' };
  const app = await named(env.DB, person, to);
  if (app === false) return { error: 'NOT_CONNECTED' };
  const of = await playing(env, page), gen = row.made_by !== person && row.lounge_at === null && await linkOpens(env as LinkEnv, { id: row.id, link_gen: row.link_gen ?? 0 }, key) ? row.link_gen : null;
  const from = row.made_by === person && typeof over === 'number' && over !== of.version && await versionOf(env.DB, of.id, over) ? over : null;
  // Waits nobody took are let go before this one is counted: a stale one is neither the same ask nor one of the twenty.
  await sweepWaits(env.DB, person, now);
  // Said again as they were, the work's words are still the work's.
  const its = mine || Boolean(await env.DB.prepare('SELECT 1 FROM asks WHERE person_id = ?1 AND page_id = ?2 AND words = ?3 AND proposed = 1 LIMIT 1').bind(person, of.id, words).first());
  // The same words already waiting or being made, on the same work and by the same person: one ask, not a second. A button tapped
  // again, a page retrying its own call or a person asking the same thing twice does not fill the queue nor call their AI again.
  const what = [person, of.id, row.id, words, other?.id ?? '', from ?? 0, app ?? '', its ? 1 : 0] as const;
  const alike = (): Promise<AskRow | null> => env.DB.prepare(`SELECT * FROM asks WHERE ${ALIKE} ORDER BY at DESC, id LIMIT 1`).bind(...what).first<AskRow>();
  const sayAgain = async (r: AskRow): Promise<{ ask: Ask; existing: true }> => ({ ask: (await brought(env, [r], [view(r, now)]))[0]!, existing: true });
  const same = await alike();
  if (same && !gifts.length) return sayAgain(same);
  // One person, and one work, so many in a minute: the page's own gate is the person's, and this one holds for any other caller.
  const d = new Date(now).toISOString(), clock = (k: string): Promise<number> => env.DB.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(k, d.slice(0, 10)).first<{ n: number }>().then((x) => x?.n ?? 0), minute = d.slice(11, 16);
  if (await clock(`ask:${person}:${minute}`) > ASKS_A_MINUTE || await clock(`askpage:${of.id}:${minute}`) > PAGE_ASKS_A_MINUTE) return { error: 'RATE_LIMITED' };
  // Asked once more in the same step that puts it up: presses at one moment have all read that there was none.
  const r = await env.DB.prepare(`INSERT INTO asks (person_id, page_id, seen_id, words, with_id, from_version, for_app, proposed, id, gen, version, at, state, label)
    SELECT ?1, ?2, ?3, ?4, NULLIF(?5, ''), NULLIF(?6, 0), NULLIF(?7, ''), NULLIF(?8, 0), ?9, ?10, ?11, ?12, 'waiting', ?13
    WHERE (SELECT COUNT(*) FROM asks WHERE person_id = ?1 AND state IN ('waiting', 'taken')) < ?14 AND (?15 = 1 OR NOT EXISTS (SELECT 1 FROM asks WHERE ${ALIKE})) RETURNING *`)
    .bind(...what, idOf(), gen, of.version, now, labelOf(label) || null, OPEN_MAX, gifts.length ? 1 : 0).first<AskRow>();
  const first = !r && !gifts.length ? await alike() : null;
  if (first) return sayAgain(first);
  if (!r) return { error: 'ASK_LIMIT' };
  // What could not be kept was not said: the words go again with it.
  try { await keepGifts(env, r.id, null, gifts); } catch (e) { await env.DB.prepare('DELETE FROM asks WHERE id = ?').bind(r.id).run(); throw e; }
  return { ask: (await withSays(env.DB, await brought(env, [r], [view(r, now)])))[0]! };
}

/**
 * What came of asks, by the version it became. A change its maker alone sees yet (src/page/next.ts) has no version: it is known
 * by its own name (`made_next`), and is said to wait for their word or its check, or not to have passed. One they undid came to
 * none. `before` is what it is seen against.
 */
async function kept(env: Env, page: string, rows: AskRow[]): Promise<Ask[]> {
  const mine = rows.filter((r) => r.made_id === page);
  if (!mine.length) return rows.map((r) => view(r));
  const [p, next, all] = await Promise.all([rowOf(env.DB, page, placeOf(env)), nextOf(env.DB, page), env.DB.prepare('SELECT version, at FROM page_versions WHERE page_id = ? ORDER BY version').bind(page).all<{ version: number; at: number }>()]), now = all.results.at(-1)?.version ?? 0;
  const names = next ? [next.name, ...await uponOf(env.R2, page, next.name)] : [], shown = await shownOf(env.R2, page, next, p?.lounge_at != null);
  return rows.map((r) => {
    const a = view(r);
    if (r.made_id !== page) return a;
    const version = r.made_version ?? (r.made_next ? null : all.results.find((v) => v.at >= r.ended_at!)?.version ?? null);
    if (version !== null) return { ...a, made: { page, version, ...(version > 1 ? { before: version - 1 } : {}) } };
    const at = names.indexOf(r.made_next ?? ''), yours = at > 0 || next?.yours === true;
    if (at < 0) return { ...a, made: { page, version } };
    const before = names[at + 1] ?? now, no = at === 0 && shown !== next!.name;
    return { ...a, made: { page, version, ...(before ? { before } : {}), ...(yours && names[at] === shown ? { change: shown } : {}), check: no ? 'no' as const : yours ? 'yours' as const : 'waits' as const } };
  });
}
/** Changes that waited are a version now: what asks came to them came to it, and an app that read one of them read the page as it is. */
export const became = (db: D1Database, page: string, names: readonly string[], version: number): Promise<unknown> => db.batch([
  db.prepare('UPDATE asks SET made_version = ?2 WHERE made_id = ?1 AND made_version IS NULL AND made_next IN (SELECT value FROM json_each(?3))').bind(page, version, JSON.stringify(names)),
  db.prepare("UPDATE asks SET version = ?2, apart = NULL WHERE page_id = ?1 AND state = 'taken' AND apart = ?3").bind(page, version, names[0]!),
]);
/** The version that came of an ask is its owner's alone again, as this change. */
export const waitsAgain = (db: D1Database, page: string, version: number, name: string): Promise<unknown> => db.prepare('UPDATE asks SET made_version = NULL, made_next = ?3 WHERE made_id = ?1 AND made_version = ?2').bind(page, version, name).run();

const UP = (p: string): string => `${p}.deleted_at IS NULL AND ${p}.disabled_at IS NULL AND ${p}.id NOT IN (${HELD})`;
/** Whom what came of a person's asks can be shown to, the maker of the work it was made from; and of what is shown, that they saw it, and like it. */
async function withTo(db: D1Database, rows: AskRow[], asks: Ask[]): Promise<Ask[]> {
  const ids = asks.filter((a) => a.state === 'done' && a.made && !a.made.check).map((a) => a.id);
  if (!ids.length) return asks;
  const to = new Map((await db.prepare(`SELECT k.id, ${shownName('a')} AS name, (SELECT l.at FROM marks l WHERE l.page_id = m.id AND l.person_id = a.id AND l.kind = 'like') AS liked
    FROM asks k JOIN pages m ON m.id = k.made_id JOIN pages o ON o.id = m.remixed_from JOIN people a ON a.id = o.made_by
    WHERE k.id IN (${ids.map(() => '?').join(',')}) AND o.made_by != k.person_id AND (k.shown_to IS NULL OR k.shown_to = o.made_by) AND ${UP('m')} AND ${UP('o')}`).bind(...ids).all<{ id: string; name: string; liked: number | null }>()).results.map((t) => [t.id, t]));
  return asks.map((a) => {
    const t = to.get(a.id), r = rows.find((k) => k.id === a.id);
    if (!t || !r) return a;
    const liked = r.shown_at !== null && t.liked !== null, out: Ask = { ...a, to: { name: t.name, ...(r.shown_at !== null ? { shown: r.shown_at, ...(r.met_at !== null ? { seen: true as const } : {}), ...(liked ? { liked: true as const } : {}) } : {}) } };
    // Liked since they last looked: that is news to them too.
    if (liked && t.liked! > (r.seen_at ?? 0)) delete out.seen;
    return out;
  });
}

/** What was shown to a person as the maker of the work it was made from: who said what, and what changed. */
export type Sent = Ask & { title: string; /** The work of theirs it was made from. */ of: string; color: string; cover?: string };
/** Those, latest first; `on`, about one page alone, whether it is that work or what came. */
export async function sentTo(env: Env, person: string, on: string | null = null): Promise<Sent[]> {
  const rows = (await env.DB.prepare(`SELECT k.id, k.words, k.at, k.app, k.said, k.shown_at, k.met_at, ${shownName('a')} AS name, ${shownPicture('a')} AS picture, m.id AS made, m.title, m.color, m.cover, m.lounge_at, m.link_gen, o.id AS was, o.title AS of
    FROM asks k JOIN pages m ON m.id = k.made_id JOIN pages o ON o.id = m.remixed_from JOIN people a ON a.id = k.person_id
    WHERE k.shown_to = ?1 AND o.made_by = ?1 AND k.shown_at IS NOT NULL AND k.put_at IS NULL AND m.place = ?2 AND ${UP('m')} AND ${UP('o')} ${on ? 'AND (m.id = ?3 OR o.id = ?3)' : ''} ORDER BY k.shown_at DESC, k.id LIMIT ${on ? SHOWN : SENT}`)
    .bind(person, placeOf(env), ...(on ? [on] : [])).all<{ id: string; words: string; at: number; app: string | null; said: string | null; shown_at: number; met_at: number | null; name: string; picture: string; made: string; title: string; color: string; cover: string | null; lounge_at: number | null; link_gen: number; was: string; of: string }>()).results;
  return Promise.all(rows.map(async (r) => ({
    id: r.id, page: r.was, as: r.was, words: r.words, at: r.at, state: 'done' as const, ...(r.app ? { app: r.app } : {}), made: { page: r.made, version: null }, ended: r.shown_at, ...(r.met_at ? { seen: true as const } : {}), by: { name: r.name, picture: r.picture },
    // Their AI wrote this line, not they: one that names something private is left out of what is shown.
    ...(r.said && !privateFaults(r.said).length ? { said: r.said } : {}), title: r.title, of: r.of, color: r.color, ...(r.cover ? { cover: `${await filesAt(env as LinkEnv & { DB: D1Database }, { id: r.made, link_gen: r.link_gen, lounge_at: r.lounge_at })}assets/${r.cover}` } : {}),
  })));
}

/** What was said to a work, by the version that came of it (pg_x@3): the asker's own words, and those of what others showed them, with what changed. */
export async function saidOf(db: D1Database, asker: string | null, pages: readonly string[]): Promise<Map<string, { words: string; proposed?: true; said: string | null }>> {
  if (!asker || !pages.length) return new Map();
  const rows = (await db.prepare(`SELECT made_id, page_id, made_version, words, proposed, said, person_id FROM asks WHERE state = 'done' AND made_id IN (${pages.map((_, i) => `?${i + 2}`).join(',')})
    AND (person_id = ?1 OR (shown_to = ?1 AND shown_at IS NOT NULL AND put_at IS NULL)) ORDER BY ended_at`).bind(asker, ...pages).all<Pick<AskRow, 'made_id' | 'page_id' | 'made_version' | 'words' | 'proposed' | 'said' | 'person_id'>>()).results;
  // A spin-off begins with what was said; a page of their own has it at the version it became.
  return new Map(rows.flatMap((r) => { const v = r.made_id === r.page_id ? r.made_version : 1; return v === null ? [] : [[`${r.made_id}@${v}`, { words: r.words, ...(r.proposed ? { proposed: true as const } : {}), said: r.person_id === asker || !r.said || privateFaults(r.said).length ? null : r.said }] as const]; }));
}

/** The person shows what came of an ask to the maker of the work it was made from, or takes it back. Null where there is no such ask, or no one to show it to. */
export async function showAsk(env: Env, person: string, id: string, on: boolean, now = Date.now()): Promise<Ask | null | { error: 'SHOW_LIMIT' }> {
  const r = await env.DB.prepare("SELECT * FROM asks WHERE id = ? AND person_id = ? AND state = 'done'").bind(id, person).first<AskRow>(); if (!r) return null;
  const at = async (row: AskRow): Promise<Ask> => (await withTo(env.DB, [row], await kept(env, row.made_id!, [row])))[0]!, was = await at(r);
  if (!was.to || Boolean(was.to.shown) === on) return was.to ? was : null;
  if (on) {
    const n = await env.DB.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('show:' + person, new Date(now).toISOString().slice(0, 10)).first<{ n: number }>();
    if ((n?.n ?? 0) > SHOW_A_DAY) return { error: 'SHOW_LIMIT' };
  }
  const row = await env.DB.prepare(`UPDATE asks SET shown_at = ?3, met_at = NULL, shown_to = COALESCE(shown_to, (SELECT o.made_by FROM pages m JOIN pages o ON o.id = m.remixed_from WHERE m.id = asks.made_id)) WHERE id = ?1 AND person_id = ?2 RETURNING *`).bind(id, person, on ? now : null).first<AskRow>();
  return row && at(row);
}
/** The one it was shown to puts it away: it is not shown to them again. */
export const putAway = async (db: D1Database, person: string, id: string, now = Date.now()): Promise<boolean> =>
  ((await db.prepare('UPDATE asks SET put_at = ?3 WHERE id = ?1 AND shown_to = ?2 AND shown_at IS NOT NULL AND put_at IS NULL').bind(id, person, now).run()).meta.changes ?? 0) > 0;

/** Which of their AIs put a page up, each at the version it took over from the one before it: the first is whose draft it was, the last whose it is now. */
const handsAt = async (db: D1Database, page: string): Promise<{ v: number; app: string }[]> =>
  (await db.prepare("SELECT v, substr(by, 5) AS app FROM (SELECT version AS v, by, LAG(by) OVER (ORDER BY version) AS was FROM page_versions WHERE page_id = ? AND by LIKE 'app:%') WHERE was IS NOT by ORDER BY v").bind(page).all<{ v: number; app: string }>()).results;

/** The asks of a work, for whoever it plays for: the person's own, said to it or that it came of, newest first; who else is at it now; and what others made of it and showed its maker. */
export async function asksOn(env: Env, page: string, asker: string | null, key: string | null = null, now = Date.now()): Promise<{ /** Something may be asked of it. */ may: boolean; mine: Ask[]; beside: Beside[]; shown: Sent[]; /** A change of their own page that waits for their word, whoever sent it. */ held?: Kept; /** Of their own page: whose hands it has been in, and tiffin's last look at it (checks.ts lookOn). */ hands?: { v: number; app: string }[]; fixes?: string[]; look?: Looked; /** And what their AIs noticed in it (notice.ts). */ noticed?: Noticed[] }> {
  if (!asker) return { may: Boolean(await openTo(env, '', page, key)), mine: [], beside: [], shown: [] };
  const id = await originalOf(env.DB, page);
  const [may, mine, beside, shown, own] = await Promise.all([
    askable(env, asker, page, key).then(Boolean),
    env.DB.prepare(`SELECT * FROM asks WHERE person_id = ?1 AND (page_id = ?2 OR made_id = ?2) ORDER BY state IN ('waiting', 'taken') DESC, at DESC, id LIMIT ?3`).bind(asker, id, SHOWN).all<AskRow>(),
    env.DB.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture, k.app, k.taken_at AS since, k.person_id = (SELECT made_by FROM pages WHERE id = ?1) AS maker FROM asks k JOIN people a ON a.id = k.person_id
      WHERE k.page_id = ?1 AND k.person_id != ?2 AND substr(k.person_id, 1, 2) != 'v_' AND k.state = 'taken' AND k.heard_at > ?3 ORDER BY k.taken_at LIMIT ?4`).bind(id, asker, now - QUIET_MS, SHOWN).all<Beside>(),
    sentTo(env, asker, id),
    rowOf(env.DB, id, placeOf(env)).then(async (p) => {
      if (p?.made_by !== asker) return {};
      const [held, hands, looked, noticed] = await Promise.all([waitsFor(env, p), handsAt(env.DB, id), lookOn(env.DB, id, now), noticedOn(env, p)]);
      return { ...(held ? { held } : {}), ...(hands.length ? { hands } : {}), ...looked, ...(noticed.length ? { noticed } : {}) };
    }),
  ]);
  if (mine.results.some((r) => staleWait(r, now))) await sweepWaits(env.DB, asker, now);
  const rows = mine.results.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
  return { may, mine: await withSays(env.DB, await brought(env, rows, await withTo(env.DB, rows, await kept(env, id, rows)))), beside: beside.results, shown, ...own };
}

/** The person lets it go. What an app is still making is not reached from here; it is told when it next comes with it. */
export async function stopAsk(db: D1Database, person: string, id: string, now = Date.now()): Promise<Ask | null> {
  const r = await db.prepare("UPDATE asks SET state = 'stopped', ended_at = ?3 WHERE id = ?1 AND person_id = ?2 AND state IN ('waiting', 'taken') RETURNING *").bind(id, person, now).first<AskRow>();
  return r && view(r);
}

/** Said to another of their AIs, or to none by name: while it waits, or the one that took it has gone quiet. What that one then sends does not end it. */
export async function sayTo(db: D1Database, person: string, id: string, to: unknown, now = Date.now()): Promise<{ ask: Ask } | { error: 'NOT_FOUND' | 'NOT_CONNECTED' | 'TAKEN' }> {
  const app = await named(db, person, to);
  if (app === false) return { error: 'NOT_CONNECTED' };
  const r = await db.prepare(`UPDATE asks SET state = 'waiting', for_app = ?3, app = NULL, taken_at = NULL, heard_at = NULL, told_app = NULL, told_at = NULL, model = NULL, thinking = NULL, asking = NULL, sent = NULL, sent_at = NULL, making = NULL WHERE id = ?1 AND person_id = ?2
    AND (state = 'waiting' OR (state = 'taken' AND (heard_at <= ?4 OR asking IS NOT NULL))) RETURNING *`).bind(id, person, app, now - QUIET_MS).first<AskRow>();
  if (r) return { ask: view(r) };
  return { error: await db.prepare("SELECT 1 FROM asks WHERE id = ? AND person_id = ? AND state = 'taken'").bind(id, person).first() ? 'TAKEN' : 'NOT_FOUND' };
}

/** The person says more over an ask of theirs that is open, or answers what its AI asked: it waits for that same AI once more, which is told of it as it was of the first words. */
export async function sayMore(env: Env, person: string, id: string, said: unknown, gifts: readonly Gift[] = [], now = Date.now()): Promise<{ ask: Ask; words: string } | { error: 'NOT_FOUND' | 'BAD_WORDS' | 'RATE_LIMITED' }> {
  const words = linesOf(said) || wordsFor(gifts); if (!words || [...words].length > WORDS_MAX) return { error: 'BAD_WORDS' };
  const open = await env.DB.prepare("SELECT * FROM asks WHERE id = ? AND person_id = ? AND state IN ('waiting', 'taken')").bind(id, person).first<AskRow>();
  if (!open || staleWait(open, now)) return { error: 'NOT_FOUND' };
  const d = new Date(now).toISOString(), n = await env.DB.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(`ask:${person}:${d.slice(11, 16)}`, d.slice(0, 10)).first<{ n: number }>();
  if ((n?.n ?? 0) > ASKS_A_MINUTE) return { error: 'RATE_LIMITED' };
  await keepGifts(env, id, await putLine(env.DB, id, null, words, now), gifts);
  const r = await env.DB.prepare(`UPDATE asks SET state = 'waiting', for_app = COALESCE(app, for_app), app = NULL, taken_at = NULL, heard_at = NULL, told_app = NULL, told_at = NULL, asking = NULL, more_at = ?3 WHERE id = ?1 AND person_id = ?2 AND state IN ('waiting', 'taken') RETURNING *`).bind(id, person, now).first<AskRow>();
  return r ? { ask: (await withSays(env.DB, await brought(env, [r], [view(r, now)])))[0]!, words } : { error: 'NOT_FOUND' };
}

/** An ask with the work it is about, for the app to say of it anywhere. */
export type Told = Ask & { title: string; color: string; /** Its picture, where the work is theirs or in the Lounge. */ cover?: string };
/** What the person waits for, what came that has not been on the stage, and what its maker likes since: wherever they are in the app. */
export async function toldOf(env: Env, person: string): Promise<Told[]> {
  const rows = (await env.DB.prepare(`SELECT k.*, p.title, p.color, p.cover, p.link_gen, p.lounge_at, p.id AS on_id, p.made_by = k.person_id AS own FROM asks k JOIN pages p ON p.id = COALESCE(k.made_id, k.page_id) WHERE k.person_id = ? AND p.place = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL
    AND (k.state IN ('waiting', 'taken') OR (k.state IN ('done', 'failed') AND k.seen_at IS NULL) OR (k.shown_at IS NOT NULL AND EXISTS (SELECT 1 FROM marks l WHERE l.page_id = k.made_id AND l.person_id = k.shown_to AND l.kind = 'like' AND l.at > k.seen_at))) ORDER BY k.at DESC LIMIT ?`).bind(person, placeOf(env), OPEN_MAX).all<AskRow & { title: string; color: string; cover: string | null; link_gen: number; lounge_at: number | null; on_id: string; own: number }>()).results;
  if (rows.some((r) => staleWait(r, Date.now()))) await sweepWaits(env.DB, person, Date.now());
  // The address of a work's files opens them: it is given for what is theirs, or anyone's.
  const cover = async (r: typeof rows[number]): Promise<{ cover?: string }> => (r.cover && (r.own || r.lounge_at !== null) ? { cover: `${await filesAt(env as LinkEnv & { DB: D1Database }, { id: r.on_id, link_gen: r.link_gen, lounge_at: r.lounge_at })}assets/${r.cover}` } : {});
  return Promise.all((await brought(env, rows, await withTo(env.DB, rows, rows.map((r) => view(r))))).map(async (a, i) => ({ ...a, title: rows[i]!.title, color: rows[i]!.color, ...await cover(rows[i]!) })));
}
/** It has been on the stage in front of them: whoever said it, or the one it was shown to. */
export const seenAsk = async (db: D1Database, person: string, id: string, now = Date.now()): Promise<Ask | { id: string } | null> => {
  const r = await db.prepare(`UPDATE asks SET seen_at = CASE WHEN person_id = ?2 THEN ?3 ELSE seen_at END, met_at = CASE WHEN person_id = ?2 THEN met_at ELSE COALESCE(met_at, ?3) END
    WHERE id = ?1 AND (person_id = ?2 OR (shown_to = ?2 AND shown_at IS NOT NULL AND put_at IS NULL)) AND state IN ('done', 'failed') RETURNING *`).bind(id, person, now).first<AskRow>();
  return r && (r.person_id === person ? view(r) : { id });
};

export interface Waiting { id: string; /** What an AI of theirs reads it as. */ page: string; title: string; words: string; proposed?: true; /** What they said since its AI last spoke of it. */ since?: string; /** The work's own name for the control the person pressed, where it gave one. */ label?: string; at: number }
/** What the person said that no AI has taken yet, and that this one may take, the first said first. */
export async function waitingOf(db: D1Database, person: string, place: string, app: string, now = Date.now()): Promise<Waiting[]> {
  const rows = (await db.prepare("SELECT k.id, k.seen_id AS page, p.title, k.words, k.proposed, k.label, k.at, (SELECT group_concat(s.said, char(10)) FROM ask_says s WHERE s.ask_id = k.id AND s.app IS NULL AND s.id > COALESCE((SELECT MAX(t.id) FROM ask_says t WHERE t.ask_id = k.id AND t.app IS NOT NULL), 0)) AS since FROM asks k JOIN pages p ON p.id = k.page_id WHERE k.person_id = ? AND k.state = 'waiting' AND MAX(k.at, COALESCE(k.more_at, 0)) > ? AND (k.for_app IS NULL OR k.for_app = ?) AND p.place = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL ORDER BY k.at LIMIT ?")
    .bind(person, now - WAITING_TTL, app, place, OPEN_MAX).all<Omit<Waiting, 'proposed' | 'label' | 'since'> & { proposed: number | null; label: string | null; since: string | null }>()).results;
  return rows.map(({ proposed, label, since, ...r }) => ({ ...r, ...(since ? { since } : {}), ...(label ? { label } : {}), ...(proposed ? { proposed: true as const } : {}) }));
}

/** What an app of theirs took and has not finished. */
export interface Unfinished { /** The id to go on with it by: the next taking of it. */ id: string; page: string; title: string; words: string; proposed?: true; app: string; /** What that session last said of it. */ working?: string; /** When it last called. */ heard: number }
/** What a session took and did not finish: told to a new session of that AI at once, which may be asked to go on with it, and to another AI of theirs once the first has gone quiet. */
export async function unfinishedOf(db: D1Database, person: string, place: string, app: string, now = Date.now()): Promise<Unfinished[]> {
  const rows = (await db.prepare(`SELECT k.id, k.claim, k.state, k.taken_at, k.seen_id AS page, p.title, k.words, k.proposed, k.app, k.working, k.heard_at AS heard FROM asks k JOIN pages p ON p.id = k.page_id WHERE k.person_id = ?1 AND k.state = 'taken' AND k.app IS NOT NULL AND (k.app = ?2 OR k.heard_at <= ?3)
    AND (k.for_app IS NULL OR k.for_app = ?2) AND p.place = ?4 AND p.deleted_at IS NULL AND p.disabled_at IS NULL ORDER BY k.heard_at DESC LIMIT ?5`)
    .bind(person, app, now - QUIET_MS, place, OPEN_MAX).all<Pick<AskRow, 'id' | 'claim' | 'state' | 'taken_at' | 'words' | 'proposed' | 'working'> & { page: string; title: string; app: string; heard: number | null }>()).results;
  return rows.map((r) => ({ id: `${r.id}.${nextOne(stands(r))}`, page: r.page, title: r.title, words: r.words, ...(r.proposed ? { proposed: true as const } : {}), app: r.app, ...(r.working ? { working: r.working } : {}), heard: r.heard ?? r.taken_at ?? 0 }));
}

/** Those that no app has been told of, told to this one now: each is told to one, once, until it is said to another. */
export async function hearAsks(db: D1Database, person: string, place: string, app: string, now = Date.now()): Promise<Waiting[]> {
  const ids = (await db.prepare(`UPDATE asks SET told_app = ?2, told_at = ?3 WHERE person_id = ?1 AND state = 'waiting' AND ${SAID_AT} > ?5 AND told_app IS NULL AND (for_app IS NULL OR for_app = ?2)
    AND page_id IN (SELECT id FROM pages WHERE place = ?4 AND deleted_at IS NULL AND disabled_at IS NULL) RETURNING id`).bind(person, app, now, place, now - WAITING_TTL).all<{ id: string }>()).results.map((r) => r.id);
  return ids.length ? (await waitingOf(db, person, place, app, now)).filter((a) => ids.includes(a.id)) : [];
}

/** What an app was told of and has not taken is told anew. */
export async function untell(db: D1Database, person: string, app: string, ids: readonly string[]): Promise<void> {
  await db.prepare("UPDATE asks SET told_app = NULL, told_at = NULL WHERE person_id = ? AND state = 'waiting' AND told_app = ? AND id IN (SELECT value FROM json_each(?))").bind(person, app, JSON.stringify(ids)).run();
}

/** They said it to another of their AIs. */
const others = (r: AskRow, app: string): r is AskRow & { for_app: string } => r.for_app !== null && r.for_app !== app;
/** It is this app's: taken by it, or said over more since and not yet read by it. */
const its = (r: AskRow, app: string): boolean => r.app === app || (r.app === null && r.for_app === app);
/** Another app of theirs is making it, and was heard from lately. */
const atIt = (r: AskRow, app: string, now: number): boolean => r.state === 'taken' && r.app !== app && (r.heard_at ?? 0) > now - QUIET_MS;

/** The model an app says it is, and its thinking level (src/page/meta.ts madeSaid). */
export interface RunsOn { model?: string | undefined; thinking?: string | undefined }
/** Said to another, and to which. */
export interface Others { error: 'OTHERS'; to: string }
/** An ask of the same person's over the same work, as the AI that takes the next one reads it. */
export interface Before { ask: Ask; talk: Say[]; /** The version it was about, and the one it came to. */ was: string | null; made: string | null }
const BEFORE_MOST = 6;
/** What was said over a work, or over what it came to, before this ask: each ask is a turn of one talk, whose thread is the person and the work. One said to another of their AIs by name stays that one's alone. */
async function beforeOf(db: D1Database, person: string, app: string, r: AskRow, now: number): Promise<Before[]> {
  const rows = (await db.prepare('SELECT * FROM asks WHERE person_id = ?1 AND id <> ?2 AND (page_id = ?3 OR made_id = ?3) AND at <= ?4 AND (for_app IS NULL OR for_app = ?5) ORDER BY at DESC, rowid DESC LIMIT ?6').bind(person, r.id, r.page_id, r.at, app, BEFORE_MOST).all<AskRow>()).results.reverse();
  const says = rows.length ? await saysOf(db, rows.map((x) => x.id)) : null;
  return rows.map((x) => ({ ask: view(x, now), talk: says!.get(x.id)?.says ?? [], was: x.made_id === x.page_id && x.version ? handleOf(x.page_id, x.version) : null, made: x.made_id ? (x.made_version ? handleOf(x.made_id, x.made_version) : x.made_id) : null }));
}

export interface Taken { ask: Ask; /** The id this session goes on by (holdIn). */ hold: string; /** Another session had it and did not finish it. */ resumed: boolean; /** The page to read, and to say it was made from. */ page: string; /** The earlier version of it they said it over, while that is kept. */ from: number | null; title: string; own: boolean; /** What was said over it since its first words. */ talk: Say[]; /** What was said over the same work before it, the first said first. */ before: Before[]; /** It is newly that session's: what was said before is new to it. */ fresh: boolean; /** The other work they put with it. */ with: { page: string; title: string; own: boolean } | null }
/** An app of the person's takes it: from here on it is that app's, and what it is about is the work as it plays now, which the app reads next. */
export async function takeAsk(env: Env, person: string, app: string, /** Its id, or as a session holds it (holdIn). */ named: string, on: RunsOn = {}, now = Date.now()): Promise<Taken | { error: 'NOT_FOUND' | 'STOPPED' | 'EXPIRED' | 'ENDED' | 'SHUT' | 'TAKEN' | 'WENT_ON' } | Others> {
  const { id, claim: said } = holdIn(named), r = await env.DB.prepare('SELECT * FROM asks WHERE id = ? AND person_id = ?').bind(id, person).first<AskRow>();
  if (!r) return { error: 'NOT_FOUND' };
  if (left(r, now)) { await sweepWaits(env.DB, person, now); return { error: 'EXPIRED' }; }
  if (r.state !== 'waiting' && r.state !== 'taken') return { error: r.state === 'stopped' ? 'STOPPED' : 'ENDED' };
  if (others(r, app)) return { error: 'OTHERS', to: r.for_app };
  if (atIt(r, app, now)) return { error: 'TAKEN' };
  // The session that has it goes on with it. Any other takes it anew: by the number the list names it by, or by its id where no session of this AI is at it.
  const goesOn = its(r, app) && holds(r, said), next = nextOne(stands(r));
  if (!goesOn && said !== next && !(said === null && (r.state === 'waiting' || r.app !== app))) return { error: 'WENT_ON' };
  const claim = goesOn ? stands(r) : said === null ? next : next + lettersOf();
  const [row, other] = await Promise.all([askable(env, person, r.seen_id, null), r.with_id ? askable(env, person, r.with_id, null) : null]);
  if (!row || (r.with_id && !other)) { await failAsk(env.DB, person, app, id, 'Its maker no longer lets others make spin-offs of it', now); return { error: 'SHUT' }; }
  // Of their own page the app reads the change that waits, where one does.
  const [of, apart] = await Promise.all([playing(env, r.page_id), row.made_by === person ? nextOf(env.DB, r.page_id) : null]);
  const t = await env.DB.prepare("UPDATE asks SET state = 'taken', app = ?2, taken_at = CASE WHEN app = ?2 THEN taken_at ELSE ?3 END, heard_at = ?3, version = ?4, apart = ?5, model = ?6, thinking = ?7, more_at = NULL, claim = ?8 WHERE id = ?1 AND state IN ('waiting', 'taken') AND (for_app IS NULL OR for_app = ?2) AND claim IS ?9 RETURNING *").bind(id, app, now, of.version, apart?.name ?? null, on.model ?? null, on.model ? on.thinking ?? null : null, claim, r.claim).first<AskRow>();
  // Taken by another at the same moment, or stopped by the person.
  if (!t) return { error: await env.DB.prepare("SELECT 1 FROM asks WHERE id = ? AND state = 'taken'").bind(id).first() ? 'TAKEN' : 'STOPPED' };
  const from = t.from_version && await versionOf(env.DB, r.page_id, t.from_version) ? t.from_version : null;
  return { hold: holdOf(id, claim), resumed: r.state === 'taken' && !goesOn, talk: (await saysOf(env.DB, [id])).get(id)!.says, before: await beforeOf(env.DB, person, app, t, now), fresh: !goesOn || r.state === 'waiting', ask: view(t, now), page: row.id, from, title: row.title, own: row.made_by === person, with: other && { page: other.id, title: other.title, own: other.made_by === person } };
}

/** The app says in one line how its work on the ask goes, while it has it: they read it where they said it, and any call of its is word from it. Null where the ask is not that app's, taken. */
export async function setWorking(db: D1Database, person: string, app: string, id: string, said: string, /** It asks them, and these are the answers to press. */ answers: string[] | null = null, now = Date.now()): Promise<Ask | null> {
  const r = await db.prepare("UPDATE asks SET working = ?4, working_at = ?5, heard_at = ?5, asking = ?6 WHERE id = ?1 AND person_id = ?2 AND app = ?3 AND state = 'taken' RETURNING *").bind(id, person, app, said, now, answers ? JSON.stringify({ said, answers, at: now }) : null).first<AskRow>();
  if (r) await putLine(db, id, app, said, now);
  return r && view(r, now);
}

/** The app says it cannot be done, and why. */
export async function failAsk(db: D1Database, person: string, app: string, named: string, why: string, now = Date.now()): Promise<boolean> {
  const { id, claim } = holdIn(named);
  return ((await db.prepare("UPDATE asks SET state = 'failed', app = ?3, heard_at = ?5, ended_at = ?5, said = ?4 WHERE id = ?1 AND person_id = ?2 AND (for_app IS NULL OR for_app = ?3) AND (state = 'waiting' OR (state = 'taken' AND ((app = ?3 AND (claim IS ?7 OR (?7 IS NULL AND NOT claim GLOB '*[a-z]*'))) OR (app != ?3 AND heard_at <= ?6))))").bind(id, person, app, oneLine(why), now, now - QUIET_MS, claim).run()).meta.changes ?? 0) > 0;
}

/** Whether an open ask is this app's and another session of it has it, not the one that names it so. */
const another = (r: AskRow, app: string, claim: string | null): boolean => its(r, app) && stands(r) !== '0' && !holds(r, claim);
export const wentOn = async (db: D1Database, person: string, app: string, named: string): Promise<boolean> => {
  const { id, claim } = holdIn(named), r = await db.prepare("SELECT * FROM asks WHERE id = ? AND person_id = ? AND state = 'taken'").bind(id, person).first<AskRow>();
  return r !== null && another(r, app, claim);
};

/** Any call of an app's is word from it, for what it has taken. */
export const heardFrom = async (db: D1Database, person: string, app: string, now = Date.now()): Promise<void> => { await db.prepare("UPDATE asks SET heard_at = ?3 WHERE person_id = ?1 AND app = ?2 AND state = 'taken'").bind(person, app, now).run(); };

/** What a page an app is about to send answers: the ask it names; or, from an app whose list of tools has no `ask`, the one it took of that page, or the only one open there. */
export interface Answers { id: string; /** As the session that sends it holds it (holdIn). */ hold: string; page: string; /** What the app read it as. */ seen: string; version: number | null; /** The change that stood when it was taken. */ apart: string | null; /** The earlier version it was said over, which is the one it is made from. */ from: number | null; /** They said more over it that the app has not read. */ unread?: true }
export async function answersOf(env: Env, person: string, app: string, page: string | null, named: unknown, now = Date.now()): Promise<Answers | null | { error: 'BAD_ASK' | 'STOPPED' | 'EXPIRED' | 'ENDED' | 'TAKEN' | 'WENT_ON' } | Others> {
  const of = (r: AskRow): Answers => ({ id: r.id, hold: holdOf(r.id, stands(r)), page: r.page_id, seen: r.seen_id, version: r.version, apart: r.apart, from: r.from_version ?? null, ...(r.more_at !== null && (r.state === 'waiting' || r.state === 'taken') ? { unread: true as const } : {}) });
  if (named !== undefined && named !== null && named !== '') {
    const as = isAsk(named) ? holdIn(named) : null, r = as && await env.DB.prepare('SELECT * FROM asks WHERE id = ? AND person_id = ?').bind(as.id, person).first<AskRow>();
    if (!r || (page !== null && r.page_id !== page)) return { error: 'BAD_ASK' };
    if (left(r, now)) return { error: 'EXPIRED' };
    if (r.state === 'stopped') return { error: 'STOPPED' };
    // Over, it is not made a second time by another. The app that made it may go on from what came of it, which it reads first (movedOn).
    if (r.state === 'done' || r.state === 'failed') return r.app === app && page !== null ? of(r) : { error: 'ENDED' };
    if (others(r, app)) return { error: 'OTHERS', to: r.for_app };
    if (atIt(r, app, now)) return { error: 'TAKEN' };
    return another(r, app, as.claim) ? { error: 'WENT_ON' } : of(r);
  }
  if (!page) return null;
  const open = (await env.DB.prepare("SELECT * FROM asks WHERE person_id = ? AND page_id = ? AND state IN ('waiting', 'taken') AND (for_app IS NULL OR for_app = ?) ORDER BY taken_at IS NULL, taken_at, at").bind(person, page, app).all<AskRow>()).results;
  const r = open.find((k) => k.app === app) ?? (open.length === 1 && open[0]!.state === 'waiting' ? open[0] : undefined);
  return r ? of(r) : null;
}

/**
 * Whether the page moved on since the app took the ask: another ask, or a change of the person's own, came first. The app is told
 * once, so it reads the page again and sends its change upon that one; what came first is never written over unseen.
 */
export async function movedOn(env: Env, a: Answers): Promise<string | null> {
  const [now, next] = await Promise.all([latest(env.DB, a.page), nextOf(env.DB, a.page)]), apart = next?.name ?? null;
  if (!now || a.version === null || (now.version <= a.version && apart === a.apart)) return null;
  await env.DB.prepare('UPDATE asks SET version = ?, apart = ? WHERE id = ?').bind(now.version, apart, a.id).run();
  return (next ? await changeOf<{ message: string | null }>(env.R2, a.page, next.name) : now)?.message ?? '';
}

/** The page is up: the ask came to this. Nothing where the person stopped it meanwhile. */
export async function arrived(db: D1Database, app: string, a: Pick<Answers, 'id'>, made: { page: string; version: number | null; /** The change it is, where that waits. */ next?: string | null; said: string | null }, on: RunsOn = {}, now = Date.now()): Promise<void> {
  await db.prepare("UPDATE asks SET state = 'done', app = ?2, model = CASE WHEN ?8 IS NULL AND app = ?2 THEN model ELSE ?8 END, thinking = CASE WHEN ?8 IS NULL AND app = ?2 THEN thinking ELSE ?9 END, taken_at = COALESCE(taken_at, ?6), heard_at = ?6, ended_at = ?6, made_id = ?3, made_version = ?4, made_next = ?7, said = ?5 WHERE id = ?1 AND state IN ('waiting', 'taken') AND (for_app IS NULL OR for_app = ?2)")
    .bind(a.id, app, made.page, made.version, made.said ? oneLine(made.said) : null, now, made.next ?? null, on.model ?? null, on.model ? on.thinking ?? null : null).run();
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
/** An AI of theirs that can be called is called, and then their bell is rung for one that waits: after they are answered, who never wait on it. */
export async function tellOf(env: Env, person: string, a: Ask, get: Get = fetch, nap?: (ms: number) => Promise<void>, again = false): Promise<void> {
  const told = tellAsk(env, person, a, get, nap, again).catch(() => console.error(JSON.stringify({ level: 'warn', event: 'ask.tell' }))).then(() => ring(env as BellEnv, person)), wait = (env as { WAIT?: (p: Promise<unknown>) => void }).WAIT;
  if (wait) wait(told); else await told;
}

const REFUSED = { NOT_FOUND: 404, BAD_WORDS: 400, ASK_LIMIT: 429, RATE_LIMITED: 429, NOT_CONNECTED: 409, TAKEN: 409, TOO_MANY_FILES: 413, FILE_TOO_BIG: 413 } as const;
/** The asks of the page on stage: read and said at /api/pages/{id}/asks, with what their AIs noticed in it, put away at /api/pages/{id}/noticed; what can be put with it at /api/pages/{id}/seconds; said to another, said more over, let go, seen, shown, taken back or put away at /api/asks/{id}/...; all that is open, what came unseen, and what others showed them, at /api/asks. */
export async function asks(request: Request, env: PageEnv, get: Get = fetch, nap?: (ms: number) => Promise<void>): Promise<Response | null> {
  const url = new URL(request.url), k = url.searchParams.get('k');
  const [, page, what] = /^\/api\/pages\/(pg_[a-z0-9]+)\/(asks|noticed|seconds)$/.exec(url.pathname) ?? [], one = /^\/api\/asks\/(ak_[a-z0-9]{12})\/(to|say|stop|seen|show|unshow|hide)$/.exec(url.pathname), all = url.pathname === '/api/asks';
  if ((!page && !one && !all) || !env.DB || !env.R2) return null;
  const at = { ...env, DB: env.DB, R2: env.R2 }, write = request.method === 'POST';
  if (all ? request.method !== 'GET' : write ? what === 'seconds' : one || what === 'noticed' || request.method !== 'GET') return json({ error: 'NOT_FOUND' }, 404);
  if (write && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB), sent = async (): Promise<{ words?: unknown; to?: unknown; from?: unknown; with?: unknown; ticket?: unknown; label?: unknown } | null> => await request.json().catch(() => null) as { words?: unknown; to?: unknown; from?: unknown; with?: unknown; ticket?: unknown; label?: unknown } | null;
  if (all) { const [mine, shown] = p ? await Promise.all([toldOf(at, p.id), sentTo(at, p.id)]) : [[], []]; return json({ asks: mine, shown }); }
  if (one) {
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const id = one[1]!, act = one[2]!;
    if (act === 'say') {
      const g = await giftsOf(request); if ('error' in g) return json(g, REFUSED[g.error]);
      const out = await sayMore(at, p.id, id, g.body?.words, g.gifts);
      if ('error' in out) return json(out, REFUSED[out.error]);
      // Its AI is told what was said now; the ask it takes holds the rest.
      const { proposed: _, ...ask } = out.ask; await tellOf(at, p.id, { ...ask, words: out.words }, get, nap, true);
      return json({ ask: out.ask });
    }
    if (act === 'to') {
      const out = await sayTo(env.DB, p.id, id, (await sent())?.to);
      if ('error' in out) return json(out, REFUSED[out.error]);
      await tellOf(at, p.id, out.ask, get, nap, true);
      return json(out);
    }
    if (act === 'hide') return await putAway(env.DB, p.id, id) ? json({ ok: true }) : json({ error: 'NOT_FOUND' }, 404);
    const a = act === 'stop' ? await stopAsk(env.DB, p.id, id) : act === 'seen' ? await seenAsk(env.DB, p.id, id) : await showAsk(at, p.id, id, act === 'show');
    return a && 'error' in a ? json(a, 429) : a ? json({ ask: a }) : json({ error: 'NOT_FOUND' }, 404);
  }
  if (write) {
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    if (what === 'noticed') return await putNotice(env.DB, p.id, page!, (await sent())?.to) ? json({ ok: true }) : json({ error: 'NOT_FOUND' }, 404);
    const g = await giftsOf(request); if ('error' in g) return json(g, REFUSED[g.error]);
    const b = g.body, out = await askOf(at, p.id, page!, b?.words, k, b?.to, b?.from, b?.with, undefined, b?.ticket, b?.label, g.gifts);
    if ('error' in out) return json(out, REFUSED[out.error]);
    if (!out.existing) await tellOf(at, p.id, out.ask, get, nap);
    // Beside the ask, which the work itself is handed: whether an AI it may go to hears it now, or it waits for one to come.
    const heard = (await connected(env.DB, p.id)).some((a) => a.hears === 'on' && (!out.ask.for || a.name === out.ask.for));
    return json({ ask: out.ask, heard }, 201);
  }
  if (what === 'seconds') return json({ seconds: p && await askable(at, p.id, page!, k) ? await secondsOf(at as LinkEnv & Env, p.id, page!, (url.searchParams.get('seen') ?? '').split(',')) : [] });
  const row = await rowOf(env.DB, page!, placeOf(env));
  return row && await canSee(env as LinkEnv, row, p?.id ?? null, k) ? json(await asksOn(at, page!, p?.id ?? null, k)) : json({ error: 'NOT_FOUND' }, 404);
}
