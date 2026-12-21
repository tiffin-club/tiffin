import { personOf } from '../account/auth.js';

/*
 * GET /api/issues/{id}/audio?v={sha16} (spec §3-5-4): the spoken essay, for its owner alone, never by a link or a token.
 * The address names the recording, so it is kept as long as it lives; Safari plays audio only from a server that answers
 * ranges, so a range gets 206. Anyone else, an issue not ready, or an old v: 404 alike.
 */
const nothing = (): Response => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });

export async function issueAudio(request: Request, env: { DB: D1Database; R2?: R2Bucket }, issueId: string): Promise<Response> {
  const p = await personOf(request, env.DB);
  const row = p ? await env.DB.prepare(`SELECT person_id, state, audio_sha, audio_key FROM squirrel_issues WHERE id = ?`).bind(issueId).first<{ person_id: string; state: string; audio_sha: string | null; audio_key: string | null }>() : null;
  const v = new URL(request.url).searchParams.get('v');
  if (!p || !row || row.person_id !== p.id || row.state !== 'ready' || !row.audio_sha || !row.audio_key || v !== row.audio_sha.slice(0, 16) || !env.R2) return nothing();
  return ranged(request, env.R2, row.audio_key, 'audio/mpeg', 'private, max-age=31536000, immutable');
}

/*
 * GET /api/squirrel/items/{id}/media (spec M0): the file a person dropped in, as it was kept, for its owner's session alone.
 * A token is a machine's way in, not a way out: it reads nothing back. An item's file is gone with the item, so nothing
 * keeps it. Anyone else, a token, or an item with no file: 404 alike.
 */
export async function itemMedia(request: Request, env: { DB: D1Database; R2?: R2Bucket }, itemId: string): Promise<Response> {
  if (request.headers.get('authorization')) return nothing();
  const p = await personOf(request, env.DB);
  const row = p ? await env.DB.prepare(`SELECT media_key, media_type FROM squirrel_items WHERE id = ? AND person_id = ?`).bind(itemId, p.id).first<{ media_key: string | null; media_type: string | null }>() : null;
  if (!row?.media_key || !row.media_type || !env.R2) return nothing();
  return ranged(request, env.R2, row.media_key, row.media_type, 'private, no-store');
}

/** A kept file whole, or the range asked for (206), or 416 for a range past its end. */
async function ranged(request: Request, r2: R2Bucket, key: string, type: string, cache: string): Promise<Response> {
  const head = await r2.head(key);
  if (!head) return nothing();
  const size = head.size, headers = new Headers({
    'content-type': type, 'accept-ranges': 'bytes', 'cache-control': cache,
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'",
  });
  const m = (request.headers.get('range') ?? '').match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    const o = await r2.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!o) return nothing();
    headers.set('content-range', `bytes ${start}-${end}/${size}`); headers.set('content-length', String(end - start + 1));
    return new Response(o.body, { status: 206, headers });
  }
  const o = await r2.get(key);
  if (!o) return nothing();
  headers.set('content-length', String(size));
  return new Response(o.body, { status: 200, headers });
}
