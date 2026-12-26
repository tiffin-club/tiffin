import { personOf } from '../account/auth.js';
import { shownName, shownPicture } from '../account/shown.js';
import { originalOf } from '../page/copy.js';
import { playing } from '../page/line.js';
import { canSee, type LinkEnv } from '../page/link.js';
import { nextOf } from '../page/next.js';
import { openTo } from '../page/remix.js';
import { rowOf, type PageEnv, type Row } from '../page/bundle.js';
import { oneLine } from '../page/changes.js';
import { latest } from '../page/versions.js';

/*
 * An ask (CONTEXT.md): what a person says to a work while it plays, kept until an AI of theirs takes it, and what came of it.
 * tiffin makes nothing itself. The words wait here; an app the person connected takes them (src/connector/mcp.ts take_ask),
 * and the page it then sends ends the ask: the person's own page changed, or, of someone else's work, a spin-off, which is
 * made by that page and never by the asking. Every state here is something that happened: an ask is `taken` when an app
 * of theirs called for it, and `heard_at` is that app's last call.
 */
export type AskState = 'waiting' | 'taken' | 'done' | 'failed' | 'stopped';
interface AskRow { id: string; person_id: string; page_id: string; seen_id: string; version: number | null; words: string; at: number; state: AskState; app: string | null; taken_at: number | null; heard_at: number | null; made_id: string | null; made_version: number | null; said: string | null; ended_at: number | null; seen_at: number | null }
/** An ask as the person who said it reads it. */
export interface Ask { id: string; page: string; /** What they played it as: itself, or its Lounge copy. */ as: string; words: string; at: number; state: AskState; app?: string; /** When that app took it, and last called. */ taken?: number; heard?: number; made?: { page: string; version: number | null; /** The version it is seen against, where there is one. */ before?: number; /** Its maker's alone: its check has not passed yet, or did not. */ check?: 'waits' | 'no' }; said?: string; ended?: number; /** What it came to has been on the stage. */ seen?: true }
/** Someone else's, under way on the same work: who, and with which AI. Never the words. */
export interface Beside { name: string; picture: string; app: string; since: number }

export const WORDS_MAX = 500;
/** How many asks of a person's may be open at once. */
export const OPEN_MAX = 20;
/** An app that has not called for this long is not said to be at it. */
export const QUIET_MS = 10 * 60_000;
/** The asks a work shows its person: those open, and the last few that ended. */
const SHOWN = 6;

type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
const placeOf = (env: PageEnv): string => env.PLACE ?? '';
const idOf = (): string => 'ak_' + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('');
export const isAsk = (v: unknown): v is string => typeof v === 'string' && /^ak_[a-z0-9]{12}$/.test(v.trim());
const view = (r: AskRow): Ask => ({
  id: r.id, page: r.page_id, as: r.seen_id, words: r.words, at: r.at, state: r.state, ...(r.app ? { app: r.app } : {}), ...(r.taken_at ? { taken: r.taken_at } : {}), ...(r.heard_at ? { heard: r.heard_at } : {}),
  ...(r.made_id ? { made: { page: r.made_id, version: r.made_version } } : {}), ...(r.said ? { said: r.said } : {}), ...(r.ended_at ? { ended: r.ended_at } : {}), ...(r.seen_at ? { seen: true as const } : {}),
});

/** A work the person may ask something of: their own, or one whose maker lets others make spin-offs of it. Null for any other. */
async function askable(env: Env, person: string, page: string, key: string | null): Promise<Row | null> {
  const id = await originalOf(env.DB, page), own = await rowOf(env.DB, id, placeOf(env));
  if (own?.made_by === person) return own.origin === 'journal' ? null : own;
  return openTo(env, person, page, key);
}

