import { personOf } from '../account/auth.js';
import { isDay, seoulDay } from './day.js';
import { ingestNote, ingestPhoto, ingestVoice, type Fail, type IngestEnv, type Kept } from './ingest.js';
import { compileDay, inboxOf, itemsIn, itemsOfDay, ITEMS_MAX, submitDraft } from './issues.js';
import { bearerIngest, ingestTokens } from './tokens.js';

/*
 * The squirrel's routes, before the page routes (src/worker.ts). A shortcut or a script carries an ingest token (Bearer);
 * the app carries the person's session. Every answer is no-store, and a refusal carries its code alone, never what was sent.
 */
export interface SquirrelEnv extends IngestEnv { SQUIRREL_ITEMS_MAX?: string }

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const answer = (k: Kept | Fail): Response => 'error' in k ? json({ error: k.error }, k.status)
  : json({ itemId: k.itemId, kind: k.kind, sha256: k.sha256, replay: k.replay, ...(k.kind === 'voice' ? { status: k.status } : {}) }, k.replay ? 200 : k.kind === 'voice' ? 202 : 201);
export const mostOf = (env: SquirrelEnv): number => Math.min(60, Math.max(1, Number(env.SQUIRREL_ITEMS_MAX ?? ITEMS_MAX) || ITEMS_MAX));

/** Who asks: an ingest token's person, or the person signed in to the app (who must say it is the app for a write). */
async function whoOf(request: Request, db: D1Database, write: boolean): Promise<string | Response> {
  if (request.headers.get('authorization')) return (await bearerIngest(request, db)) ?? json({ error: 'BAD_TOKEN' }, 401);
  const p = await personOf(request, db);
  if (!p) return json({ error: 'BAD_TOKEN' }, 401);
  if (write && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  return p.id;
}

/** today, a yyyy-mm-dd day, or an issue's id: the issue's day in Seoul, or null. */
async function dayOf(db: D1Database, person: string, said: string): Promise<string | null> {
  if (said === 'today') return seoulDay(Date.now());
  if (isDay(said)) return said;
  return (await db.prepare('SELECT day FROM squirrel_issues WHERE id = ? AND person_id = ?').bind(said, person).first<{ day: string }>())?.day ?? null;
}

export async function squirrel(request: Request, env: SquirrelEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const ingest = path.match(/^\/api\/ingest\/(tokens|photo|note|voice)$/);
  const issue = path.match(/^\/api\/issues\/(today|\d{4}-\d{2}-\d{2}|sqi_[a-z0-9]{16})\/(items|draft)$/);
  if (!ingest && !issue) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const db = env.DB;
  if (ingest?.[1] === 'tokens') return ingestTokens(request, db);
  if (ingest) {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    // A drop is a machine's: only an ingest token sends one.
    const person = await bearerIngest(request, db);
    if (!person) return json({ error: 'BAD_TOKEN' }, 401);
    return answer(await (ingest[1] === 'photo' ? ingestPhoto : ingest[1] === 'note' ? ingestNote : ingestVoice)(request, env, person));
  }
  const write = issue![2] === 'draft';
  if (request.method !== (write ? 'POST' : 'GET')) return new Response(null, { status: 405, headers: { allow: write ? 'POST' : 'GET' } });
  const person = await whoOf(request, db, write);
  if (typeof person !== 'string') return person;
  const day = await dayOf(db, person, issue![1]!);
  if (!day) return json({ error: 'NOT_FOUND' }, 404);
  if (!write) {
    const row = await db.prepare('SELECT id, number, state, revision FROM squirrel_issues WHERE person_id = ? AND day = ?').bind(person, day).first<{ id: string; number: number; state: string; revision: number }>();
    const items = row ? await itemsIn(db, row.id) : [];
    const waiting = (await itemsOfDay(db, person, day)).filter((r) => !r.issue_id);
    return json({ day, issue: row ? { id: row.id, number: row.number, state: row.state, rev: row.revision } : null, items: [...items, ...waiting].map(inboxOf) });
  }
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return json({ error: 'BAD_JSON' }, 400);
  if (body && typeof body === 'object' && (body as { compile?: unknown }).compile === true) {
    const c = await compileDay(db, person, day, mostOf(env));
    return json({ ok: true, issueId: c.issue.id, state: c.issue.state, numbered: c.numbered });
  }
  const d = await submitDraft(db, person, day, body, request.headers.get('authorization') ? 'agent' : 'person', mostOf(env));
  return 'error' in d ? json({ error: d.error, ...(d.faults ? { faults: d.faults } : {}), ...(d.rev !== undefined ? { rev: d.rev } : {}) }, d.status) : json(d);
}

/** What a person dropped in goes with their account (src/account/profile.ts): every file under squirrel/{person}/ and every row. */
export async function forgetSquirrel(env: { DB: D1Database; R2?: R2Bucket }, person: string): Promise<void> {
  if (env.R2) for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `squirrel/${person}/`, ...(cursor ? { cursor } : {}) });
    if (l.objects.length) await env.R2.delete(l.objects.map((o) => o.key));
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM squirrel_events WHERE person_id = ?').bind(person),
    env.DB.prepare('DELETE FROM squirrel_decisions WHERE issue_id IN (SELECT id FROM squirrel_issues WHERE person_id = ?)').bind(person),
    env.DB.prepare('DELETE FROM squirrel_issues WHERE person_id = ?').bind(person),
    env.DB.prepare('DELETE FROM squirrel_items WHERE person_id = ?').bind(person),
    env.DB.prepare('DELETE FROM ingest_tokens WHERE person_id = ?').bind(person),
  ]);
}
