import { storedUpkeep } from '../track/upkeep.js';
import { LIVE_FLOOR, pipeInto, readSource, type Fetch } from '../track/sources.js';

export { LIVE_FLOOR };

/*
 * Live (CONTEXT.md): a pipe that keeps its page's data moving while someone watches. Owner 2026-12-21: one person makes it,
 * many watch, and an endless backend is shut out in advance ("무한 통신 … 과부하나 과비용청구 우려됨 사전 차단"). So what a
 * viewer asks costs the same whether one or a thousand watch:
 *
 * - The API is read at the edge (the Cache API, per colo) once every `every` seconds, for everyone watching there; an API
 *   that is down is kept as down for as long, so a crowd never hammers it. Nobody watching, nothing read.
 * - Nothing is written: no R2, no D1. The keeper still stores the pipe's values on its own cadence.
 * - The answer is only the mapped fields (`set`), never the page's whole data, so no R2 read either.
 * - A caller is held to LIVE_LIMIT (wrangler.toml [[ratelimits]], per address and page), and `LIVE = "off"` in a Worker's
 *   vars stops every live page at once: the app stops asking a page that answers NOT_LIVE.
 */
export interface LiveEnv { DB: D1Database; LIVE?: string; LIVE_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }
interface Opts { get?: Fetch; cache?: Cache | null; now?: number }

/** How long a page with no live pipe is kept as such at the edge: a page that asks anyway costs no D1 read. */
const NOT_LIVE_S = 300;

const answer = (body: unknown, status: number, seconds: number): Response =>
  Response.json(body, { status, headers: { 'cache-control': seconds > 0 ? `public, max-age=${seconds}` : 'no-store' } });

/** The live answer for a page the viewer may see (the caller checks canSee): `{set, every, at}`, or why not. */
export async function live(env: LiveEnv, request: Request, id: string, opts: Opts = {}): Promise<Response> {
  if (env.LIVE === 'off') return answer({ error: 'NOT_LIVE' }, 404, 0);
  const who = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (env.LIVE_LIMIT && !(await env.LIVE_LIMIT.limit({ key: `${who}:${id}` })).success) {
    return Response.json({ error: 'TOO_MANY', every: LIVE_FLOOR }, { status: 429, headers: { 'retry-after': String(LIVE_FLOOR), 'cache-control': 'no-store' } });
  }
  const cache = opts.cache !== undefined ? opts.cache : (globalThis as { caches?: { default?: Cache } }).caches?.default ?? null;
  const key = `${new URL(request.url).origin}/__live/${id}`;
  const hit = await cache?.match(key);
  // A cached response's headers are immutable, and the worker sets its own on every answer: hand on a copy.
  if (hit) return new Response(hit.body, hit);
  const row = await env.DB.prepare('SELECT t.upkeep FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ?').bind(id).first<{ upkeep: string | null }>();
  const src = storedUpkeep(row?.upkeep ?? null)?.sources.find((s) => s.page === id && s.every && s.into);
  let out: Response;
  if (!src) out = answer({ error: 'NOT_LIVE' }, 404, NOT_LIVE_S);
  else {
    const read = await readSource(src, {}, opts.get ?? fetch).catch(() => null);
    out = read?.text
      ? answer({ set: pipeInto({}, read.text, src.into!) ?? {}, every: src.every, at: opts.now ?? Date.now() }, 200, src.every!)
      : answer({ error: 'SOURCE_DOWN', every: src.every }, 503, src.every!);
  }
  await cache?.put(key, out.clone());
  return out;
}
