import { storedUpkeep } from '../track/upkeep.js';
import { LIVE_FLOOR, pipeInto, readSource, type Fetch, type Source } from '../track/sources.js';

export { LIVE_FLOOR };

/*
 * Live (CONTEXT.md): a pipe that keeps its page's data moving while someone watches. Owner 2026-12-21: one person makes it,
 * many watch, and an endless backend is shut out in advance ("무한 통신 … 과부하나 과비용청구 우려됨 사전 차단"). So what a
 * viewer asks costs the same whether one or a thousand watch:
 *
 * - The API is read at the edge (the Cache API, per colo) once every `every` seconds, for everyone watching there. The
 *   answer is kept under the pipe it came by (its fingerprint), so a page given another pipe never shows the last one's.
 * - An API that is down is kept as down 30 s, then twice as long each time, 5 minutes or `every` at most: a crowd never
 *   hammers it, and a page is not dark a quarter of an hour for one bad read (owner 2026-12-22). Its owner may ask again at
 *   once (`?retry=1`), at most every RETRY_S.
 * - Nobody watching, nothing read. Which pipe a page has is one D1 read, beside the one that says who may see it.
 * - Nothing is written: no R2, no D1. The keeper still stores the pipe's values on its own cadence.
 * - The answer is only the mapped fields (`set`), never the page's whole data, so no R2 read either.
 * - A caller is held to LIVE_LIMIT (wrangler.toml [[ratelimits]], per address and page), and `LIVE = "off"` in a Worker's
 *   vars stops every live page at once: the app stops asking a page that answers NOT_LIVE.
 */
export interface LiveEnv { DB: D1Database; LIVE?: string; LIVE_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } }
interface Opts { get?: Fetch; cache?: Cache | null; now?: number; /** The page's owner asks, signed in: only they may retry. */ owner?: boolean }

/** How long a page with no live pipe is told so for. */
const NOT_LIVE_S = 300;
/** A source that is down: kept as down this long at first, doubled each time in a row, to this at most. How many in a row is forgotten in an hour. */
const DOWN_S = 30, DOWN_MOST_S = 300, FAILS_S = 3600;
const RETRY_S = 5;
/** When a kept answer runs out, in ms: the edge hands it back with the domain's own browser cache time over ours (four hours). */
const UNTIL = 'x-live-until';

const hex = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
/** A pipe's fingerprint: another address, pace, pick or mapping is another pipe. */
export const pipeMark = async (s: Source): Promise<string> => (await hex([s.kind, s.url, s.every ?? 0, JSON.stringify(s.pick ?? []), JSON.stringify(s.into ?? {})].join('\n'))).slice(0, 12);

const answer = (body: unknown, status: number, seconds: number, more: Record<string, string> = {}): Response =>
  Response.json(body, { status, headers: { 'cache-control': seconds > 0 ? `public, max-age=${seconds}` : 'no-store', ...more } });
const tooMany = (after: number): Response => answer({ error: 'TOO_MANY', every: LIVE_FLOOR }, 429, 0, { 'retry-after': String(after) });

/** The live answer for a page the viewer may see (the caller checks canSee): `{set, every, at}`, or why not. */
export async function live(env: LiveEnv, request: Request, id: string, opts: Opts = {}): Promise<Response> {
  if (env.LIVE === 'off') return answer({ error: 'NOT_LIVE' }, 404, 0);
  const who = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (env.LIVE_LIMIT && !(await env.LIVE_LIMIT.limit({ key: `${who}:${id}` })).success) {
    return tooMany(LIVE_FLOOR);
  }
  const cache = opts.cache !== undefined ? opts.cache : (globalThis as { caches?: { default?: Cache } }).caches?.default ?? null;
  const row = await env.DB.prepare('SELECT t.upkeep FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ?').bind(id).first<{ upkeep: string | null }>();
  const src = storedUpkeep(row?.upkeep ?? null)?.sources.find((s) => s.page === id && s.every && s.into);
  if (!src) return answer({ error: 'NOT_LIVE' }, 404, NOT_LIVE_S);
  const now = opts.now ?? Date.now(), url = new URL(request.url), fp = await pipeMark(src), at = (what: string): string => `${url.origin}/__live${what}/${id}`;
  const key = `${at('')}?v=${fp}`, down = `${at('_fail')}?v=${fp}`;
  if (opts.owner && url.searchParams.get('retry') === '1') {
    if (await cache?.match(at('_retry'))) return tooMany(RETRY_S);
    await cache?.put(at('_retry'), answer({}, 200, RETRY_S));
    await cache?.delete(down);
  } else {
    const hit = await cache?.match(key);
    // A cached response's headers are immutable, and the worker sets its own on every answer: hand on a copy, for what is left of it.
    if (hit) {
      const r = new Response(hit.body, hit), left = String(Math.max(1, Math.ceil((Number(r.headers.get(UNTIL)) - now) / 1000)));
      r.headers.delete(UNTIL); r.headers.set('cache-control', `public, max-age=${left}`);
      if (r.headers.has('retry-after')) r.headers.set('retry-after', left);
      return r;
    }
  }
  const read = await readSource(src, {}, opts.get ?? fetch).catch(() => null), every = src.every!, host = new URL(src.url).host;
  const fails = Number(((await (await cache?.match(down))?.json().catch(() => null)) as { n?: unknown } | null | undefined)?.n ?? 0);
  // Said once as it goes down and once as it comes back, never at each read between.
  const said = (state: 'down' | 'ok', attempts: number): void => console.log(JSON.stringify({ level: 'info', event: 'live.upstream', page: id, host, state, ...(state === 'down' ? { why: read?.why ?? 'timeout' } : {}), attempts }));
  let out: Response, keep = every;
  if (read?.text) {
    out = answer({ set: pipeInto({}, read.text, src.into!) ?? {}, every, at: now, source: { host, url: src.url }, fp }, 200, every);
    if (fails) { await cache?.delete(down); said('ok', fails); }
  } else {
    const attempts = fails + 1, wait = keep = Math.min(DOWN_MOST_S, every, DOWN_S * 2 ** (attempts - 1));
    out = answer({ error: 'SOURCE_DOWN', every, retry_after_s: wait, attempts, reason: read?.why ?? 'timeout', source: { kind: src.kind, url: src.url, host } }, 503, wait, { 'retry-after': String(wait) });
    await cache?.put(down, answer({ n: attempts }, 200, FAILS_S));
    if (attempts === 1) said('down', attempts);
  }
  const copy = new Response(out.clone().body, out);
  copy.headers.set(UNTIL, String(now + keep * 1000));
  await cache?.put(key, copy);
  return out;
}
