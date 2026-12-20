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
  const head = await env.R2.head(row.audio_key);
  if (!head) return nothing();
  const size = head.size, headers = new Headers({
    'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'",
  });
  const m = (request.headers.get('range') ?? '').match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    const o = await env.R2.get(row.audio_key, { range: { offset: start, length: end - start + 1 } });
    if (!o) return nothing();
    headers.set('content-range', `bytes ${start}-${end}/${size}`); headers.set('content-length', String(end - start + 1));
    return new Response(o.body, { status: 206, headers });
  }
  const o = await env.R2.get(row.audio_key);
  if (!o) return nothing();
  headers.set('content-length', String(size));
  return new Response(o.body, { status: 200, headers });
}
