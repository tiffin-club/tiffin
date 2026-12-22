import { personOf } from '../account/auth.js';
import { audit } from '../admin/audit.js';
import { bearer } from '../connector/oauth.js';
import type { Fetch, Source } from '../track/sources.js';
import type { PageEnv } from './bundle.js';
import { dropPipe, fillFrom, keepAsked, pipeOf, saidOf, setPipe } from './pipe.js';
import { placeOf } from './place.js';

/*
 * How a page is kept alive in place (owner 2026-12-22): the same page and link, never a new page for a new day. Its pipe
 * moves its data with no model (`keep`); an agent of its owner's changes the page itself when woken (`agent`); both; or
 * neither for now (`paused`). tiffin runs no agent here: it writes down that one is wanted (a trigger), and the owner's
 * own agent asks for the next (`/api/maintainer/next`) and changes the page with update_page as ever.
 *
 * What a wake may cost is held by code, in one statement each, so two ticks, two agents or an answer given twice cannot
 * count twice: one open wake a page, a rest after each rewrite, so many a day, 24 hours to answer, and after three with
 * no answer the page is left alone until its owner says to go on.
 */
export const MODES = ['keep', 'agent', 'both', 'paused'] as const, TRIGGERS = ['manual', 'source_changed', 'schedule'] as const;
type Mode = (typeof MODES)[number];
type Reason = (typeof TRIGGERS)[number];
export const EVERY_LEAST = 1800, REST_LEAST = 300, LONGEST = 30 * 86_400, ANSWER_MS = 24 * 3600_000, STRIKES = 3, PER_TICK = 10;
/** A wake handed out and not answered is handed out again after this, so an agent that died does not hold it; at most TRIES times. */
export const AGAIN_MS = 3600_000, TRIES = 3;
const BRIEF = 'Keep this page current in place: update_page the same id (do not publish a new page). Only change what the change needs; say what changed in change_description.';
type On = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
interface Policy { page_id: string; place: string; mode: Mode; trigger: Reason; every_s: number; cooldown_s: number; max_daily: number; rewrites_day: number; rewrites_day_key: string; fail_streak: number; state: 'active' | 'breaker'; next_at: number | null; last_checked_at: number | null; last_rewrite_at: number | null; last_rewrite_by: string | null; last_trigger_at: number | null; last_error: string | null; created_at: number; updated_at: number; updated_by: string }
const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10);
const policyOf = (db: D1Database, page: string): Promise<Policy | null> => db.prepare('SELECT * FROM page_maintainers WHERE page_id = ?').bind(page).first<Policy>();
const OPEN = "state IN ('pending', 'delivered')";

/** The statements that ask for a rewrite where the page's policy lets one be asked for now; the first returns its id, or nothing. */
function wake(db: D1Database, page: string, reason: Reason, detail: object | null, now: number): D1PreparedStatement[] {
  return [
    db.prepare(`INSERT INTO page_maintainer_triggers (page_id, place, person_id, reason, detail, created_at, expires_at)
      SELECT m.page_id, p.place, p.made_by, ?2, ?3, ?4, ?4 + ${ANSWER_MS} FROM page_maintainers m JOIN pages p ON p.id = m.page_id
      WHERE m.page_id = ?1 AND m.state = 'active' AND m.mode IN ('agent', 'both') AND (?2 = 'manual' OR m.trigger = ?2) AND p.deleted_at IS NULL AND p.disabled_at IS NULL
        AND (m.last_rewrite_at IS NULL OR m.last_rewrite_at + m.cooldown_s * 1000 <= ?4) AND NOT (m.rewrites_day_key = ?5 AND m.rewrites_day >= m.max_daily)
        AND NOT EXISTS (SELECT 1 FROM page_maintainer_triggers t WHERE t.page_id = m.page_id AND t.${OPEN}) RETURNING id`).bind(page, reason, detail ? JSON.stringify(detail).slice(0, 2000) : null, now, dayOf(now)),
    db.prepare('UPDATE page_maintainers SET last_checked_at = ?2, last_trigger_at = COALESCE((SELECT MAX(created_at) FROM page_maintainer_triggers WHERE page_id = ?1), last_trigger_at) WHERE page_id = ?1').bind(page, now),
  ];
}
const wokenBy = (r: D1Result[]): number | null => (r[0]!.results as { id: number }[])[0]?.id ?? null;

