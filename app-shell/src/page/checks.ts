import { NO_DRAFT } from '../carried/visit.js';
import type { DeviceKind, Devices, Mark } from '../make/devices.js';
import { played, type Played } from '../make/inspect.js';
import { verdictOf } from '../make/verdict.js';
import { forApp, type MeterEnv } from '../make/meter.js';
import { lookBeat, looksSilent } from '../beat/beat.js';
import { landNext } from './bundle.js';
import type { GoMsg } from './byitself.js';
import { opens } from './door.js';
import { COVER_NAME, filesOf, putFront } from './covers.js';
import { dropNext, keepLook, nextHtml } from './next.js';
import { recordGate } from './meta.js';

/*
 * The looks kept pages wait for (`page_checks`), one row a page: asked where a page is kept before its look is done
 * (`askCheck`), played one page at a time (`checkPage`) by the looks queue or the clock (`checksDue`). The row is the only
 * word on it: a queue message says "look at this page now" and nothing more, so one lost, late or delivered twice changes
 * nothing. It is the same look an upload gets (the same hash reuse, the phone first). What it finds takes no page down:
 * the gates are kept on the page's meta, for its maker. A page no box answers for is tried again, each time later, and
 * then stands as `stuck`: where it is to go to the Lounge, or is a change of a work there, a person at tiffin opens it on a
 * phone (`view`) and says whether it plays (`eye`).
 */
export interface ChecksEnv extends MeterEnv { R2?: R2Bucket; LOOKS_PER_DAY?: string; LOOKS?: Queue<LookMsg | GoMsg> }
export type CheckState = 'waiting' | 'passed' | 'failed' | 'stuck';
/** The queue's word to look at a page. */
export interface LookMsg { readonly look: string }
export const isLook = (m: unknown): m is LookMsg => typeof m === 'object' && m !== null && typeof (m as LookMsg).look === 'string';

/** The waits before the second, third and fourth tries; past them the page is stuck. */
export const RETRY_MS = [60_000, 5 * 60_000, 25 * 60_000] as const;
/** How long one try holds its page: the phone, the other screens and the smoke, each to its own limit (src/make/critic.ts). */
export const HOLD_MS = 6 * 60_000;
/** The most pages one tick plays, one after another, and the most it hands to the queue. */
export const DUE_PER_TICK = 12, SENT_PER_TICK = 100, OLD_PER_TICK = 20;
/** No look is started this long after the tick began: the tick's lease is 15 minutes (src/run/lease.ts). */
export const DUE_TICK_MS = 10 * 60_000;

/** How long an upload's own look has to end after the upload was answered (a Worker is kept about 30 s past its answer), and when the queue takes it up if it has not. */
export const OWN_MS = 40_000, TAKE_UP_S = 45;
/** Files put one by one are looked at once, this long after the last. */
export const PUT_S = 20;

/** The ask one try answers: a page changed since has another. */
interface Ask { at: number; tries: number; paid: number; next: string | null }

/** Asks for a look at a page as it stands now, due in `wait` ms; one asked before, of the page as it was, is let go of, and a wish for the Lounge stays. */
export async function askCheck(db: D1Database, page: string, o: { wait?: number; tries?: number; lounge?: boolean; /** The change it is a look at (src/page/next.ts), not the page as it plays. */ next?: string; /** That change waits for its owner's word too (src/page/confirm.ts). */ yours?: boolean; /** Nothing of its look is still to come. */ passed?: boolean; /** What that one found, where it is over already. */ found?: Found | null; /** Asked by tiffin, not by a change: nothing of its maker's day is spent. */ free?: boolean } = {}, now = Date.now()): Promise<Ask> {
  const tries = o.tries ?? 0, next = o.next ?? null;
  const r = await db.prepare("INSERT INTO page_checks (page_id, state, tries, next_at, paid, at, lounge, next, yours, found) VALUES (?1, ?8, ?2, ?3, ?4, ?5, ?6, ?7, ?9, ?10) ON CONFLICT(page_id) DO UPDATE SET state = excluded.state, tries = excluded.tries, next_at = excluded.next_at, paid = excluded.paid, at = MAX(excluded.at, page_checks.at + 1), found = excluded.found, next = excluded.next, yours = excluded.yours, view = NULL, eye = NULL, lounge = MAX(excluded.lounge, page_checks.lounge) RETURNING at")
    .bind(page, tries, now + (o.wait ?? 0), tries || o.free ? 1 : 0, now, o.lounge ? 1 : 0, next, o.passed ? 'passed' : 'waiting', next && o.yours ? 1 : 0, o.found ? JSON.stringify(o.found) : null).first<{ at: number }>();
  return { at: r!.at, tries, paid: tries || o.free ? 1 : 0, next };
}

