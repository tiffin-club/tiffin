/*
 * Whether a YouTube video may play inside tiffin (ported from Campsite next/worker/youtube.ts, owner 11-26: embed when
 * it can, hand off to YouTube when it can't). YouTube's oEmbed answers 200 for a video its owner lets other sites embed,
 * and 401, 403 or 404 when not. The answer is kept a week in the edge cache; anything unexpected counts as "hand off",
 * which always works.
 */
const WEEK = 7 * 86_400;

export async function embeddable(id: string, get: typeof fetch = fetch): Promise<boolean> {
  if (!/^[\w-]{6,20}$/.test(id)) return false;
  const r = await get(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&format=json`, {
    signal: AbortSignal.timeout(5000), cf: { cacheTtlByStatus: { '200': WEEK, '401': WEEK, '403': WEEK, '404': WEEK } },
  } as RequestInit).catch(() => null);
  if (!r) return false;
  void r.body?.cancel();
  return r.status === 200;
}

/** GET /api/youtube/{id}: { embeddable }. Kept a day in the person's browser. */
export async function youtube(request: Request, get: typeof fetch = fetch): Promise<Response | null> {
  const m = new URL(request.url).pathname.match(/^\/api\/youtube\/([\w-]{6,20})$/);
  if (!m || request.method !== 'GET') return null;
  return Response.json({ embeddable: await embeddable(m[1]!, get) }, { headers: { 'cache-control': 'private, max-age=86400' } });
}