/** The keeper read a page's source and it had moved: its agent is woken, on that same read. */
export async function sourceChanged(db: D1Database, page: string, s: Source, now = Date.now()): Promise<number | null> {
  return wokenBy(await db.batch(wake(db, page, 'source_changed', { url: s.url, gives: s.gives, keys: [...new Set(Object.keys(s.into ?? {}).map((k) => k.split('.')[0]!))] }, now)));
}

/** Which of these pages' pipes stand still for now: one paused, or one an agent alone keeps. */
export async function stillOf(db: D1Database, pages: string[]): Promise<Set<string>> {
  if (!pages.length) return new Set();
  return new Set((await db.prepare(`SELECT page_id FROM page_maintainers WHERE mode IN ('paused', 'agent') AND page_id IN (${pages.map(() => '?').join(', ')})`).bind(...pages).all<{ page_id: string }>()).results.map((r) => r.page_id));
}

/** Closes open wakes, once: a rewrite is counted with the one it answers, in the same transaction, so an update and its ack are one. */
async function close(db: D1Database, by: { page: string } | { id: number }, as: 'done' | 'skipped', who: string, now: number, note: string | null = null): Promise<boolean> {
  const [col, v] = 'page' in by ? ['page_id', by.page] : ['id', by.id], open = `SELECT id FROM page_maintainer_triggers WHERE ${col} = ?1 AND ${OPEN}`;
  const out = await db.batch([
    ...(as === 'done' ? [db.prepare(`UPDATE page_maintainers SET rewrites_day = CASE rewrites_day_key WHEN ?2 THEN rewrites_day + 1 ELSE 1 END, rewrites_day_key = ?2, last_rewrite_at = ?3, last_rewrite_by = ?4, fail_streak = 0, last_error = NULL
      WHERE page_id IN (SELECT page_id FROM page_maintainer_triggers WHERE id IN (${open}))`).bind(v, dayOf(now), now, who)] : []),
    db.prepare(`UPDATE hermes_wakes SET result = ?2, change_id = (SELECT MAX(c.id) FROM page_changes c JOIN page_maintainer_triggers t ON t.page_id = c.page_id WHERE t.id = hermes_wakes.trigger_id AND c.via = 'update' AND c.at >= hermes_wakes.delivered_at)
      WHERE result IS NULL AND trigger_id IN (${open})`).bind(v, as),
    db.prepare(`UPDATE page_maintainer_triggers SET state = ?2, done_at = ?3, detail = CASE WHEN ?4 IS NULL THEN detail ELSE json_set(COALESCE(detail, '{}'), '$.note', ?4) END WHERE id IN (${open}) RETURNING id`).bind(v, as, now, note),
  ]);
  return out.at(-1)!.results.length > 0;
}
/** The page was changed: whoever did it has answered its open wake, whether they say so or not. */
export const rewritten = (db: D1Database, page: string, who: string, now = Date.now()): Promise<boolean> => close(db, { page }, 'done', who, now);

/**
 * The clock's part, on the Worker whose clock it is (staging's keeps Hermes's pages too; Hermes has none): wakes nobody
 * answered in time are closed and counted against the page, pages due by their schedule are woken, and a policy whose pipe
 * is gone says so.
 */
