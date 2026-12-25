import { played } from '../make/inspect.js';
import type { MeterEnv } from '../make/meter.js';
import { COVER_NAME, filesOf } from './covers.js';
import { recordGate } from './meta.js';

/*
 * The looks kept pages wait for (`page_checks`), one row a page: asked where a page is kept before its look is done
 * (`askCheck`), played one page at a time (`checkPage`) by the looks queue or the clock (`checksDue`). The row is the only
 * word on it: a queue message says "look at this page now" and nothing more, so one lost, late or delivered twice changes
 * nothing. It is the same look an upload gets (the same hash reuse, the phone first). What it finds takes no page down:
 * the gates are kept on the page's meta, for its maker. A page no box answers for is tried again, each time later, and
 * then stands as `stuck`.
 */
export interface ChecksEnv extends MeterEnv { R2?: R2Bucket; LOOKS_PER_DAY?: string }
export type CheckState = 'waiting' | 'passed' | 'failed' | 'stuck';
/** The queue's word to look at a page. */
export interface LookMsg { readonly look: string }
export const isLook = (m: unknown): m is LookMsg => typeof m === 'object' && m !== null && typeof (m as LookMsg).look === 'string';

/** The waits before the second, third and fourth tries; past them the page is stuck. */
export const RETRY_MS = [60_000, 5 * 60_000, 25 * 60_000] as const;
/** How long one try holds its page: the phone, the other screens and the smoke, each to its own limit (src/make/critic.ts). */
export const HOLD_MS = 6 * 60_000;
/** The most pages one tick plays, one after another. */
export const DUE_PER_TICK = 12;
/** No look is started this long after the tick began: the tick's lease is 15 minutes (src/run/lease.ts). */
export const DUE_TICK_MS = 10 * 60_000;

/** Asks for a look at a page as it stands now; one asked before, of the page as it was, is let go of. */
export async function askCheck(db: D1Database, page: string, now = Date.now()): Promise<void> {
  await db.prepare("INSERT INTO page_checks (page_id, state, next_at, at) VALUES (?1, 'waiting', ?2, ?2) ON CONFLICT(page_id) DO UPDATE SET state = 'waiting', tries = 0, next_at = excluded.next_at, paid = 0, at = MAX(excluded.at, page_checks.at + 1)")
    .bind(page, now).run();
}

/** What one try came to: the state it left and, still waiting, when it is tried next; `idle` where there was nothing to play (done, held by another try, or not due). */
export type Tried = { state: 'waiting'; next: number } | { state: Exclude<CheckState, 'waiting'> | 'idle' };
const IDLE: Tried = { state: 'idle' };

/** Plays one waiting page and keeps what its look found. */
export async function checkPage(env: ChecksEnv, page: string, now = Date.now()): Promise<Tried> {
  const db = env.DB, r2 = env.R2;
  if (!db || !r2 || !env.CSIDE) return IDLE;
  // Taken for this try alone: the same page asked for twice at once is played once.
  const row = await db.prepare("UPDATE page_checks SET tries = tries + 1, next_at = ?2 WHERE page_id = ?1 AND state = 'waiting' AND next_at <= ?3 AND EXISTS (SELECT 1 FROM pages WHERE id = ?1 AND deleted_at IS NULL AND disabled_at IS NULL) RETURNING tries, paid, at, (SELECT made_by FROM pages WHERE id = ?1) AS person")
    .bind(page, now + HOLD_MS, now).first<{ tries: number; paid: number; at: number; person: string }>();
  if (!row) return IDLE;
  /** Written only while the row is still this try's: a page changed as it was played has asked again. */
  const settle = async (state: CheckState, next = now, paid = row.paid, tries = row.tries): Promise<boolean> =>
    (await db.prepare('UPDATE page_checks SET state = ?, next_at = ?, paid = ?, tries = ? WHERE page_id = ? AND at = ? AND tries = ? RETURNING page_id').bind(state, next, paid, tries, page, row.at, row.tries).first()) !== null;
  const html = await (await r2.get(`pages/${page}/index.html`))?.text();
  if (!html) { await db.prepare('DELETE FROM page_checks WHERE page_id = ? AND at = ?').bind(page, row.at).run(); return IDLE; }
  const seen = await played(env, row.person, html, await filesOf(r2, page), undefined, { paid: row.paid === 1 });
  // Its maker's day is spent: it waits for the next one, and this was no try.
  if (seen.over) {
    const next = (Math.floor(now / 86_400_000) + 1) * 86_400_000;
    return (await settle('waiting', next, 0, row.tries - 1)) ? { state: 'waiting', next } : IDLE;
  }
  const wait = RETRY_MS[row.tries - 1];
  const state: CheckState = seen.faults.length ? 'failed' : seen.looked ? 'passed' : wait === undefined ? 'stuck' : 'waiting';
  const next = Date.now() + (wait ?? 0);
  if (!(await settle(state, next, 1))) return IDLE;
  if (state === 'waiting') return { state, next };
  await recordGate(db, page, seen.gates, now).catch(() => undefined);
  await db.prepare('UPDATE page_meta SET unchecked = ? WHERE page_id = ?').bind(seen.looked ? null : 1, page).run();
  // The first screen this look shot is its cover, where it has none.
  if (seen.card && !(await db.prepare('SELECT cover FROM pages WHERE id = ?').bind(page).first<{ cover: string | null }>())?.cover) {
    await r2.put(`pages/${page}/assets/${COVER_NAME}`, Uint8Array.from(atob(seen.card), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } });
    await db.prepare('UPDATE pages SET cover = ? WHERE id = ? AND cover IS NULL').bind(COVER_NAME, page).run();
  }
  return { state };
}

/** The clock's turn: the pages due, oldest first, as many as fit in its time. */
export async function checksDue(env: ChecksEnv, n = DUE_PER_TICK, now = Date.now()): Promise<{ looked: string[]; left: number }> {
  const out = { looked: [] as string[], left: 0 };
  if (!env.DB || !env.R2 || !env.CSIDE) return out;
  const rows = (await env.DB.prepare("SELECT c.page_id AS id FROM page_checks c JOIN pages p ON p.id = c.page_id WHERE c.state = 'waiting' AND c.next_at <= ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL ORDER BY c.next_at ASC LIMIT ?")
    .bind(now, n + 1).all<{ id: string }>()).results ?? [];
  out.left = Math.max(0, rows.length - n);
  const until = Date.now() + DUE_TICK_MS;
  for (const [i, r] of rows.slice(0, n).entries()) {
    if (Date.now() > until) { out.left = rows.length - i; break; }
    const { state: went } = await checkPage(env, r.id, Date.now());
    if (went === 'passed' || went === 'failed') out.looked.push(r.id);
  }
  return out;
}
