import { patchData, type PageEnv } from '../page/bundle.js';
import { writeRows } from '../page/datasets.js';
import { MAX_BODY, pipeInto, readSource, sourceOf, type Fetch, type Mark, type Source } from '../track/sources.js';

/*
 * Hooks (P1-2, Moonwalk adoption 2026-12-21): a public JSON API read into a page's data or a dataset's rows by plain code,
 * with no model, the keeper's pipe (src/track/sources.ts) on a person's own schedule or on a call.
 *
 * - schedule: the clock's tick (every 30 minutes) runs the hooks due, at most PER_TICK, each next due every_s later
 *   (30 minutes at the least): a tick that was missed runs once, not once for each tick missed.
 * - webhook: POST /api/hooks/{id}/run with the hook's key in x-tiffin-hook-key reads the source now. The body is not read:
 *   what is written comes from the source, never from the caller (taking the body as the data waits for P2).
 * - The source is read as the keeper reads one: public https with no key in it, no redirect followed, 400 KB at most,
 *   asked conditionally, so an answer that did not change writes nothing.
 * - Written as 'hook': page data, held to the markup check, without taking a place in the page's history (bundle.ts
 *   SCHEDULED); dataset rows, held to the dataset's limits. A failed run is retried only at its next turn; PAUSE_AFTER in a
 *   row and it waits for the person (list_hooks says so). A page in the Trash is skipped, and its hook runs again once
 *   it is back. Nothing here imports a model.
 */

/** How many hooks a person keeps in one place, how often one may run, how many a tick runs, and how many runs are kept. */
export const HOOKS_A_PERSON = 10, EVERY_FLOOR = 1800, EVERY_MOST = 7 * 86400, PER_TICK = 20, RUNS_KEPT = 50, PAUSE_AFTER = 5;
/** The most a webhook's call may carry; its body is not read. */
export const WEBHOOK_BODY = MAX_BODY;
const NAME = /^[a-z0-9][a-z0-9_-]{0,39}$/, PATH = /^[\w-]+(\.[\w-]+){0,7}$/, ROW = /^[\w-]{1,100}$/;

export interface HookEnv extends PageEnv { DB: D1Database; R2: R2Bucket; PLACE?: string; DATASET_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }
export interface Hook { id: string; person_id: string; place: string; name: string; kind: 'schedule' | 'webhook'; page_id: string | null; dataset_id: string | null; source_url: string; pick_json: string; into_json: string; every_s: number | null; mark_json: string | null; fails: number; active: number; next_at: number | null; last_at: number | null; last_status: string | null }
export type Ran = 'changed' | 'unchanged' | 'skipped' | 'failed';

const placeOf = (env: { PLACE?: string }): string => env.PLACE ?? '';
const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const shaOf = async (t: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
/** Two digests compared in the same time whatever they hold. */
const same = (a: string, b: string): boolean => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const rand = (n: number): string => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(36).padStart(2, '0')).join('');

