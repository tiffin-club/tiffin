import { personOf } from '../account/auth.js';
import type { Fetch } from '../store/read.js';
import { doctor } from './doctor.js';
import { finishWith, listStamp, mcp, type McpEnv } from './mcp.js';
import { putUpload, type DropQueue } from './uploads.js';
import { authorize, connected, metadata, register, switchApp, token } from './oauth.js';

/*
 * The connector's addresses (the Campsite Studio sheet, the address and the AI apps' dial, belongs in
 * tiffin too): {origin}/mcp, its OAuth documents and endpoints, and the app's own list of connected apps.
 */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-expose-headers': 'www-authenticate' };
const withCors = (r: Response): Response => { const h = new Headers(r.headers); for (const [k, v] of Object.entries(CORS)) h.set(k, v); return new Response(r.body, { status: r.status, headers: h }); };

export async function connector(request: Request, env: McpEnv & { RUNS?: unknown }, get: Fetch = fetch): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path === '/api/connectors' && request.method === 'GET') {
    const p = env.DB ? await personOf(request, env.DB) : null;
    return Response.json({ apps: p ? await connected(env.DB!, p.id) : [] }, { headers: { 'cache-control': 'no-store' } });
  }
  // The person's own switch on an app they connected: { name, on } switches it off or on, DELETE { name } disconnects it.
  if (path === '/api/connectors' && (request.method === 'POST' || request.method === 'DELETE')) {
    if (request.headers.get('x-tiffin') !== '1') return Response.json({ error: 'FORBIDDEN' }, { status: 403 });
    const p = env.DB ? await personOf(request, env.DB) : null;
    if (!p) return Response.json({ error: 'SIGN_IN' }, { status: 401 });
    const b = (await request.json().catch(() => null)) as { name?: unknown; on?: unknown } | null;
    const name = typeof b?.name === 'string' ? b.name.slice(0, 200) : '';
    if (!name || (request.method === 'POST' && typeof b?.on !== 'boolean')) return Response.json({ error: 'BAD_REQUEST' }, { status: 400 });
    const done = await switchApp(env.DB!, p.id, name, request.method === 'DELETE' ? 'disconnect' : b!.on ? 'on' : 'off');
    if (!done) return Response.json({ error: 'NOT_FOUND' }, { status: 404 });
    return Response.json({ apps: await connected(env.DB!, p.id) }, { headers: { 'cache-control': 'no-store' } });
  }
  // An upload's put_url: a code sandbox sends a file to it whole, or the person opens it and puts the file there (src/connector/uploads.ts).
  const put = path.match(/^\/mcp\/upload\/([^/]+)$/);
  if (put) return env.R2 ? putUpload(request, env.R2, put[1]!, Date.now(), finishWith(env, get), env.RUNS as DropQueue | undefined) : new Response('Not found', { status: 404 });
  if (path === '/mcp/doctor' && env.DB) return doctor(request, { DB: env.DB, APP_ORIGIN: env.APP_ORIGIN }, await listStamp(env));
  const ours = path === '/mcp' || path.startsWith('/oauth/') || /^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/mcp)?$/.test(path);
  if (!ours) return null;
  if (!env.DB) return new Response('Not found', { status: 404 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const meta = metadata(env);
  if (path.startsWith('/.well-known/oauth-protected-resource')) return withCors(Response.json(meta.resource));
  if (path.startsWith('/.well-known/oauth-authorization-server')) return withCors(Response.json(meta.server));
  if (path === '/oauth/register' && request.method === 'POST') return withCors(await register(request, env.DB));
  if (path === '/oauth/authorize' && (request.method === 'GET' || request.method === 'POST')) return authorize(request, env);
  if (path === '/oauth/token' && request.method === 'POST') return withCors(await token(request, env.DB, Date.now(), env.APP_ORIGIN ?? null));
  if (path === '/mcp') return withCors(await mcp(request, env, get));
  return new Response('Not found', { status: 404 });
}
