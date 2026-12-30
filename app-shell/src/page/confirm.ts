import { landNext, rowOf, type PageEnv, type Row } from './bundle.js';
import { askCheck, grant, OWN_MS, sendLook } from './checks.js';
import { latest } from './versions.js';
import { foundNext } from './found.js';
import { reportedOf } from './meta.js';
import { changeOf, dropNext, enough, lookOf, nextFile, shownOf, uponOf } from './next.js';
import type { OpenSource } from './terms.js';

/*
 * A new work goes to the Lounge by itself (src/page/byitself.ts); a change an app sends to a page someone else can reach
 * waits for its owner's yes (Everyone, CONTEXT.md), and they alone see it until then (`changesWait`, owner 2026-12-29).
 * Whoever turned that off has it land by itself once its check passes, but for one they asked to look at first (`hold`)
 * and one that brings something of somebody's own: what its agent said in `personal`, and what tiffin reads in it that
 * the work did not have before (src/page/byitself.ts bringsOwn). An agent's own judgement holds nothing.
 *
 * Held, it stands apart as a change that waits for its look does (src/page/next.ts), and takes the page's place once it
 * has both: its owner's word, and what a change of that page always needed of its look. Whichever comes last lands it,
 * once: `page_checks.yours` is taken down in one statement by whoever lands it. A change made upon one that waits is
 * held too, whoever sends it, or what was not kept would go out with it; undone, the page's owner is back at the one before.
 */
type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
/** The changes kept under the last one, for its owner to step back to. */
export const UPON_MAX = 8;

/** Whether anyone but its owner can come to a page: in the Lounge, by its link, by a copy of it there, or as what they were shown. */
const reached = async (db: D1Database, p: Row & { link_gen: number }): Promise<boolean> => p.lounge_at !== null || p.link_gen > 0
  || Boolean(await db.prepare('SELECT 1 FROM pages WHERE copy_of = ?1 AND deleted_at IS NULL UNION ALL SELECT 1 FROM asks WHERE made_id = ?1 AND shown_at IS NOT NULL AND put_at IS NULL').bind(p.id).first());

/**
 * Whether what an app sends waits for the owner's word: only where the page is one others can reach, and where the caller
 * found a reason (`hold`: src/page/bundle.ts). Everything else lands by itself once its check passes.
 */
export async function needsWord(env: Env, p: Row & { link_gen: number }, by: string, hold: boolean): Promise<boolean> {
  if (!by.startsWith('app:') || !(await reached(env.DB, p))) return false;
  return hold;
}

/** Whether every change an app sends to a work of theirs waits for their yes: so for every account until its person turns it off (`hold` says it of one). */
export const changesWait = async (db: D1Database, person: string): Promise<boolean> => (await db.prepare('SELECT changes_wait FROM people WHERE id = ?').bind(person).first<{ changes_wait: number }>())?.changes_wait === 1;
export const setChangesWait = async (db: D1Database, person: string, on: boolean): Promise<void> => { await db.prepare('UPDATE people SET changes_wait = ? WHERE id = ?').bind(on ? 1 : 0, person).run(); };

/** A change that waits, as its owner is told of it: what it says, whose it is, and what it is seen against (a version, or the change under it). */
export interface Kept { change: string; said?: string; app?: string; /** What its maker said made it, and at which level; when it came; and its front, where it has one of its own. */ model?: string; thinking?: string; at?: number; picture?: string; before: number | string; /** Keeping it puts it up now; else once its look is in. */ ready: boolean }
interface Row0 { next: string | null; state: string; yours: number; back: string | null; at: number }
const checkRow = (db: D1Database, page: string): Promise<Row0 | null> => db.prepare('SELECT next, state, yours, back, at FROM page_checks WHERE page_id = ?').bind(page).first<Row0>();
const shown = (env: Env, p: Row, r: Row0 | null): Promise<string | null> => shownOf(env.R2, p.id, r?.next ? { name: r.next, state: r.state } : null, p.lounge_at !== null);

interface Said { by: string; message: string | null; upon?: string[]; at?: number; cover?: string | null; coverGiven?: boolean; b?: { meta?: unknown; model?: unknown; thinking?: unknown } }
/** The front of the change its owner is shown: the one it brought, else what its look shot. */
export async function heldPicture(env: Env, p: Row): Promise<{ type: string; body: ArrayBuffer } | null> {
  const name = await shown(env, p, await checkRow(env.DB, p.id)); if (!name) return null;
  const [c, look] = await Promise.all([changeOf<Said>(env.R2, p.id, name), lookOf(env.R2, p.id, name)]);
  if (c?.coverGiven && c.cover) { const o = await nextFile(env.R2, p.id, name, 'assets/' + c.cover), type = o?.httpMetadata?.contentType; return o && type?.startsWith('image/') ? { type, body: await o.arrayBuffer() } : null; }
  return look?.card ? { type: 'image/jpeg', body: Uint8Array.from(atob(look.card), (x) => x.charCodeAt(0)).buffer } : null;
}