/** Sends the queue's word, where there is a queue; the clock reads the rows either way. */
export const sendLook = (env: ChecksEnv, page: string, delaySeconds: number): Promise<void> =>
  Promise.resolve().then(() => env.LOOKS?.send({ look: page }, { delaySeconds })).then(() => undefined, (e: unknown) => console.error(JSON.stringify({ level: 'warn', event: 'looks.send_down', page, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })));

/** A page played whole before it was kept: an ask of the page as it was is over, and a wish for the Lounge is granted. `found`: what that look came to. */
export async function passedNow(db: D1Database, page: string, found: Found | null = null, now = Date.now()): Promise<void> {
  if (found) { await askCheck(db, page, { passed: true, found }, now); await grant(db, page, now); return; }
  if (await db.prepare("UPDATE page_checks SET state = 'passed', at = MAX(?2, at + 1), found = NULL, next = NULL, yours = 0 WHERE page_id = ?1 RETURNING page_id").bind(page, now).first()) await grant(db, page, now);
}
const viewKey = (): string => crypto.randomUUID().replace(/-/g, '');

/**
 * A page's maker asks for the Lounge. A page whose look has passed goes there now; any other goes there by itself once it
 * passes, and one that did not pass stays out until a change of it does. Where nothing can play it, it goes as asked.
 */
export async function wishLounge(env: ChecksEnv, page: string, now = Date.now()): Promise<{ lounge: 'in'; /** It goes as it was: a change of it waits for its owner's word. */ held?: true } | { lounge: 'waits'; held?: true; /** A person at tiffin opens it, as no browser of tiffin's could. */ person?: true } | { lounge: 'no'; says: string[] }> {
  const db = env.DB!, into = async (): Promise<{ lounge: 'in' }> => { await db.batch([opens(db, page), db.prepare('UPDATE pages SET lounge_at = COALESCE(lounge_at, ?) WHERE id = ?').bind(now, page)]); return { lounge: 'in' }; };
  if (!env.CSIDE || !env.LOOKS) return into();
  // Written before it is read: a look that ends in between grants it.
  await db.prepare("UPDATE page_checks SET lounge = 1 WHERE page_id = ? AND (state IN ('waiting', 'stuck') OR next IS NOT NULL)").bind(page).run();
  const c = await checkOf(db, page);
  const held = async (): Promise<boolean> => {
    const m = await db.prepare('SELECT unchecked, gate FROM page_meta WHERE page_id = ?').bind(page).first<{ unchecked: number | null; gate: string | null }>();
    return !!m && m.unchecked !== 1 && m.gate !== null && (JSON.parse(m.gate) as { g2?: string }).g2 === 'pass';
  };
  if (c && !c.change && c.state === 'waiting') return { lounge: 'waits' };
  if (c && !c.change && c.state === 'stuck') { await db.prepare('UPDATE page_checks SET view = COALESCE(view, ?) WHERE page_id = ?').bind(viewKey(), page).run(); return { lounge: 'waits', person: true }; }
  if (c && !c.change && c.state === 'failed') return { lounge: 'no', says: c.says };
  const as = c?.yours ? { held: true as const } : {};
  if (c && !c.change || await held()) { await db.prepare('UPDATE page_checks SET lounge = 0 WHERE page_id = ?').bind(page).run(); return { ...await into(), ...as }; }
  // The page as it plays was never seen to pass. A change of it is on its way, or it is looked at now.
  if (!c) { await askCheck(db, page, { lounge: true }, now); await sendLook(env, page, 0); }
  return { lounge: 'waits', ...as };
}
/** The Lounge, where the page's maker asked for it: once, and never for a page gone since. */
export const grant = (db: D1Database, page: string, now: number) => db.batch([
  opens(db, page, 'AND deleted_at IS NULL AND disabled_at IS NULL AND EXISTS (SELECT 1 FROM page_checks WHERE page_id = ?1 AND lounge = 1)'),
  db.prepare('UPDATE pages SET lounge_at = ?2 WHERE id = ?1 AND lounge_at IS NULL AND deleted_at IS NULL AND disabled_at IS NULL AND EXISTS (SELECT 1 FROM page_checks WHERE page_id = ?1 AND lounge = 1)').bind(page, now),
  db.prepare('UPDATE page_checks SET lounge = 0 WHERE page_id = ?').bind(page),
]);

