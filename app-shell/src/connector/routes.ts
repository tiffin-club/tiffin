import { personOf } from '../account/auth.js';
import type { Fetch } from '../store/read.js';
import { doctor } from './doctor.js';
import { finishWith, mayStill } from './mcp/send.js';
import { listStamp } from './mcp/list.js';
import { mcp } from './mcp.js';
import type { McpEnv } from './mcp/env.js';
import { noteOf, noting } from './misses.js';
import { fileIn } from './filein.js';
import { openFrame } from './open.js';
import { loungeWork, versionPicture } from './play.js';
import { placeOf } from '../page/place.js';
import { DROP_WAIT_S, dropsOf, putUpload, type Limit } from './uploads.js';
import { SKILL_PATH } from './skill.js';
import { team } from './team.js';
import { waitFor } from './wait.js';
import { ring, type BellEnv } from './bell.js';
import { makePair, takePair, waits } from './pair.js';
import { repoOf } from '../page/repo.js';
import { door, KNOCK, knock } from './knock.js';
import { CONNECT_PATH, frontDoor } from './front.js';
import { authorize, metadata, register, switchApp, token } from './oauth.js';

/*
 * The connector's addresses (the Campsite Studio sheet, the address and the AI apps' dial, belongs in
 * tiffin too): {origin}/mcp, its OAuth documents and endpoints, and the app's own list of connected apps.
 */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-expose-headers': 'www-authenticate' };
const withCors = (r: Response): Response => { const h = new Headers(r.headers); for (const [k, v] of Object.entries(CORS)) h.set(k, v); return new Response(r.body, { status: r.status, headers: h }); };

