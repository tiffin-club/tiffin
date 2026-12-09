import { personOf } from '../account/auth.js';
import { calendar, recurring, workspaceCallback, workspaceDisconnect, workspaceLater, workspaceOn, workspaceStart, workspaceView, type WorkspaceEnv } from './workspace.js';

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const back = (env: WorkspaceEnv, query: string): Response => new Response(null, { status: 302, headers: { location: `${env.APP_ORIGIN ?? ''}/?${query}`, 'cache-control': 'no-store' } });

/** Answers the Google Workspace routes (connect, status, disconnect); null for anything else. */
export async function workspace(request: Request, env: WorkspaceEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  if (!/^\/(auth\/workspace\/(start|callback)|api\/workspace(\/keeps)?)$/.test(path)) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.method === 'POST' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);

  if (path === '/auth/workspace/start' && request.method === 'GET') {
    if (!workspaceOn(env)) return back(env, 'workspace=OFF');
    if (!p) return back(env, 'workspace=SIGN_IN');
    const to = await workspaceStart(env, p.id, p.email, url.searchParams.get('connect')).catch(() => null);
    return to ? new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store' } }) : back(env, 'workspace=NONE');
  }
  if (path === '/auth/workspace/callback' && request.method === 'GET') {
    if (!workspaceOn(env)) return json({ error: 'NOT_FOUND' }, 404);
    return back(env, 'workspace=' + await workspaceCallback(env, url, p ? { id: p.id, email: p.email } : null));
  }
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  if (path === '/api/workspace' && request.method === 'GET') return json(await workspaceView(env, p.id));
  // What comes round on their calendar, a month either side of today: the titles only, to the person who owns them.
  if (path === '/api/workspace/keeps' && request.method === 'GET') {
    const now = Date.now();
    const keeps = (await workspaceView(env, p.id)).sources.includes('calendar')
      ? recurring(await calendar(env, p.id, now - 30 * 86_400_000, 24 * 60, 100).catch(() => [])) : [];
    return json({ keeps });
  }
  if (path === '/api/workspace' && request.method === 'POST') {
    const b = await request.json().catch(() => ({})) as { off?: unknown; later?: unknown };
    if (b.off === true) await workspaceDisconnect(env, p.id);
    else if (b.later === true) await workspaceLater(env, p.id);
    return json(await workspaceView(env, p.id));
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