/**
 * A page just kept, before its whole look is in. `rest` is the upload's own look, still going: it may end after the
 * answer, and the queue takes the page up where it does not. With no `rest`, `seen` is what that look came to, unplayed.
 */
export async function keepLooking(env: ChecksEnv & { WAIT?: (p: Promise<unknown>) => void }, page: string, o: { seen: Played | null; rest: Promise<Played> | null; lounge?: boolean; next?: string; yours?: boolean }): Promise<void> {
  const ask = await askCheck(env.DB!, page, { tries: 1, wait: OWN_MS, lounge: o.lounge, ...(o.next ? { next: o.next, yours: o.yours } : {}) });
  const end = async (seen: Played): Promise<void> => {
    await heard(env, seen);
    const went = await settle(env, page, ask, seen);
    if (went.state === 'waiting' && went.next - Date.now() < 3600_000) await sendLook(env, page, Math.ceil((went.next - Date.now()) / 1000));
  };
  if (!o.rest) return o.seen ? end(o.seen) : undefined;
  await sendLook(env, page, TAKE_UP_S);
  env.WAIT?.(o.rest.then(end).catch((e: unknown) => console.error(JSON.stringify({ level: 'warn', event: 'page.look_rest', page, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }))));
}

/** What one try came to: the state it left and, still waiting, when it is tried next; `idle` where there was nothing to play (done, held by another try, or not due). */
export type Tried = { state: 'waiting'; next: number } | { state: Exclude<CheckState, 'waiting'> | 'idle' };
const IDLE: Tried = { state: 'idle' };

/** Plays one waiting page and keeps what its look found. */
export async function checkPage(env: ChecksEnv, page: string, now = Date.now()): Promise<Tried> {
  const db = env.DB, r2 = env.R2;
  if (!db || !r2 || !env.CSIDE) return IDLE;
  // Taken for this try alone: the same page asked for twice at once is played once.
  const row = await db.prepare("UPDATE page_checks SET tries = tries + 1, next_at = ?2 WHERE page_id = ?1 AND state = 'waiting' AND next_at <= ?3 AND EXISTS (SELECT 1 FROM pages WHERE id = ?1 AND deleted_at IS NULL AND disabled_at IS NULL) RETURNING tries, paid, at, next, eye, (SELECT made_by FROM pages WHERE id = ?1) AS person, (SELECT by FROM page_versions WHERE page_id = ?1 ORDER BY version DESC LIMIT 1) AS sent_by")
    .bind(page, now + HOLD_MS, now).first<Ask & { person: string; sent_by: string | null; eye: 'plays' | 'fails' | null }>();
  if (!row) return IDLE;
  const html = row.next ? await nextHtml(r2, page, row.next) : await (await r2.get(`pages/${page}/index.html`))?.text();
  if (!html) { await db.prepare('DELETE FROM page_checks WHERE page_id = ? AND at = ?').bind(page, row.at).run(); return IDLE; }
  // A person saw it on a phone: their word is the look.
  if (row.eye) return settle(env, page, row, { faults: row.eye === 'fails' ? [{ code: 'LOOK' as const, at: 'phone', says: 'a person at tiffin opened it on a phone and it did not play' }] : [], looked: true, gates: { ...verdictOf({ html, look: null }), g2: row.eye === 'fails' ? 'fail' : 'pass' } });
  const seen = await played(forApp(env, row.sent_by?.startsWith('app:') ? row.sent_by.slice(4) : null), row.person, html, await filesOf(r2, page, row.next), undefined, { paid: row.paid === 1 });
  await heard(env, seen);
  return settle(env, page, row, seen);
}

