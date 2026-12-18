import { personOf } from '../account/auth.js';
import { base, storeUrl } from './read.js';

/*
 * A checkout handoff (CONTEXT.md), kept (owner 12-18, VC Lounge D4). Buy on a store tiffin's product page goes through
 * /go/<page>?to=<the product on the store's site>: the tap is written down with who brought the person there (the store
 * tiffin, its curator, the fork it came through and whose it is), then the person is sent on to the store. Only an
 * address on that store's own site is followed, so /go is no open door to anywhere. No payment and no payout here.
 */
export interface GoEnv { DB?: D1Database }

const GO = /^\/go\/(t|f)-([a-z0-9-]{1,48})\.([1-9]\d?)$/;

/** Where Buy on a product page goes: through /go, to the product. */
export const goOf = (origin: string, page: string, to: string): string => `${origin}/go/${page}?to=${encodeURIComponent(to)}`;

/** The /go route; null for anything else. */
export async function handoff(request: Request, env: GoEnv): Promise<Response | null> {
  const url = new URL(request.url), m = url.pathname.match(GO);
  if (!m || request.method !== 'GET') return null;
  const to = storeUrl(url.searchParams.get('to'));
  if (!env.DB || !to) return new Response('Not found', { status: 404 });
  const [, kind, id] = m as unknown as [string, 't' | 'f', string];
  const fork = kind === 'f' ? await env.DB.prepare('SELECT id, person_id, tiffin_id, data FROM forks WHERE id = ?').bind(id).first<{ id: string; person_id: string; tiffin_id: string; data: string }>() : null;
  const tiffinId = kind === 't' ? id : fork?.tiffin_id;
  const t = tiffinId ? await env.DB.prepare('SELECT id, made_by, data FROM tiffins WHERE id = ?').bind(tiffinId).first<{ id: string; made_by: string | null; data: string }>() : null;
  // The store's host, from the tiffin (or the fork's own copy, which outlives it).
  const host = (JSON.parse((t ?? fork)?.data ?? '{}') as { host?: string }).host;
  if (!tiffinId || !host || base(to.hostname) !== base(host)) return new Response('Not found', { status: 404 });
  const who = await personOf(request, env.DB);
  await env.DB.prepare('INSERT INTO handoffs (page_id, tiffin_id, publisher_id, fork_id, fork_by, person_id, url, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(url.pathname.slice(4), tiffinId, t?.made_by ?? null, fork?.id ?? null, fork?.person_id ?? null, who?.id ?? null, to.toString(), Date.now()).run();
  return new Response(null, { status: 302, headers: { location: to.toString(), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