/** A hook as agreed: its source, and where what it picks goes. */
export async function createHook(env: HookEnv, person: string, a: Record<string, unknown>, now = Date.now()): Promise<{ hook: Hook; key?: string } | { error: string }> {
  if (typeof a.name !== 'string' || !NAME.test(a.name)) return { error: 'BAD_NAME' };
  if (a.kind !== 'schedule' && a.kind !== 'webhook') return { error: 'BAD_KIND' };
  const src = sourceOf({ kind: 'api', url: a.url, gives: [a.name], pick: a.pick });
  if (!src?.pick) return { error: 'BAD_SOURCE' };
  // Exactly one target: a page of theirs that is up, or a dataset of theirs here.
  if ((a.page === undefined) === (a.dataset === undefined)) return { error: 'BAD_TARGET' };
  let page: string | null = null, dataset: string | null = null;
  if (a.page !== undefined) {
    page = (await env.DB.prepare('SELECT id FROM pages WHERE id = ? AND made_by = ? AND place = ? AND deleted_at IS NULL AND disabled_at IS NULL').bind(String(a.page), person, placeOf(env)).first<{ id: string }>())?.id ?? null;
    if (!page) return { error: 'BAD_TARGET' };
  } else {
    dataset = (await env.DB.prepare('SELECT id FROM datasets WHERE person_id = ? AND place = ? AND name = ?').bind(person, placeOf(env), String(a.dataset)).first<{ id: string }>())?.id ?? null;
    if (!dataset) return { error: 'BAD_TARGET' };
  }
  // into: where each picked path goes, a page data path or a dataset's row key.
  const into = a.into && typeof a.into === 'object' && !Array.isArray(a.into) ? Object.entries(a.into as Record<string, unknown>) : [];
  if (into.length < 1 || into.length > 10 || into.some(([k, v]) => !(page ? PATH : ROW).test(k) || typeof v !== 'string' || !src.pick!.includes(v))) return { error: 'BAD_INTO' };
  let every: number | null = null;
  if (a.kind === 'schedule') {
    every = a.every === undefined ? 86400 : typeof a.every === 'number' && Number.isFinite(a.every) ? Math.round(a.every) : NaN;
    if (!(every >= EVERY_FLOOR && every <= EVERY_MOST)) return { error: 'BAD_EVERY' };
  }
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM hooks WHERE person_id = ? AND place = ?').bind(person, placeOf(env)).first<{ n: number }>())!.n;
  if (n >= HOOKS_A_PERSON) return { error: 'HOOK_LIMIT' };
  if (await env.DB.prepare('SELECT 1 FROM hooks WHERE person_id = ? AND place = ? AND name = ?').bind(person, placeOf(env), a.name).first()) return { error: 'HOOK_EXISTS' };
  const key = a.kind === 'webhook' ? 'whk_' + rand(24) : undefined;
  const hook: Hook = { id: 'hk_' + rand(9), person_id: person, place: placeOf(env), name: a.name, kind: a.kind, page_id: page, dataset_id: dataset, source_url: src.url, pick_json: JSON.stringify(src.pick), into_json: JSON.stringify(Object.fromEntries(into)), every_s: every, mark_json: null, fails: 0, active: 1, next_at: every ? now : null, last_at: null, last_status: null };
  await env.DB.prepare('INSERT INTO hooks (id, person_id, place, name, kind, page_id, dataset_id, source_url, pick_json, into_json, every_s, secret_hash, next_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(hook.id, person, hook.place, hook.name, hook.kind, page, dataset, hook.source_url, hook.pick_json, hook.into_json, every, key ? await shaOf(key) : null, hook.next_at, now).run();
  return { hook, ...(key ? { key } : {}) };
}

/** The person's hooks here, with where each last stood. */
export async function hooksOf(db: D1Database, person: string, place: string): Promise<(Hook & { target: string })[]> {
  return (await db.prepare('SELECT h.*, COALESCE(h.page_id, d.name) AS target FROM hooks h LEFT JOIN datasets d ON d.id = h.dataset_id WHERE h.person_id = ? AND h.place = ? ORDER BY h.name').bind(person, place).all<Hook & { target: string }>()).results;
}

export const hookNamed = (db: D1Database, person: string, place: string, name: unknown): Promise<Hook | null> =>
  db.prepare('SELECT * FROM hooks WHERE person_id = ? AND place = ? AND name = ?').bind(person, place, String(name)).first<Hook>();

/**
 * Runs one hook now: reads its source against its last mark, writes what it picked where it goes, and keeps the run.
 * A manual run (run_hook, a webhook) takes a paused hook up again when it succeeds.
 */
export async function runHook(env: HookEnv, h: Hook, get: Fetch, now = Date.now()): Promise<{ status: Ran; bytes: number; error?: string; wrote?: number }> {
  const t0 = Date.now(), at = { ...env, PLACE: h.place };
  const src: Source = { kind: 'api', url: h.source_url, gives: [h.name], pick: JSON.parse(h.pick_json) as string[] };
  const into = JSON.parse(h.into_json) as Record<string, string>;
  let out: { status: Ran; bytes: number; error?: string; wrote?: number }, mark = h.mark_json ? JSON.parse(h.mark_json) as Mark : {};
  const up = h.page_id ? await env.DB.prepare('SELECT 1 FROM pages WHERE id = ? AND deleted_at IS NULL AND disabled_at IS NULL').bind(h.page_id).first() : true;
  if (!up) out = { status: 'skipped', bytes: 0, error: 'PAGE_NOT_UP' };
  else {
    const r = await readSource(src, mark, get, now).catch(() => null);
    if (!r) out = { status: 'failed', bytes: 0, error: 'READ_FAILED' };
    else {
      mark = r.mark;
      if (r.same) out = { status: 'unchanged', bytes: 0 };
      else if (!r.text) out = { status: 'failed', bytes: 0, error: 'READ_FAILED' };
      else if (h.page_id) {
        const was = JSON.parse((await (await env.R2.get(`pages/${h.page_id}/data.json`))?.text()) ?? 'null') as unknown;
        const next = pipeInto(was, r.text, into);
        if (next === null) out = { status: 'unchanged', bytes: r.text.length };
        else {
          const [w] = await patchData(at, h.person_id, h.page_id, next, 'hook');
          out = 'error' in w ? { status: 'failed', bytes: r.text.length, error: w.error } : { status: 'changed', bytes: r.text.length, wrote: Object.keys(into).length };
        }
      } else {
        const picked = JSON.parse(r.text) as Record<string, unknown>;
        const rows = Object.fromEntries(Object.entries(into).map(([k, from]) => [k, picked[from]]).filter(([, v]) => v !== null && v !== undefined));
        const name = (await env.DB.prepare('SELECT name FROM datasets WHERE id = ?').bind(h.dataset_id).first<{ name: string }>())?.name;
        const w = name && Object.keys(rows).length ? await writeRows(at, h.person_id, name, rows, 'hook', now) : { error: name ? 'NOTHING_PICKED' : 'NO_DATASET' };
        out = 'error' in w ? { status: 'failed', bytes: r.text.length, error: w.error } : { status: 'changed', bytes: r.text.length, wrote: w.put };
      }
    }
  }
  const fails = out.status === 'failed' ? h.fails + 1 : out.status === 'skipped' ? h.fails : 0;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO hook_runs (hook_id, status, bytes, ms, error, at) VALUES (?, ?, ?, ?, ?, ?)').bind(h.id, out.status, out.bytes, Date.now() - t0, out.error ?? null, now),
    env.DB.prepare('DELETE FROM hook_runs WHERE hook_id = ? AND id NOT IN (SELECT id FROM hook_runs WHERE hook_id = ? ORDER BY id DESC LIMIT ?)').bind(h.id, h.id, RUNS_KEPT),
    env.DB.prepare('UPDATE hooks SET mark_json = ?, fails = ?, active = ?, last_at = ?, last_status = ?, next_at = ? WHERE id = ?')
      .bind(JSON.stringify(mark), fails, fails >= PAUSE_AFTER ? 0 : 1, now, out.status, h.every_s ? now + h.every_s * 1000 : null, h.id),
  ]);
  console.log(JSON.stringify({ level: 'info', event: 'hook.run', hook: h.id, kind: h.kind, status: out.status, ...(out.error ? { error: out.error } : {}) }));
  return out;
}