/** Whether the browser opens an empty page: what tells a browser that is silent from a page too heavy for it. */
const opensEmpty = async (env: ChecksEnv): Promise<boolean> => {
  try {
    const r = await env.CSIDE!.fetch('https://cside/load', { method: 'POST', headers: { 'content-type': 'application/json', 'x-box': 'beat' }, signal: AbortSignal.timeout(40_000),
      body: JSON.stringify({ page: '<!doctype html><title>tiffin</title>', loads: [{ viewport: { width: 390, height: 844 }, settleMs: 0, steps: [] }] }) });
    return r.ok && ((await r.json()) as { outs?: { ok?: boolean }[] }).outs?.[0]?.ok === true;
  } catch { return false; }
};

/**
 * Whether the browser answered, for the system's health (src/beat/beat.ts). A page refused before it was played, one looked at
 * before, or one not played for its maker's day, says nothing of it; one that got no answer says so only if an empty page gets none either.
 */
const heard = async (env: ChecksEnv, seen: Played): Promise<void> => { if (!seen.reused && (seen.looked || (!seen.over && !seen.faults.length))) await lookBeat(env, seen.looked || (await opensEmpty(env))); };

/** Writes what a try found, and only while the page still waits for that try: one changed as it was played has asked again. */
async function settle(env: ChecksEnv, page: string, ask: Ask, seen: Played): Promise<Tried> {
  const db = env.DB!, r2 = env.R2!, now = Date.now();
  const write = async (state: CheckState, next: number, paid: number, tries: number, /** Only while it waits for its owner's word. */ held = false): Promise<boolean> =>
    (await db.prepare("UPDATE page_checks SET state = ?1, next_at = ?2, paid = ?3, tries = ?4, found = ?5, eye = NULL, view = CASE WHEN ?1 = 'stuck' THEN ?9 END WHERE page_id = ?6 AND at = ?7 AND tries = ?8 AND state = 'waiting' AND yours >= ?10 RETURNING page_id")
      .bind(state, next, paid, tries, JSON.stringify(foundOf(seen)), page, ask.at, ask.tries, viewKey(), held ? 1 : 0).first()) !== null;
  // Its maker's day is spent: it waits for the next one, and this was no try.
  if (seen.over) {
    const next = (Math.floor(now / 86_400_000) + 1) * 86_400_000;
    return (await write('waiting', next, 0, ask.tries - 1)) ? { state: 'waiting', next } : IDLE;
  }
  // Played on the phone alone is played again for the other screens, and stands as it is once the tries are done.
  const wait = RETRY_MS[ask.tries - 1], whole = seen.looked && !seen.partial;
  const state: CheckState = seen.faults.length ? 'failed' : whole ? 'passed' : wait !== undefined ? 'waiting' : seen.looked ? 'passed' : 'stuck';
  const next = now + (wait ?? 0);
  // A change that passed takes the page's place first, so its row says passed only of what plays. Asked again since, it is not
  // the page's change any more. One no box could play takes its place too, unplayed, as a new page does; in the Lounge a
  // person sees it first.
  const shown = ask.next !== null && state === 'stuck' && !!(await db.prepare('SELECT 1 FROM pages p LEFT JOIN pages q ON q.id = p.take_of WHERE p.id = ? AND COALESCE(p.lounge_at, q.lounge_at) IS NOT NULL').bind(page).first());
  const lands = ask.next !== null && (state === 'passed' || state === 'stuck') && !shown;
  let done: string[] = [];
  if (lands) {
    const look = { looked: seen.looked, passed: state === 'passed', gates: seen.gates, ...(seen.card ? { card: seen.card } : {}) };
    const waits = (yours: 0 | 1): Promise<unknown> => db.prepare("SELECT 1 FROM page_checks WHERE page_id = ? AND at = ? AND tries = ? AND state = 'waiting' AND yours = ?").bind(page, ask.at, ask.tries, yours).first();
    // Its owner's word is still to come (src/page/confirm.ts): what this found waits with it. Kept by them just now, it takes its place here.
    if (await waits(1)) { await keepLook(r2, page, ask.next!, look); if (await write(state, next, 1, ask.tries, true)) return { state }; }
    if (!(await waits(0))) return IDLE;
    done = await landNext({ ...env, DB: db, R2: r2 }, page, ask.next!, look);
  }
  if (!(await write(state, next, 1, ask.tries))) return IDLE;
  if (lands) { await db.prepare('UPDATE page_checks SET next = NULL WHERE page_id = ? AND at = ?').bind(page, ask.at).run(); for (const name of done) await dropNext(r2, page, name); }
  // The first screen this look shot is its cover, where it has none.
  if (seen.card && !ask.next && !(await db.prepare('SELECT cover FROM pages WHERE id = ?').bind(page).first<{ cover: string | null }>())?.cover) {
    await putFront(r2, page, Uint8Array.from(atob(seen.card), (c) => c.charCodeAt(0)));
    await db.prepare('UPDATE pages SET cover = ? WHERE id = ? AND cover IS NULL').bind(COVER_NAME, page).run();
  }
  if (state === 'waiting') return { state, next };
  // A change that did not pass says nothing of the page that plays.
  if (ask.next && !lands) return { state };
  await recordGate(db, page, seen.gates, now).catch(() => undefined);
  await db.prepare('UPDATE page_meta SET unchecked = ? WHERE page_id = ?').bind(seen.looked ? null : 1, page).run();
  if (state === 'passed') await grant(db, page, now);
  return { state };
}

