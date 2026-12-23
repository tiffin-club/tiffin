import { personOf } from '../account/auth.js';
import { stripGps } from '../make/gps.js';
import { isDay, seoulDay } from './day.js';
import { ingestNote, ingestPhoto, ingestVoice, type Fail, type IngestEnv, type Kept } from './ingest.js';
import { compileDay, inboxOf, itemsIn, itemsOfDay, ITEMS_MAX, submitDraft } from './issues.js';
import { bearerIngest, ingestTokens } from './tokens.js';
import { issueAudio, itemMedia } from './audio.js';
import { command, type CommandEnv } from './commands.js';
import { eventsAfter } from './events.js';
import { issueData, issueRow } from './project.js';
import { journalPage, showNewest } from './page.js';
import { keepItem } from './ingest.js';
import { capturedOf } from './day.js';

/*
 * The squirrel's routes, before the page routes (src/worker.ts). A shortcut or a script carries an ingest token (Bearer);
 * the app carries the person's session. Every answer is no-store, and a refusal carries its code alone, never what was sent.
 */
export interface SquirrelEnv extends IngestEnv, CommandEnv {
  SQUIRREL_ITEMS_MAX?: string;
  /** Work that goes on after the answer (the Worker's ctx.waitUntil, src/worker.ts); without it, it is awaited first. */
  WAIT?: (p: Promise<unknown>) => void;
}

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
  const own = path.match(/^\/api\/issues\/(sqi_[a-z0-9]{16})(?:\/(command|audio|events))?$/);
  const paged = path.match(/^\/api\/pages\/(pg_[a-z0-9]{12,32})\/command$/);
  const journal = path === '/api/squirrel/journal';
  const media = path.match(/^\/api\/squirrel\/items\/(it_[a-z0-9]{16})\/media$/);
  if (!ingest && !issue && !own && !paged && !journal && !media) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  const db = env.DB;
  if (media) return request.method === 'GET' ? itemMedia(request, { DB: db, R2: env.R2 }, media[1]!) : new Response(null, { status: 405, headers: { allow: 'GET' } });
  if (journal) {
    // The person's journal page: where it is, or made now (from Profile, the app).
    const p = await personOf(request, db);
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    if (request.method === 'POST' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
    const j = await journalPage({ ...env, DB: db }, p.id, request.method === 'POST');
    return json(j ?? { page: null, tiffin: null });
  }
  if (own?.[2] === 'audio') return issueAudio(request, { DB: db, R2: env.R2 }, own[1]!);
  if (own?.[2] === 'events') {
    const person = await whoOf(request, db, false);
    if (typeof person !== 'string') return person;
    const q = new URL(request.url).searchParams;
    const got = await eventsAfter(db, person, own[1]!, Math.max(0, Number(q.get('after')) || 0), Math.max(0, Number(q.get('wait')) || 0));
    return got ? json(got) : json({ error: 'NOT_FOUND' }, 404);
  }
  if (own && !own[2]) {
    // The issue as its page draws it, for its owner (the app) or their script.
    const person = await whoOf(request, db, false);
    if (typeof person !== 'string') return person;
    const row = await issueRow(db, own[1]!);
    return row && row.person_id === person ? json(await issueData(db, env.R2, row)) : json({ error: 'NOT_FOUND' }, 404);
  }
  if (own || paged) {
    // A command is the person's own, from the app: their session, never a token.
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    if (request.headers.get('x-tiffin') !== '1') return json({ ok: false, error: 'FORBIDDEN' }, 403);
    const p = await personOf(request, db);
    if (!p) return json({ ok: false, error: 'NOT_OWNER' }, 403);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return json({ ok: false, error: 'BAD_JSON' }, 400);
    let issueId = own?.[1] ?? '';
    if (paged && (body.body as { op?: unknown } | undefined)?.op === 'item.add') return json(...(await addItem(env, p.id, paged[1]!, body.body as Record<string, unknown>)));
    if (paged) {
      // A page's command goes to the issue it shows: the one named, if it is that page's, or the page's newest.
      const named = typeof body.issueId === 'string' ? body.issueId : null;
      const r = await db.prepare(`SELECT s.id FROM squirrel_issues s JOIN pages p ON p.id = s.page_id WHERE s.page_id = ? AND p.made_by = ? AND p.lounge_at IS NULL ${named ? 'AND s.id = ?' : ''} ORDER BY s.day DESC LIMIT 1`).bind(...[paged[1]!, p.id, ...(named ? [named] : [])]).first<{ id: string }>();
      if (!r) return json({ ok: false, error: 'NOT_OWNER' }, 403);
      issueId = r.id;
    }
    const a = await command(env, p.id, issueId, (body.body && typeof body.body === 'object' ? body.body : body));
    if (a.later) { if (env.WAIT) env.WAIT(a.later); else await a.later; }
    return json(a.body, a.status);
  }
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
    await showNewest({ ...env, DB: db }, person);
    return json({ ok: true, issueId: c.issue.id, state: c.issue.state, numbered: c.numbered });
  }
  const d = await submitDraft(db, person, day, body, request.headers.get('authorization') ? 'agent' : 'person', mostOf(env));
  if (!('error' in d)) await showNewest({ ...env, DB: db }, person);
  return 'error' in d ? json({ error: d.error, ...(d.faults ? { faults: d.faults } : {}), ...(d.rev !== undefined ? { rev: d.rev } : {}) }, d.status) : json(d);
}