export async function maintainDue(env: { DB?: D1Database; PLACE?: string }, now = Date.now()): Promise<{ woken: number[]; expired: number; broken: string[] } | null> {
  if (!env.DB || placeOf(env) !== '') return null;
  const db = env.DB, late = `SELECT id FROM page_maintainer_triggers WHERE ${OPEN} AND expires_at < ?1`;
  const [, broke, gone] = await db.batch([
    db.prepare(`UPDATE hermes_wakes SET result = 'expired' WHERE result IS NULL AND trigger_id IN (${late})`).bind(now),
    db.prepare(`UPDATE page_maintainers SET fail_streak = fail_streak + 1, state = CASE WHEN fail_streak + 1 >= ${STRIKES} THEN 'breaker' ELSE state END, last_error = CASE WHEN fail_streak + 1 >= ${STRIKES} THEN 'NO_ANSWER' ELSE last_error END
      WHERE page_id IN (SELECT page_id FROM page_maintainer_triggers WHERE id IN (${late})) RETURNING page_id, state`).bind(now),
    db.prepare(`UPDATE page_maintainer_triggers SET state = 'expired', done_at = ?1 WHERE id IN (${late}) RETURNING id`).bind(now),
    db.prepare(`UPDATE page_maintainers SET last_error = 'NO_PIPE' WHERE mode IN ('keep', 'both') AND state = 'active' AND last_error IS NOT 'NO_PIPE' AND NOT EXISTS (
      SELECT 1 FROM pages p JOIN tracks t ON t.id = p.track_id, json_each(CASE WHEN json_valid(t.upkeep) THEN t.upkeep ELSE '{}' END, '$.sources') s
      WHERE p.id = page_maintainers.page_id AND json_extract(s.value, '$.page') = p.id AND json_extract(s.value, '$.into') IS NOT NULL)`),
  ]);
  const due = (await db.prepare(`SELECT page_id FROM page_maintainers WHERE state = 'active' AND mode IN ('agent', 'both') AND trigger = 'schedule' AND (next_at IS NULL OR next_at <= ?) ORDER BY next_at LIMIT ${PER_TICK}`).bind(now).all<{ page_id: string }>()).results;
  const woken: number[] = [];
  for (const { page_id: id } of due) {
    // Its next time is counted from now whether or not it could be woken: one resting waits for its next turn.
    const w = wokenBy(await db.batch([...wake(db, id, 'schedule', null, now), db.prepare('UPDATE page_maintainers SET next_at = ?2 + every_s * 1000 WHERE page_id = ?1').bind(id, now)]));
    if (w !== null) woken.push(w);
  }
  return { woken, expired: gone!.results.length, broken: (broke!.results as { page_id: string; state: string }[]).filter((r) => r.state === 'breaker').map((r) => r.page_id) };
}

/** A page's policy as its owner reads it, with its pipe and its last change; `mode` is null where none was set. */
export async function toldOf(db: D1Database, page: string, now = Date.now()): Promise<object> {
  const m = await policyOf(db, page), pipe = await pipeOf(db, page);
  const last = await db.prepare('SELECT id, at, by, via, version, line FROM page_changes WHERE page_id = ? ORDER BY id DESC LIMIT 1').bind(page).first();
  const { rewrites_day_key: day, ...rest } = m ?? { page_id: page, mode: null, rewrites_day_key: '' };
  return { ...rest, ...(m && day !== dayOf(now) ? { rewrites_day: 0 } : {}), keep: pipe ? saidOf(pipe) : null, latest_change: last ?? null };
}

const wholeIn = (v: unknown, least: number, most: number): boolean => typeof v === 'number' && Number.isInteger(v) && v >= least && v <= most;