/** What a look found, as the page's row keeps it. */
export interface Found { says: string[]; /** Of a look that did not pass, what stopped it alone. */ stops?: string[]; /** What each of them is, by its code. */ codes?: string[]; devices?: Devices }
export const foundOf = (seen: Played): Found => ({ says: [...seen.faults.map((f) => f.says), ...(seen.polish ?? []).map((p) => p.says)].slice(0, 12), codes: [...new Set([...seen.faults, ...(seen.polish ?? [])].map((f) => f.code))], ...(seen.stops ? { stops: seen.stops.map((f) => f.says) } : {}), ...(seen.devices ? { devices: seen.devices } : {}) });
/** What a look says for an agent's craft and not for its maker to mend: a page may be still on purpose, and frames are timed with no GPU. */
export const ADVICE = ['STILL', 'SLOW_FRAME'];
/** How tiffin's look at a page stands, by kind of screen. */
export interface Looked { is: CheckState; on: Record<DeviceKind, Mark> }
/**
 * The last look at a page as its maker is shown it (web/src/AskLine.tsx): of the page, or of the change of it that waits for their word.
 * `fixes`: what it found, by code, what would not play first. `look`: how it stands screen by screen, while it is soon to come or once
 * it has said something of a screen; a try that is far off, or that nothing could play, is none.
 */
