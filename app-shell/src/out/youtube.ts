/*
 * Whether a YouTube video may play inside tiffin (ported from Campsite next/worker/youtube.ts, owner 11-26: embed when
 * it can, hand off to YouTube when it can't). YouTube's oEmbed answers 200 for a video its owner lets other sites embed,
 * and 401, 403 or 404 when not. The answer is kept a week in the edge cache; anything unexpected counts as "hand off",
 * which always works. The same answer names the video and its channel.
 */
const WEEK = 7 * 86_400;

/** Whether it may play here, and, from the same answer, its title and channel as YouTube names them (the player's card shows them). */
export async function oembed(id: string, get: typeof fetch = fetch): Promise<{ embeddable: boolean; title?: string; author?: string }> {
  if (!/^[\w-]{6,20}$/.test(id)) return { embeddable: false };
  const r = await get(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&format=json`, {
    signal: AbortSignal.timeout(5000), cf: { cacheTtlByStatus: { '200': WEEK, '401': WEEK, '403': WEEK, '404': WEEK } },
  } as RequestInit).catch(() => null);
  if (!r) return { embeddable: false };
  if (r.status !== 200) { void r.body?.cancel(); return { embeddable: false }; }
  const j = (await r.json().catch(() => ({}))) as { title?: unknown; author_name?: unknown };
  const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : undefined);
  const title = text(j.title), author = text(j.author_name);
  return { embeddable: true, ...(title ? { title } : {}), ...(author ? { author } : {}) };
}

export async function embeddable(id: string, get: typeof fetch = fetch): Promise<boolean> {
  return (await oembed(id, get)).embeddable;
}

/** GET /api/youtube/{id}: { embeddable, title?, author? }. Kept a day in the person's browser. */
export async function youtube(request: Request, get: typeof fetch = fetch): Promise<Response | null> {
  const m = new URL(request.url).pathname.match(/^\/api\/youtube\/([\w-]{6,20})$/);
  if (!m || request.method !== 'GET') return null;
  return Response.json(await oembed(m[1]!, get), { headers: { 'cache-control': 'private, max-age=86400' } });
}