/** Sets a page's policy. All of it is judged before any of it is written. */
async function setPolicy(env: On, person: string, row: { id: string; track_id: string; title: string }, b: Record<string, unknown>, get: Fetch, now = Date.now()): Promise<[object, number]> {
  const db = env.DB, no = (error: string, why: string, status = 400): [object, number] => [{ error, why }, status];
  const was = await policyOf(db, row.id), pipe = await pipeOf(db, row.id);
  const asked = keepAsked({ keep: b.keep }, row.id);
  if (asked && 'why' in asked) return no('BAD_KEEP', asked.why);
  const off = asked !== null && 'off' in asked, piped = asked ? !off : pipe !== null;
  if (b.state !== undefined && b.state !== 'active') return no('BAD_STATE', 'state takes only "active", which lets a page that was left alone be woken again');
  if (b.mode !== undefined && !MODES.includes(b.mode as Mode)) return no('BAD_MODE', `mode is one of ${MODES.join(', ')}`);
  if (b.trigger !== undefined && !TRIGGERS.includes(b.trigger as Reason)) return no('BAD_TRIGGER', `trigger is one of ${TRIGGERS.join(', ')}`);
  for (const [k, least, most] of [['every_s', EVERY_LEAST, LONGEST], ['cooldown_s', REST_LEAST, LONGEST], ['max_daily', 1, 48]] as const) if (b[k] !== undefined && !wholeIn(b[k], least, most)) return no('BAD_EVERY', `${k} is a whole number from ${least} to ${most}`);
  // Its pipe let go of and nothing else said: a page only its pipe kept has no policy left.
  if (off && b.mode === undefined && (!was || was.mode === 'keep')) { await dropPipe(db, person, row.id, row.track_id); return [await toldOf(db, row.id), 200]; }
  const mode = (b.mode ?? was?.mode ?? (piped ? 'keep' : undefined)) as Mode | undefined;
  if (!mode) return no('BAD_MODE', `mode is one of ${MODES.join(', ')}`);
  const wakes = mode === 'agent' || mode === 'both', woke = was?.mode === 'agent' || was?.mode === 'both';
  // Said of no trigger, a page an agent comes to is woken by its pipe's source where it has one, and by hand where it has none.
  const trigger = (b.trigger ?? (wakes && !woke ? (piped ? 'source_changed' : 'manual') : was?.trigger ?? 'manual')) as Reason;
  if ((mode === 'keep' || mode === 'both') && !piped) return no('NO_PIPE', `mode ${mode} moves the page by its pipe, and it has none: send keep with it`);
  if (trigger === 'source_changed' && !piped) return no('NO_SOURCE', 'trigger source_changed waits on the page\'s pipe, and it has none: send keep with it');
  if (asked && 'source' in asked) {
    const set = await setPipe(env, person, row.id, row.track_id, row.title, b.keep as Record<string, unknown>, get);
    if (!set.ok) return no(set.error, set.why, set.error === 'SOURCE_LIMIT' ? 409 : set.error === 'BAD_KEEP' ? 400 : 404);
  } else if (off) await dropPipe(db, person, row.id, row.track_id);
  const every = (b.every_s ?? was?.every_s ?? 86_400) as number;
  const next = !wakes || trigger !== 'schedule' ? null : was?.trigger === 'schedule' && woke && was.every_s === every && was.next_at ? was.next_at : now + every * 1000;
  await db.prepare(`INSERT INTO page_maintainers (page_id, place, mode, trigger, every_s, cooldown_s, max_daily, next_at, created_at, updated_at, updated_by)
    SELECT id, place, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 'person' FROM pages WHERE id = ?1
    ON CONFLICT (page_id) DO UPDATE SET mode = excluded.mode, trigger = excluded.trigger, every_s = excluded.every_s, cooldown_s = excluded.cooldown_s, max_daily = excluded.max_daily, next_at = excluded.next_at, updated_at = excluded.updated_at, updated_by = excluded.updated_by,
      last_error = CASE last_error WHEN 'NO_PIPE' THEN NULL ELSE last_error END`)
    .bind(row.id, mode, trigger, every, b.cooldown_s ?? was?.cooldown_s ?? 21_600, b.max_daily ?? was?.max_daily ?? 3, next, now).run();
  if (b.state === 'active') await db.prepare("UPDATE page_maintainers SET state = 'active', fail_streak = 0, last_error = NULL WHERE page_id = ?").bind(row.id).run();
  // No agent comes to it any more: a wake still waiting is let go of, and is not held against it.
  if (!wakes) await close(db, { page: row.id }, 'skipped', 'person', now);
  // Its pipe moves again: what it missed while it stood still lands now.
  if (pipe && !asked && (was?.mode === 'paused' || was?.mode === 'agent') && (mode === 'keep' || mode === 'both')) await fillFrom(env, person, row.id, pipe, get);
  const told = (p: Policy | null) => p && { mode: p.mode, trigger: p.trigger, every_s: p.every_s, cooldown_s: p.cooldown_s, max_daily: p.max_daily, state: p.state };
  await audit(db, { actor: person, action: 'maintainer.set', target: row.id, before: told(was), after: told(await policyOf(db, row.id)), place: placeOf(env) });
  return [await toldOf(db, row.id), 200];
}