export async function lookOn(db: D1Database, page: string, now = Date.now()): Promise<{ fixes?: string[]; look?: Looked }> {
  const r = await db.prepare('SELECT state, next, yours, found, next_at FROM page_checks WHERE page_id = ?').bind(page).first<{ state: CheckState; next: string | null; yours: number; found: string | null; next_at: number }>();
  // One that did not pass is not what they are shown (next.ts shownOf).
  if (!r || (r.next !== null && r.state !== 'waiting' && !(r.yours === 1 && r.state === 'passed'))) return {};
  const found = r.found ? JSON.parse(r.found) as Found : null, mend = (k: DeviceKind): string[] => found?.devices?.[k].fixes.map((f) => f.code).filter((c) => !ADVICE.includes(c)) ?? [];
  const mark = (k: DeviceKind): Mark => (found?.devices?.[k].verdict !== 'fix' ? found?.devices?.[k].verdict ?? 'unchecked' : mend(k).length ? 'fix' : 'ok'), on = { phone: mark('phone'), tablet: mark('tablet'), web: mark('web') };
  const fixes = r.state === 'waiting' ? [] : [...new Set([...(found?.codes ?? []), ...mend('phone'), ...mend('tablet'), ...mend('web')])];
  const told = r.state === 'waiting' ? r.next_at - now <= HOLD_MS : Object.values(on).some((m) => m !== 'unchecked');
  return { ...(fixes.length ? { fixes } : {}), ...(told ? { look: { is: r.state, on } } : {}) };
}
/** How a page's look stands, for its maker; null where it waits for none and none was asked. */
export async function checkOf(db: D1Database, page: string): Promise<{ state: CheckState; lounge: boolean; /** The look is of a change kept apart, not of what plays. */ change: boolean; /** That change waits for its owner's word. */ yours: boolean } & Found | null> {
  const r = await db.prepare('SELECT state, next, yours, found, lounge FROM page_checks WHERE page_id = ?').bind(page).first<{ state: CheckState; next: string | null; yours: number; found: string | null; lounge: number }>();
  return r ? { state: r.state, change: r.next !== null, yours: r.yours === 1, lounge: r.lounge === 1, ...(r.found ? JSON.parse(r.found) as Found : { says: [] }) } : null;
}

/** The clock's turn: the pages due, oldest first, handed to the queue; with none, played here, as many as fit in its time. */
export async function checksDue(env: ChecksEnv, n = env.LOOKS ? SENT_PER_TICK : DUE_PER_TICK, now = Date.now()): Promise<{ looked: string[]; left: number }> {
  const out = { looked: [] as string[], left: 0 };
  if (!env.DB || !env.R2 || !env.CSIDE) return out;
  // Silent when last asked, and perhaps no page asks again: the clock asks, so the system is well again as soon as the browser is.
  if (await looksSilent(env.DB)) await lookBeat(env, await opensEmpty(env));
  const rows = (await env.DB.prepare("SELECT c.page_id AS id FROM page_checks c JOIN pages p ON p.id = c.page_id WHERE c.state = 'waiting' AND c.next_at <= ? AND p.disabled_at IS NULL AND p.deleted_at IS NULL ORDER BY c.next_at ASC LIMIT ?")
    .bind(now, n + 1).all<{ id: string }>()).results ?? [];
  out.left = Math.max(0, rows.length - n);
  if (env.LOOKS) {
    for (const r of rows.slice(0, n)) await sendLook(env, r.id, 0);
    // With room left, pages kept unplayed before there was a row to wait in are looked at too, the Lounge's first. What is found takes none of them down.
    if (rows.length < n) for (const { id } of (await env.DB.prepare(`SELECT p.id FROM page_meta m JOIN pages p ON p.id = m.page_id WHERE m.unchecked = 1 AND ${NO_DRAFT} AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM page_checks c WHERE c.page_id = p.id) ORDER BY p.lounge_at IS NULL, p.made_at DESC LIMIT ?`).bind(OLD_PER_TICK).all<{ id: string }>()).results ?? []) {
      await askCheck(env.DB, id, { free: true }, now);
      await sendLook(env, id, 0);
    }
    return out;
  }
  const until = Date.now() + DUE_TICK_MS;
  for (const [i, r] of rows.slice(0, n).entries()) {
    if (Date.now() > until) { out.left = rows.length - i; break; }
    const { state: went } = await checkPage(env, r.id, Date.now());
    if (went === 'passed' || went === 'failed') out.looked.push(r.id);
  }
  return out;
}
