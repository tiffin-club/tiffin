/*
 * What anyone may have of a work's files is held at the edge location that gave it, so that the next person there has it
 * without the way to where the files are kept. Nothing here says who may have a file: that is decided before, at every
 * asking (bundle.ts, playing.ts), and only a file that answer lets anyone have is held.
 *
 * It is held under the page, the stamp of its files as they are (versions.ts stampOf) and its name, so another version is at
 * another address, and a day at most.
 */
export const HOLD_S = 86_400;
/** Until when, in ms: the edge hands a response back with the domain's own browser cache time over ours (live.ts). */
const UNTIL = 'x-held-until', VARY = 'x-held-vary';

const edge = (): Cache | null => (globalThis as { caches?: { default?: Cache } }).caches?.default ?? null;

/** Where a file is held. */
export const edgeAt = (origin: string, page: string, stamp: string | null, path: string): string => `${origin}/__file/${page}/${stamp ?? 'as-it-is'}/${path}`;

/** The file as it is held here, whole or in the range asked for, and for how many seconds more; null where it is not. */
export async function heldFile(at: string, request: Request, now = Date.now()): Promise<{ r: Response; left: number } | null> {
  const range = request.headers.get('range');
  // A rest asked for of bytes that may be others by now is answered where the file is kept.
  if (request.headers.has('if-range')) return null;
  const hit = await edge()?.match(range ? new Request(at, { headers: { range } }) : at).catch(() => undefined);
  if (!hit) return null;
  const r = new Response(hit.body, hit), left = Math.ceil((Number(r.headers.get(UNTIL)) - now) / 1000);
  const vary = r.headers.get(VARY);
  if (vary) r.headers.set('vary', vary);
  // Its age is counted in `left`.
  for (const k of [UNTIL, VARY, 'age']) r.headers.delete(k);
  if (left > 0 && (r.status === 200 || r.status === 206)) return { r, left };
  await r.body?.cancel();
  return null;
}

/** Holds a file whole for `seconds`, read again by itself: the one who asked may be slow, or want a part of it. */
export async function holdFile(at: string, r2: R2Bucket, file: { key: string; etag: string }, headers: Headers, seconds: number): Promise<void> {
  const cache = edge();
  if (!cache) return;
  const o = await r2.get(file.key, { onlyIf: { etagMatches: file.etag } });
  if (!o || !('body' in o)) return;
  const h = new Headers(headers), vary = h.get('vary');
  // What it differs by is in where it is held: the edge itself does not go by it.
  if (vary) { h.set(VARY, vary); h.delete('vary'); }
  h.set('content-length', String(o.size)); h.set('cache-control', `public, max-age=${seconds}`); h.set(UNTIL, String(Date.now() + seconds * 1000));
  await cache.put(at, new Response(o.body, { headers: h }));
}