/** Kept, for an AI of theirs to take. */
export async function askOf(env: Env, person: string, page: string, said: unknown, key: string | null, now = Date.now()): Promise<{ ask: Ask } | { error: 'NOT_FOUND' | 'BAD_WORDS' | 'ASK_LIMIT' }> {
  const words = typeof said === 'string' ? said.replace(/\s+/g, ' ').trim() : '';
  if (!words || [...words].length > WORDS_MAX) return { error: 'BAD_WORDS' };
  const row = await askable(env, person, page, key);
  if (!row) return { error: 'NOT_FOUND' };
  const of = await playing(env, page), gen = row.made_by === person || row.lounge_at !== null ? null : row.link_gen;
  const r = await env.DB.prepare(`INSERT INTO asks (id, person_id, page_id, seen_id, gen, version, words, at, state) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'waiting'
    WHERE (SELECT COUNT(*) FROM asks WHERE person_id = ?2 AND state IN ('waiting', 'taken')) < ?9 RETURNING *`).bind(idOf(), person, of.id, row.id, gen, of.version, words, now, OPEN_MAX).first<AskRow>();
  return r ? { ask: view(r) } : { error: 'ASK_LIMIT' };
}

/**
 * What came of asks, by the version it became. A change to a work in the Lounge is its maker's alone until its check passes
 * (src/page/next.ts): it has no version until then, and is said to wait, or not to have passed. `before` is the version it is seen against.
 */
async function kept(db: D1Database, page: string, rows: AskRow[]): Promise<Ask[]> {
  const mine = rows.filter((r) => r.made_id === page);
  if (!mine.length) return rows.map(view);
  const [next, all] = await Promise.all([nextOf(db, page), db.prepare('SELECT version, at FROM page_versions WHERE page_id = ? ORDER BY version').bind(page).all<{ version: number; at: number }>()]), now = all.results.at(-1)?.version ?? 0;
  return rows.map((r) => {
    const a = view(r);
    if (r.made_id !== page) return a;
    const version = r.made_version ?? all.results.find((v) => v.at >= r.ended_at!)?.version ?? null, held = version === null && next !== null, before = version === null ? held ? now : 0 : version - 1;
    return { ...a, made: { page, version, ...(before > 0 ? { before } : {}), ...(held ? { check: next.state === 'failed' ? 'no' as const : 'waits' as const } : {}) } };
  });
}

/** The asks of a work, for whoever it plays for: the person's own, said to it or that it came of, newest first; and who else is at it now. */
export async function asksOn(env: Env, page: string, asker: string | null, key: string | null = null, now = Date.now()): Promise<{ /** Something may be asked of it. */ may: boolean; mine: Ask[]; beside: Beside[] }> {
  if (!asker) return { may: Boolean(await openTo(env, '', page, key)), mine: [], beside: [] };
  const id = await originalOf(env.DB, page);
  const [may, mine, beside] = await Promise.all([
    askable(env, asker, page, key).then(Boolean),
    env.DB.prepare(`SELECT * FROM asks WHERE person_id = ?1 AND (page_id = ?2 OR made_id = ?2) ORDER BY state IN ('waiting', 'taken') DESC, at DESC, id LIMIT ?3`).bind(asker, id, SHOWN).all<AskRow>(),
    env.DB.prepare(`SELECT ${shownName('a')} AS name, ${shownPicture('a')} AS picture, k.app, k.taken_at AS since, k.person_id = (SELECT made_by FROM pages WHERE id = ?1) AS maker FROM asks k JOIN people a ON a.id = k.person_id
      WHERE k.page_id = ?1 AND k.person_id != ?2 AND k.state = 'taken' AND k.heard_at > ?3 ORDER BY k.taken_at LIMIT ?4`).bind(id, asker, now - QUIET_MS, SHOWN).all<Beside>(),
  ]);
  return { may, mine: await kept(env.DB, id, mine.results.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))), beside: beside.results };
}

/** The person lets it go. What an app is still making is not reached from here; it is told when it next comes with it. */
export async function stopAsk(db: D1Database, person: string, id: string, now = Date.now()): Promise<Ask | null> {
  const r = await db.prepare("UPDATE asks SET state = 'stopped', ended_at = ?3 WHERE id = ?1 AND person_id = ?2 AND state IN ('waiting', 'taken') RETURNING *").bind(id, person, now).first<AskRow>();
  return r && view(r);
}

