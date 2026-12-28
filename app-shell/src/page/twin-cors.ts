import { siblingsOf, type GateEnv } from '../gate.js';

/*
 * One twin's app asks the other's API with the person's own session there (owner 2026-12-22): the browser is let to read
 * the answer only where the asking origin is, letter for letter, one of the twins this Worker is told of (TWIN_SIBLINGS).
 *
 * - Production is told of none and answers as before; so does a twin to anyone else.
 * - The origin is written back whole, never `*` and never `null` (a page plays with no origin, and is not the app).
 * - An answer already open to anyone (the connector, a Hermes seat) carries no cookie's and stays as it is.
 * - What a write needs stays needed: `x-tiffin`, which a browser asks for first (the preflight below), and a session.
 */
const API = /^\/api\//, OPEN = /^\/api\/channel(\/|$)/;
const LETS = { 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type, x-tiffin, x-tiffin-window', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS', 'access-control-max-age': '600' };
const path = (r: Request): string => new URL(r.url).pathname;
const siblingOf = (request: Request, env: GateEnv): string | null => { const o = request.headers.get('origin'); return o && siblingsOf(env).includes(o) ? o : null; };

/** The answer to a sibling's preflight, before anyone is asked who they are; null for anything else. */
export function preflight(request: Request, env: GateEnv): Response | null {
  if (request.method !== 'OPTIONS' || !API.test(path(request)) || OPEN.test(path(request)) || !siblingOf(request, env)) return null;
  return new Response(null, { status: 204 });
}

/** The answer as a sibling may read it. A twin's answer says it differs by who asks, so a kept copy is not given to the other. */
export function twinCors(request: Request, env: GateEnv, r: Response): Response {
  if (!siblingsOf(env).length || !API.test(path(request)) || r.headers.has('access-control-allow-origin')) return r;
  const out = new Response(r.body, r), from = siblingOf(request, env);
  out.headers.append('vary', 'Origin');
  if (from) for (const [k, v] of Object.entries({ 'access-control-allow-origin': from, ...LETS })) out.headers.set(k, v);
  return out;
}