const PIC = /^[A-Za-z0-9+/]+={0,2}$/;
/**
 * The person adds to today from the journal page itself (source 'manual'): a line, or a photo the page made small with a
 * smaller copy for its card. It is numbered into today's issue at once, and the page shows today.
 */
async function addItem(env: SquirrelEnv, person: string, page: string, b: Record<string, unknown>): Promise<[unknown, number]> {
  const db = env.DB!;
  if (!(await db.prepare(`SELECT 1 FROM pages WHERE id = ? AND made_by = ? AND origin = 'journal' AND lounge_at IS NULL`).bind(page, person).first())) return [{ ok: false, error: 'NOT_OWNER' }, 403];
  const at = capturedOf(b.capturedAt ?? Date.now()) ?? Date.now(), idem = typeof b.cid === 'string' ? b.cid.slice(0, 64) : null;
  let kept;
  if (b.kind === 'note') {
    const text = typeof b.text === 'string' ? b.text.trim() : '';
    if (!text || [...text].length > 4000) return [{ ok: false, error: 'BAD_TEXT' }, 422];
    kept = await keepItem(env, person, { kind: 'note', source: 'manual', captured: at, text, idem });
  } else if (b.kind === 'photo') {
    const ph = b.photo as { base64?: unknown } | undefined, th = b.thumb as { base64?: unknown } | undefined;
    const raw = typeof ph?.base64 === 'string' && PIC.test(ph.base64) ? Uint8Array.from(atob(ph.base64), (c) => c.charCodeAt(0)) : null;
    const small = typeof th?.base64 === 'string' && PIC.test(th.base64) && th.base64.length <= 40_000 ? Uint8Array.from(atob(th.base64), (c) => c.charCodeAt(0)) : null;
    if (!raw || raw.length > 10 * 1024 * 1024 || !(raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff)) return [{ ok: false, error: 'UNSUPPORTED_MEDIA' }, 415];
    kept = await keepItem(env, person, { kind: 'photo', source: 'manual', captured: at, bytes: raw, type: 'image/jpeg', ext: 'jpg', idem });
    if (!('error' in kept) && !kept.replay && small && small[0] === 0xff && small[1] === 0xd8 && env.R2) await env.R2.put(`squirrel/${person}/items/${kept.itemId}/thumb.jpg`, (stripGps(small), small), { httpMetadata: { contentType: 'image/jpeg' } });
  } else return [{ ok: false, error: 'BAD_COMMAND' }, 400];
  if ('error' in kept) return [{ ok: false, error: kept.error }, kept.status];
  const c = await compileDay(db, person, seoulDayOf(at), mostOf(env));
  await journalPage({ ...env, DB: db }, person, false);
  const row = await issueRow(db, c.issue.id);
  return [{ ok: true, rev: row!.revision, issue: await issueData(db, env.R2, row!) }, 200];
}
const seoulDayOf = (ms: number): string => seoulDay(ms);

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