/** An ask with the work it is about, for the app to say of it anywhere. */
export type Told = Ask & { title: string; color: string };
/** What the person waits for, and what came that has not been on the stage: wherever they are in the app. */
export async function toldOf(db: D1Database, person: string, place: string): Promise<Told[]> {
  const rows = (await db.prepare(`SELECT k.*, p.title, p.color FROM asks k JOIN pages p ON p.id = COALESCE(k.made_id, k.page_id) WHERE k.person_id = ? AND p.place = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL
    AND (k.state IN ('waiting', 'taken') OR (k.state IN ('done', 'failed') AND k.seen_at IS NULL)) ORDER BY k.at DESC LIMIT ?`).bind(person, place, OPEN_MAX).all<AskRow & { title: string; color: string }>()).results;
  return rows.map((r) => ({ ...view(r), title: r.title, color: r.color }));
}
/** It has been on the stage in front of them. */
export const seenAsk = async (db: D1Database, person: string, id: string, now = Date.now()): Promise<Ask | null> => {
  const r = await db.prepare("UPDATE asks SET seen_at = COALESCE(seen_at, ?3) WHERE id = ?1 AND person_id = ?2 AND state IN ('done', 'failed') RETURNING *").bind(id, person, now).first<AskRow>();
  return r && view(r);
};

export interface Waiting { id: string; /** What an AI of theirs reads it as. */ page: string; title: string; words: string; at: number }
/** What the person said that no AI has taken yet, the first said first. */
export async function waitingOf(db: D1Database, person: string, place: string): Promise<Waiting[]> {
  return (await db.prepare("SELECT k.id, k.seen_id AS page, p.title, k.words, k.at FROM asks k JOIN pages p ON p.id = k.page_id WHERE k.person_id = ? AND k.state = 'waiting' AND p.place = ? AND p.deleted_at IS NULL AND p.disabled_at IS NULL ORDER BY k.at LIMIT ?")
    .bind(person, place, OPEN_MAX).all<Waiting>()).results;
}

export interface Taken { ask: Ask; /** The page to read, and to say it was made from. */ page: string; title: string; own: boolean }
/** An app of the person's takes it: from here on it is that app's, and what it is about is the work as it plays now, which the app reads next. */
export async function takeAsk(env: Env, person: string, app: string, id: string, now = Date.now()): Promise<Taken | { error: 'NOT_FOUND' | 'STOPPED' | 'ENDED' | 'SHUT' }> {
  const r = await env.DB.prepare('SELECT * FROM asks WHERE id = ? AND person_id = ?').bind(id, person).first<AskRow>();
  if (!r) return { error: 'NOT_FOUND' };
  if (r.state !== 'waiting' && r.state !== 'taken') return { error: r.state === 'stopped' ? 'STOPPED' : 'ENDED' };
  const row = await askable(env, person, r.seen_id, null);
  if (!row) { await failAsk(env.DB, person, app, id, 'Its maker no longer lets others make spin-offs of it', now); return { error: 'SHUT' }; }
  const of = await playing(env, r.page_id);
  const t = await env.DB.prepare("UPDATE asks SET state = 'taken', app = ?2, taken_at = CASE WHEN app = ?2 THEN taken_at ELSE ?3 END, heard_at = ?3, version = ?4 WHERE id = ?1 AND state IN ('waiting', 'taken') RETURNING *").bind(id, app, now, of.version).first<AskRow>();
  return t ? { ask: view(t), page: row.id, title: row.title, own: row.made_by === person } : { error: 'STOPPED' };
}

/** The app says it cannot be done, and why. */
export async function failAsk(db: D1Database, person: string, app: string, id: string, why: string, now = Date.now()): Promise<boolean> {
  return ((await db.prepare("UPDATE asks SET state = 'failed', app = ?3, heard_at = ?5, ended_at = ?5, said = ?4 WHERE id = ?1 AND person_id = ?2 AND state IN ('waiting', 'taken')").bind(id, person, app, oneLine(why), now).run()).meta.changes ?? 0) > 0;
}

/** Any call of an app's is word from it, for what it has taken. */
export const heardFrom = async (db: D1Database, person: string, app: string, now = Date.now()): Promise<void> => { await db.prepare("UPDATE asks SET heard_at = ?3 WHERE person_id = ?1 AND app = ?2 AND state = 'taken'").bind(person, app, now).run(); };