/** The owner wakes the page's agent now. One already waiting is that wake. */
async function wakeNow(env: On, person: string, id: string, now = Date.now()): Promise<[object, number]> {
  const db = env.DB, m = await policyOf(db, id);
  if (!m) return [{ error: 'NOT_FOUND' }, 404];
  if (m.state === 'breaker') return [{ error: 'BREAKER', why: 'nobody answered its last wakes: set its policy again with {"state":"active"}' }, 409];
  if (m.mode !== 'agent' && m.mode !== 'both') return [{ error: 'BAD_MODE', why: `no agent comes to a page kept as ${m.mode}` }, 400];
  const got = wokenBy(await db.batch(wake(db, id, 'manual', null, now)));
  if (got !== null) { await audit(db, { actor: person, action: 'maintainer.trigger', target: id, after: { id: got }, place: placeOf(env) }); return [{ triggered: true, id: got }, 202]; }
  const open = await db.prepare(`SELECT id FROM page_maintainer_triggers WHERE page_id = ? AND ${OPEN}`).bind(id).first<{ id: number }>();
  if (open) return [{ triggered: true, id: open.id }, 202];
  const rest = (m.last_rewrite_at ?? 0) + m.cooldown_s * 1000 - now;
  if (m.rewrites_day_key === dayOf(now) && m.rewrites_day >= m.max_daily) return [{ error: 'DAILY_CAP', retry_after_s: Math.ceil((86_400_000 - (now % 86_400_000)) / 1000) }, 429];
  return [{ error: 'COOLDOWN', retry_after_s: Math.max(1, Math.ceil(rest / 1000)) }, 429];
}

/** /api/pages/:id/maintainer and its trigger, for the page's owner; bundle.ts has asked who they are. */
export async function policy(env: On, person: string, row: { id: string; track_id: string; title: string }, what: string, method: string, body: Record<string, unknown>, get: Fetch): Promise<[object, number]> {
  if (what === 'maintainer/trigger') return method === 'POST' ? wakeNow(env, person, row.id) : [{ error: 'NOT_FOUND' }, 404];
  if (method === 'GET') return [await toldOf(env.DB, row.id), 200];
  if (method === 'POST') return setPolicy(env, person, row, body, get);
  if (method !== 'DELETE') return [{ error: 'NOT_FOUND' }, 404];
  const was = await policyOf(env.DB, row.id);
  if (!was) return [{ error: 'NOT_FOUND' }, 404];
  await close(env.DB, { page: row.id }, 'skipped', 'person', Date.now());
  await env.DB.prepare('DELETE FROM page_maintainers WHERE page_id = ?').bind(row.id).run();
  await audit(env.DB, { actor: person, action: 'maintainer.set', target: row.id, before: { mode: was.mode, trigger: was.trigger }, after: null, place: placeOf(env) });
  return [{ ok: true }, 200];
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const WAIT_MOST_S = 25, STEP_MS = 2000;

/** Whose agent asks: a paired Hermes's seat, on Hermes alone, or an app allowed to change pages, by the token of this host. */
async function agentOf(request: Request, db: D1Database, env: { PLACE?: string; APP_ORIGIN?: string }): Promise<{ person: string; as: string; seat?: { hash: string; name: string } } | 'SCOPE' | null> {
  const t = (request.headers.get('authorization') ?? '').match(/^Bearer (tf_[A-Za-z0-9_-]{20,100})$/)?.[1];
  if (t) {
    if (placeOf(env) !== 'hermes') return null;
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (x) => x.toString(16).padStart(2, '0')).join('');
    const s = await db.prepare('SELECT hash, person_id, name FROM hermes_seats WHERE hash = ?').bind(hash).first<{ hash: string; person_id: string; name: string }>();
    return s && { person: s.person_id, as: s.name, seat: { hash: s.hash, name: s.name } };
  }
  const who = await bearer(request, db, env.APP_ORIGIN ?? null);
  if (!who) return null;
  if (!who.scopes.includes('pages:edit')) return 'SCOPE';
  const app = await db.prepare('SELECT name FROM apps WHERE id = ?').bind(who.app).first<{ name: string }>();
  return { person: who.person, as: 'app:' + (app?.name ?? who.app) };
}