/** The clock's turn: the schedule hooks due, in every place (Hermes has no clock of its own), oldest due first. */
export async function runDue(env: HookEnv, get: Fetch = fetch, now = Date.now()): Promise<{ id: string; status: Ran }[]> {
  const due = (await env.DB.prepare("SELECT * FROM hooks WHERE kind = 'schedule' AND active = 1 AND next_at <= ? ORDER BY next_at LIMIT ?").bind(now, PER_TICK).all<Hook>()).results;
  const ran: { id: string; status: Ran }[] = [];
  for (const h of due) ran.push({ id: h.id, status: (await runHook(env, h, get, now)).status });
  return ran;
}

/**
 * POST /api/hooks/{id}/run: a webhook, called by anyone holding its key. The same 401 for a hook that is not there and a
 * key that is wrong. Its body is never read.
 */
export async function hookRoute(request: Request, env: Partial<HookEnv>, get: Fetch = fetch): Promise<Response | null> {
  const m = new URL(request.url).pathname.match(/^\/api\/hooks\/(hk_[a-z0-9]{1,40})\/run$/);
  if (!m) return null;
  const json = (body: unknown, status: number): Response => { void request.body?.cancel().catch(() => undefined); return Response.json(body, { status, headers: { 'cache-control': 'no-store' } }); };
  if (request.method !== 'POST') return json({ error: 'METHOD' }, 405);
  if (!env.DB || !env.R2) return json({ error: 'NOT_HERE' }, 503);
  if (Number(request.headers.get('content-length') ?? 0) > WEBHOOK_BODY) return json({ error: 'TOO_BIG' }, 413);
  const key = request.headers.get('x-tiffin-hook-key') ?? '';
  const h = await env.DB.prepare("SELECT h.*, h.secret_hash FROM hooks h WHERE id = ? AND place = ? AND kind = 'webhook'").bind(m[1], placeOf(env)).first<Hook & { secret_hash: string }>();
  if (!h || !same(await shaOf(key), h.secret_hash)) return json({ error: 'UNAUTHORIZED' }, 401);
  if (env.DATASET_LIMIT && !(await env.DATASET_LIMIT.limit({ key: 'hook:' + h.id })).success) return json({ error: 'RATE_LIMIT' }, 429);
  const r = await runHook(env as HookEnv, h, get);
  return json({ status: r.status, ...(r.error ? { error: r.error } : {}) }, r.status === 'failed' ? 502 : 200);
}