/** What a page an app is about to send answers: the ask it names; or, from an app whose list of tools has no `ask`, the one it took of that page, or the only one open there. */
export interface Answers { id: string; page: string; /** What the app read it as. */ seen: string; version: number | null }
export async function answersOf(env: Env, person: string, app: string, page: string | null, named: unknown): Promise<Answers | null | { error: 'BAD_ASK' | 'STOPPED' }> {
  const of = (r: AskRow): Answers => ({ id: r.id, page: r.page_id, seen: r.seen_id, version: r.version });
  if (named !== undefined && named !== null && named !== '') {
    const r = isAsk(named) ? await env.DB.prepare('SELECT * FROM asks WHERE id = ? AND person_id = ?').bind(named.trim(), person).first<AskRow>() : null;
    if (!r || (page !== null && r.page_id !== page)) return { error: 'BAD_ASK' };
    return r.state === 'stopped' ? { error: 'STOPPED' } : r.state === 'done' || r.state === 'failed' ? null : of(r);
  }
  if (!page) return null;
  const open = (await env.DB.prepare("SELECT * FROM asks WHERE person_id = ? AND page_id = ? AND state IN ('waiting', 'taken') ORDER BY taken_at IS NULL, taken_at, at").bind(person, page).all<AskRow>()).results;
  const r = open.find((k) => k.app === app) ?? (open.length === 1 && open[0]!.state === 'waiting' ? open[0] : undefined);
  return r ? of(r) : null;
}

/**
 * Whether the page moved on since the app took the ask: another ask, or a change of the person's own, came first. The app is told
 * once, so it reads the page again and sends its change upon that one; what came first is never written over unseen.
 */
export async function movedOn(env: Env, a: Answers): Promise<string | null> {
  const now = await latest(env.DB, a.page);
  if (!now || a.version === null || now.version <= a.version) return null;
  await env.DB.prepare('UPDATE asks SET version = ? WHERE id = ?').bind(now.version, a.id).run();
  return now.message ?? '';
}

/** The page is up: the ask came to this. Nothing where the person stopped it meanwhile. */
export async function arrived(db: D1Database, app: string, a: Answers, made: { page: string; version: number | null; said: string | null }, now = Date.now()): Promise<void> {
  await db.prepare("UPDATE asks SET state = 'done', app = ?2, taken_at = COALESCE(taken_at, ?6), heard_at = ?6, ended_at = ?6, made_id = ?3, made_version = ?4, said = ?5 WHERE id = ?1 AND state IN ('waiting', 'taken')")
    .bind(a.id, app, made.page, made.version, made.said ? oneLine(made.said) : null, now).run();
}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const REFUSED = { NOT_FOUND: 404, BAD_WORDS: 400, ASK_LIMIT: 429 } as const;
/** The asks of the page on stage: read and said at /api/pages/{id}/asks, let go or seen at /api/asks/{id}/stop|seen; all that is open, and what came unseen, at /api/asks. */
export async function asks(request: Request, env: PageEnv): Promise<Response | null> {
  const url = new URL(request.url), k = url.searchParams.get('k');
  const page = /^\/api\/pages\/(pg_[a-z0-9]+)\/asks$/.exec(url.pathname)?.[1], one = /^\/api\/asks\/(ak_[a-z0-9]{12})\/(stop|seen)$/.exec(url.pathname), all = url.pathname === '/api/asks';
  if ((!page && !one && !all) || !env.DB || !env.R2) return null;
  const at = { ...env, DB: env.DB, R2: env.R2 }, write = request.method === 'POST';
  if (all ? request.method !== 'GET' : !write && (one || request.method !== 'GET')) return json({ error: 'NOT_FOUND' }, 404);
  if (write && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (all) return json({ asks: p ? await toldOf(env.DB, p.id, placeOf(env)) : [] });
  if (one) { const a = p && await (one[2] === 'stop' ? stopAsk : seenAsk)(env.DB, p.id, one[1]!); return a ? json({ ask: a }) : json({ error: p ? 'NOT_FOUND' : 'SIGN_IN' }, p ? 404 : 401); }
  if (write) {
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const out = await askOf(at, p.id, page!, (await request.json().catch(() => null) as { words?: unknown } | null)?.words, k);
    return 'error' in out ? json(out, REFUSED[out.error]) : json(out, 201);
  }
  const row = await rowOf(env.DB, page!, placeOf(env));
  return row && await canSee(env as LinkEnv, row, p?.id ?? null, k) ? json(await asksOn(at, page!, p?.id ?? null, k)) : json({ error: 'NOT_FOUND' }, 404);
}