/** The person's next wake on this place, handed to one asker alone. */
async function nextFor(db: D1Database, who: { person: string; as: string; seat?: { hash: string; name: string } }, place: string, now: number): Promise<object | null> {
  const t = await db.prepare(`UPDATE page_maintainer_triggers SET state = 'delivered', tries = tries + 1, delivered_at = ?3, delivered_to = ?4 WHERE id = (
      SELECT t.id FROM page_maintainer_triggers t JOIN pages p ON p.id = t.page_id JOIN page_maintainers m ON m.page_id = t.page_id
      WHERE t.person_id = ?1 AND p.made_by = ?1 AND p.place = ?2 AND t.expires_at >= ?3 AND m.mode IN ('agent', 'both') AND p.deleted_at IS NULL AND p.disabled_at IS NULL
        AND (t.state = 'pending' OR (t.state = 'delivered' AND t.tries < ${TRIES} AND t.delivered_at <= ?3 - ${AGAIN_MS})) ORDER BY t.id LIMIT 1)
    RETURNING id, page_id, reason, detail, created_at`).bind(who.person, place, now, who.as).first<{ id: number; page_id: string; reason: string; detail: string | null; created_at: number }>();
  if (!t) return null;
  if (who.seat) await db.prepare('INSERT INTO hermes_wakes (trigger_id, seat_hash, seat, delivered_at, at) VALUES (?, ?, ?, ?, ?)').bind(t.id, who.seat.hash, who.seat.name, now, now).run();
  const page = await db.prepare('SELECT id, title, track_id AS tr, updated_at, (SELECT MAX(version) FROM page_versions v WHERE v.page_id = pages.id) AS version, place FROM pages WHERE id = ?').bind(t.page_id).first();
  return { ...t, detail: t.detail ? JSON.parse(t.detail) as unknown : null, page, brief: BRIEF };
}

/** /api/maintainer/*: an agent asks for the next page to change, and says how it went. Null for anything else. */
export async function maintainers(request: Request, env: PageEnv, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))): Promise<Response | null> {
  const url = new URL(request.url), ack = url.pathname.match(/^\/api\/maintainer\/triggers\/(\d{1,15})\/ack$/);
  if (!url.pathname.startsWith('/api/maintainer/')) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const db = env.DB, place = placeOf(env);
  const next = url.pathname === '/api/maintainer/next' && request.method === 'GET';
  if (!next && !(ack && request.method === 'POST')) return json({ error: 'NOT_FOUND' }, 404);
  const who = await agentOf(request, db, env);
  if (!who) return json({ error: 'BAD_TOKEN' }, 401);
  if (who === 'SCOPE') return json({ error: 'FORBIDDEN' }, 403);
  if (next) {
    const until = Date.now() + Math.min(WAIT_MOST_S, Math.max(0, Number(url.searchParams.get('wait')) || 0)) * 1000;
    let got = await nextFor(db, who, place, Date.now());
    while (!got && Date.now() + STEP_MS <= until && !request.signal?.aborted) { await sleep(STEP_MS); got = await nextFor(db, who, place, Date.now()); }
    return json({ trigger: got });
  }
  const id = Number(ack![1]), b = (await request.json().catch(() => null)) as { state?: unknown; note?: unknown } | null;
  const t = await db.prepare('SELECT t.state FROM page_maintainer_triggers t JOIN pages p ON p.id = t.page_id WHERE t.id = ? AND t.person_id = ? AND p.place = ?').bind(id, who.person, place).first<{ state: string }>();
  if (!t) return json({ error: 'NOT_FOUND' }, 404);
  if (b?.state !== 'done' && b?.state !== 'skipped') return json({ error: 'BAD_STATE', why: 'state is "done" or "skipped"' }, 400);
  const note = typeof b.note === 'string' ? b.note.replace(/\s+/g, ' ').trim().slice(0, 200) || null : null;
  if (await close(db, { id }, b.state, who.as, Date.now(), note)) return json({ ok: true });
  // The page's update already closed it, or it was said twice: the same word again is no fault, and counts nothing.
  const is = await db.prepare('SELECT state FROM page_maintainer_triggers WHERE id = ?').bind(id).first<{ state: string }>();
  return is?.state === b.state ? json({ ok: true }) : json({ error: 'BAD_STATE', state: is?.state }, 409);
}