export async function connector(request: Request, env: McpEnv & BellEnv & { RUNS?: unknown; UPLOAD_LIMIT?: Limit; REGISTER_LIMIT?: Limit }, get: Fetch = fetch): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const at = env.APP_ORIGIN ?? new URL(request.url).origin;
  const open = openFrame(request, at, env);
  if (open) return open;
  if (path === '/api/connectors' && request.method === 'GET') {
    const p = env.DB ? await personOf(request, env.DB) : null;
    return Response.json({ apps: p ? await team(env.DB!, p.id, env.PLACE ?? '') : [] }, { headers: { 'cache-control': 'no-store' } });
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
    // One that waits is let go at once.
    if (!b?.on) await ring(env, p.id);
    return Response.json({ apps: await team(env.DB!, p.id, env.PLACE ?? '') }, { headers: { 'cache-control': 'no-store' } });
  }
  // A one-time code for an agent that has no sign-in page to open (src/connector/pair.ts).
  if (path === '/api/connectors/pair' && request.method === 'GET') {
    const p = env.DB ? await personOf(request, env.DB) : null;
    return p ? waits(env.DB!, p.id) : Response.json({ error: 'SIGN_IN' }, { status: 401 });
  }
  if (path === '/api/connectors/pair' && request.method === 'POST') {
    if (request.headers.get('x-tiffin') !== '1') return Response.json({ error: 'FORBIDDEN' }, { status: 403 });
    const p = env.DB ? await personOf(request, env.DB) : null;
    const b = p && await request.json().catch(() => null) as { on?: unknown } | null;
    return p ? makePair(request, env.DB!, p.id, at, undefined, repoOf(b?.on)) : Response.json({ error: 'SIGN_IN' }, { status: 401 });
  }
  // A page's file from the person's own hand: chosen in Mine, or shared from another app (src/connector/filein.ts).
  const soon = noting(env, finishWith({ ...env, UPLOAD_WAIT_S: DROP_WAIT_S } as McpEnv, get));
  const handed = await fileIn(request, env, soon);
  if (handed) return handed;
  // An upload's put_url: a code sandbox sends a file to it whole, or the person opens it and puts the file there (src/connector/uploads.ts).
  const put = path.match(/^\/mcp\/upload\/([^/]+)$/);
  if (put) return env.R2 ? putUpload(request, env.R2, put[1]!, Date.now(), noting(env, finishWith(env, get)), dropsOf(env, soon, env.DB ? mayStill(env) : undefined, noteOf(env)), env.UPLOAD_LIMIT, env.DB ? mayStill(env) : undefined, noteOf(env)) : new Response('Not found', { status: 404 });
  // Where an app with no address of its own waits for what the person says (src/connector/wait.ts).
  const heard = await waitFor(request, env);
  if (heard) return heard;
  // A work in the Lounge, for the row of covers in an AI app's message to play where it stands (src/connector/play.ts).
  const work = path.match(/^\/mcp\/play\/(pg_[a-z0-9]{12,32})$/);
  if (work && request.method === 'GET') {
    const played = env.DB && env.R2 ? await loungeWork({ DB: env.DB, R2: env.R2, VAULT_SECRET: env.VAULT_SECRET }, work[1]!, at, placeOf(env)) : null;
    return withCors(Response.json(played ?? { error: 'NOT_FOUND' }, { status: played ? 200 : 404, headers: { 'cache-control': 'no-store' } }));
  }
  // A version's picture, for the line of a page in its maker's own chat.
  const shot = path.match(/^\/mcp\/picture\/(pg_[a-z0-9]{12,32})\/(\d{1,9})\/([A-Za-z0-9_-]{22})$/);
  if (shot && request.method === 'GET') return (env.DB && env.R2 ? await versionPicture({ DB: env.DB, R2: env.R2, VAULT_SECRET: env.VAULT_SECRET }, shot[1]!, Number(shot[2]), shot[3]!, placeOf(env)) : null) ?? new Response('Not found', { status: 404 });
  // Where an agent that came by its own browser asks to be let in (src/connector/front.ts).
  if (path === CONNECT_PATH && env.DB && (request.method === 'GET' || request.method === 'POST')) return frontDoor(request, env, at, env.REGISTER_LIMIT);
  // An agent that came first, on its person's own screen (src/connector/knock.ts).
  const asks = path.match(KNOCK);
  if (asks && env.DB && (request.method === 'GET' || request.method === 'POST')) return door(request, env, asks[1]!);
  if (path === '/mcp/doctor' && env.DB) return doctor(request, { DB: env.DB, APP_ORIGIN: env.APP_ORIGIN, BELL: env.BELL, VAULT_SECRET: env.VAULT_SECRET }, await listStamp(env));
  const ours = path === '/mcp' || path === SKILL_PATH || path.startsWith('/oauth/') || /^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/mcp)?$/.test(path);
  if (!ours) return null;
  if (!env.DB) return new Response('Not found', { status: 404 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const meta = metadata(env);
  if (path.startsWith('/.well-known/oauth-protected-resource')) return withCors(Response.json(meta.resource));
  if (path.startsWith('/.well-known/oauth-authorization-server')) return withCors(Response.json(meta.server));
  // Held by what it guesses wrong, never by how many come (src/connector/pair.ts).
  if (path === '/oauth/pair' && request.method === 'POST') return withCors(await takePair(request, env.DB, env.APP_ORIGIN ?? null, at));
  if ((path === '/oauth/register' || path === '/oauth/device') && request.method === 'POST') {
    // Open to anyone, and each one is a row kept: held by address.
    if (env.REGISTER_LIMIT && !(await env.REGISTER_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success) return withCors(Response.json({ error: 'temporarily_unavailable' }, { status: 429, headers: { 'retry-after': '60', 'cache-control': 'no-store' } }));
    return withCors(path === '/oauth/device' ? await knock(request, env.DB, at) : await register(request, env.DB));
  }
  if (path === '/oauth/authorize' && (request.method === 'GET' || request.method === 'POST')) return authorize(request, env);
  if (path === '/oauth/token' && request.method === 'POST') return withCors(await token(request, env.DB, Date.now(), env.APP_ORIGIN ?? null));
  if (path === '/mcp') return withCors(await mcp(request, env, get));
  return new Response('Not found', { status: 404 });
}
