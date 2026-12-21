import { personOf } from '../account/auth.js';
import type { Fetch } from '../store/read.js';
import { mcp, type McpEnv } from './mcp.js';
import { putUpload } from './uploads.js';
import { authorize, connected, metadata, register, token } from './oauth.js';

/*
 * The connector's addresses (the Campsite Studio sheet, the address and the AI apps' dial, belongs in
 * tiffin too): {origin}/mcp, its OAuth documents and endpoints, and the app's own list of connected apps.
 */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-expose-headers': 'www-authenticate' };
const withCors = (r: Response): Response => { const h = new Headers(r.headers); for (const [k, v] of Object.entries(CORS)) h.set(k, v); return new Response(r.body, { status: r.status, headers: h }); };

export async function connector(request: Request, env: McpEnv, get: Fetch = fetch): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path === '/api/connectors' && request.method === 'GET') {
    const p = env.DB ? await personOf(request, env.DB) : null;
    return Response.json({ apps: p ? await connected(env.DB!, p.id) : [] }, { headers: { 'cache-control': 'no-store' } });
  }
  // An upload's put_url: a code sandbox sends a file to it whole, opened by the url's own key (src/connector/uploads.ts).
  const put = path.match(/^\/mcp\/upload\/([^/]+)$/);
  if (put) return env.R2 ? putUpload(request, env.R2, put[1]!) : new Response('Not found', { status: 404 });
  const ours = path === '/mcp' || path.startsWith('/oauth/') || /^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/mcp)?$/.test(path);
  if (!ours) return null;
  if (!env.DB) return new Response('Not found', { status: 404 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const meta = metadata(env);
  if (path.startsWith('/.well-known/oauth-protected-resource')) return withCors(Response.json(meta.resource));
  if (path.startsWith('/.well-known/oauth-authorization-server')) return withCors(Response.json(meta.server));
  if (path === '/oauth/register' && request.method === 'POST') return withCors(await register(request, env.DB));
  if (path === '/oauth/authorize' && (request.method === 'GET' || request.method === 'POST')) return authorize(request, env);
  if (path === '/oauth/token' && request.method === 'POST') return withCors(await token(request, env.DB));
  if (path === '/mcp') return withCors(await mcp(request, env, get));
  return new Response('Not found', { status: 404 });
}