/** The change of a page that its owner is shown and has not kept; null where there is none. */
export async function waitsFor(env: Env, p: Row): Promise<Kept | null> {
  const r = await checkRow(env.DB, p.id), name = await shown(env, p, r);
  if (!name || (name === r!.next && !r!.yours)) return null;
  const [c, look, now] = await Promise.all([changeOf<Said>(env.R2, p.id, name), lookOf(env.R2, p.id, name), latest(env.DB, p.id)]);
  const made = c && reportedOf(c.b?.meta, c.b?.model, c.b?.thinking);
  return c && { change: name, ...(made?.model ? { model: made.model, ...(made.thinking ? { thinking: made.thinking } : {}) } : {}), at: c.at ?? r!.at, ...((c.coverGiven && c.cover) || look?.card ? { picture: `/api/pages/${p.id}/versions/0/picture?at=${name}` } : {}), ...(c.message ? { said: c.message } : {}), ...(c.by.startsWith('app:') ? { app: c.by.slice(4) } : {}), before: c.upon?.[0] ?? now?.version ?? 1, ready: enough(look, p.lounge_at !== null) };
}

/** What the change its owner is shown stands on: the list it brought, where it brought one, and what its own code loads. Null where none waits. */
export async function heldStands(env: Env, p: Row): Promise<{ list?: OpenSource[]; found: OpenSource[] } | null> {
  const k = await waitsFor(env, p); if (!k) return null;
  const [c, found] = await Promise.all([changeOf<{ terms?: { open_source?: OpenSource[] | null } }>(env.R2, p.id, k.change), foundNext(env.R2, p.id, k.change)]), list = c?.terms?.open_source;
  return { ...(list === undefined ? {} : { list: list ?? [] }), found };
}

/** The change its owner undid last is let go of: another came, or that one was undone too. */
export async function forgetUndone(env: Env, page: string): Promise<void> {
  const r = await env.DB.prepare('SELECT back FROM page_checks WHERE page_id = ? AND back IS NOT NULL').bind(page).first<{ back: string }>();
  if (!r) return;
  await env.DB.prepare('UPDATE page_checks SET back = NULL WHERE page_id = ? AND back = ?').bind(page, r.back).run();
  await dropNext(env.R2, page, r.back);
}

/** Its row as it was read, and only then: what came in between is seen first. Its new time, or null. */
const claim = async (db: D1Database, page: string, r: Row0, to: { next: string | null; yours: boolean; state: string; back?: string | null }, now: number): Promise<number | null> =>
  (await db.prepare(`UPDATE page_checks SET next = ?6, yours = ?7, state = ?8, back = ?9, tries = CASE ?8 WHEN 'waiting' THEN 1 ELSE tries END, paid = 1, next_at = ?10, at = MAX(?11, at + 1), eye = NULL WHERE page_id = ?1 AND at = ?2 AND state = ?3 AND yours = ?4 AND next IS ?5 RETURNING at`)
    .bind(page, r.at, r.state, r.yours, r.next, to.next, to.yours ? 1 : 0, to.state, to.back ?? null, now + OWN_MS, now).first<{ at: number }>())?.at ?? null;
const lookAgain = async (env: Env, page: string, o: { next?: string; yours?: boolean } = {}): Promise<void> => {
  if (!env.CSIDE) return;
  await askCheck(env.DB, page, { ...o, free: true });
  await sendLook(env, page, 0);
};

