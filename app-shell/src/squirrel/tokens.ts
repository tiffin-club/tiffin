import { personOf } from '../account/auth.js';
import { idOf, sha256 } from './day.js';

/*
 * Ingest tokens (spec §3-1-1): a person mints one for a shortcut or a script, sees it once, and can stop it. Only its
 * SHA-256 is kept. A token belongs to one person; a request never names whom it is for.
 */
export const MOST_TOKENS = 5;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

function tokenText(): string {
  const r = crypto.getRandomValues(new Uint8Array(32));
  return 'tf_ing_' + btoa(String.fromCharCode(...r)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Whose token the request carries, or null. A stopped token and an unknown one answer the same. */
export async function bearerIngest(request: Request, db: D1Database, now = Date.now()): Promise<string | null> {
  const m = (request.headers.get('authorization') ?? '').match(/^Bearer (tf_ing_[A-Za-z0-9_-]{43})$/);
  if (!m) return null;
  const hash = await sha256(m[1]!);
  const row = await db.prepare('SELECT id, person_id FROM ingest_tokens WHERE hash = ? AND revoked_at IS NULL').bind(hash).first<{ id: string; person_id: string }>();
  if (!row) return null;
  await db.prepare('UPDATE ingest_tokens SET last_seen_at = ? WHERE id = ?').bind(now, row.id).run();
  return row.person_id;
}

/** /api/ingest/tokens: mint (POST), list (GET), stop (DELETE); the person signed in, from the app. */
export async function ingestTokens(request: Request, db: D1Database): Promise<Response> {
  const p = await personOf(request, db);
  if (request.method === 'GET') {
    if (!p) return json({ error: 'SIGN_IN' }, 401);
    const rows = (await db.prepare('SELECT id, name, created_at, last_seen_at FROM ingest_tokens WHERE person_id = ? AND revoked_at IS NULL ORDER BY created_at DESC').bind(p.id).all<{ id: string; name: string; created_at: number; last_seen_at: number | null }>()).results;
    return json({ tokens: rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, lastSeenAt: r.last_seen_at })) });
  }
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const b = (await request.json().catch(() => null)) as { name?: unknown; id?: unknown } | null;
  if (request.method === 'POST') {
    const name = typeof b?.name === 'string' ? b.name.trim() : '';
    if (name.length > 40) return json({ error: 'BAD_NAME' }, 400);
    const live = (await db.prepare('SELECT COUNT(*) AS n FROM ingest_tokens WHERE person_id = ? AND revoked_at IS NULL').bind(p.id).first<{ n: number }>())?.n ?? 0;
    if (live >= MOST_TOKENS) return json({ error: 'TOKEN_LIMIT' }, 409);
    const token = tokenText(), id = idOf('ing_');
    await db.prepare('INSERT INTO ingest_tokens (id, hash, person_id, name, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, await sha256(token), p.id, name, Date.now()).run();
    return json({ id, name, token }, 201);
  }
  if (request.method === 'DELETE') {
    await db.prepare('UPDATE ingest_tokens SET revoked_at = ? WHERE id = ? AND person_id = ? AND revoked_at IS NULL').bind(Date.now(), String(b?.id ?? ''), p.id).run();
    return json({ ok: true });
  }
  return new Response(null, { status: 405, headers: { allow: 'GET, POST, DELETE' } });
}