/** Its owner keeps it: it takes the page's place, now or, where its look is still to come, by itself once that is in (`kept` false). */
async function keep(env: Env, p: Row, change: string, r: Row0, now: number): Promise<{ kept: boolean; version?: number; before?: number } | null> {
  const before = (await latest(env.DB, p.id))?.version ?? 1, top = r.next === change, lounge = p.lounge_at !== null, look = await lookOf(env.R2, p.id, change), names = [r.next!, ...await uponOf(env.R2, p.id, r.next!)];
  if (top && !r.yours) return null;
  if (!enough(look, lounge)) {
    // Its look goes on, and lands it once it passes; one a person at tiffin is to open waits for them.
    if (top) return await env.DB.prepare('UPDATE page_checks SET yours = 0 WHERE page_id = ? AND at = ? AND state = ? AND next = ? AND yours = 1 RETURNING at').bind(p.id, r.at, r.state, change).first() ? { kept: false } : null;
    if (await claim(env.DB, p.id, r, { next: change, yours: false, state: 'waiting' }, now) === null) return null;
    await lookAgain(env, p.id, { next: change });
    return { kept: false };
  }
  // The row says it waits, no longer for its owner: were this cut off here, the clock would land it.
  const at = await claim(env.DB, p.id, r, { next: change, yours: false, state: 'waiting' }, now);
  if (at === null) return null;
  try { await landNext(env, p.id, change, look); }
  catch (e) { await env.DB.prepare('UPDATE page_checks SET next = ?3, yours = ?4, state = ?5 WHERE page_id = ?1 AND at = ?2').bind(p.id, at, r.next, r.yours, r.state).run(); throw e; }
  // What its look said stands of the page now; one that is not over goes on, of the page as it plays.
  const state = look.passed ? 'passed' : top && r.state !== 'waiting' ? r.state : null;
  if (look.passed && !look.looked) await env.DB.prepare('DELETE FROM page_checks WHERE page_id = ? AND at = ?').bind(p.id, at).run();
  else if (state) await env.DB.prepare('UPDATE page_checks SET next = NULL, state = ?3 WHERE page_id = ?1 AND at = ?2').bind(p.id, at, state).run();
  else await lookAgain(env, p.id);
  if (state === 'passed') await grant(env.DB, p.id, now);
  for (const name of new Set([...names, ...(r.back ? [r.back] : [])])) await dropNext(env.R2, p.id, name);
  // The version it is now, and the one it was: whom it is for can be turned back again.
  return { kept: true, version: (await latest(env.DB, p.id))?.version ?? before, before };
}

/** Puts a change where the last one was, or with none the page itself. */
async function put(env: Env, p: Row, r: Row0, name: string | null, back: string | null, now: number): Promise<boolean> {
  const look = name ? await lookOf(env.R2, p.id, name) : null, over = look?.passed ?? !env.CSIDE;
  if (await claim(env.DB, p.id, r, { next: name, yours: name !== null, state: over ? 'passed' : 'waiting', back }, now) === null) return false;
  if (!over) await lookAgain(env, p.id, name ? { next: name, yours: true } : {});
  return true;
}

/** Its owner undoes it: the change it was made upon is the last again, or the page as it is. It can be brought back until another comes. */
async function undo(env: Env, p: Row, change: string, r: Row0, now: number): Promise<boolean> {
  const under = (await uponOf(env.R2, p.id, change))[0], to = under && await changeOf(env.R2, p.id, under) ? under : null;
  if (!(await put(env, p, r, to, change, now))) return false;
  // One that did not pass, made upon it, goes with it, as does what was undone before.
  for (const gone of [r.next !== change ? r.next : null, r.back]) if (gone && gone !== change) await dropNext(env.R2, p.id, gone);
  return true;
}
async function bringBack(env: Env, p: Row, change: string, r: Row0, now: number): Promise<boolean> {
  return r.back === change && ((await uponOf(env.R2, p.id, change))[0] ?? null) === r.next && put(env, p, r, change, null, now);
}

/** What the page's owner says of a change that waits for them, by its name: so what they press is what they saw. */
export async function change(env: Env, page: string, b: { change?: unknown; do?: unknown }, place: string, now = Date.now()): Promise<[{ ok: true; kept?: boolean; version?: number; before?: number } | { error: string }, number]> {
  const name = typeof b.change === 'string' && /^[a-f0-9]{20}$/.test(b.change) ? b.change : '';
  if (b.do !== 'keep' && b.do !== 'undo' && b.do !== 'back') return [{ error: 'BAD_CHANGE' }, 400];
  // Read again once: its look may have come in as they pressed.
  for (let i = 0; i < 2; i++) {
    const p = await rowOf(env.DB, page, place), r = p && await checkRow(env.DB, page);
    if (!p || !r || !name || (b.do !== 'back' && await shown(env, p, r) !== name)) break;
    const out = b.do === 'keep' ? await keep(env, p, name, r, now) : await (b.do === 'undo' ? undo : bringBack)(env, p, name, r, now) ? {} : null;
    if (out) return [{ ok: true, ...out }, 200];
  }
  return [{ error: 'MOVED' }, 409];
}
