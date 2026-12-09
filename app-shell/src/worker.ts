import { tracks } from './track/track.js';
import { pages } from './page/bundle.js';
import { tiffins } from './track/align.js';
import { keepDue } from './keep/keeper.js';
import first from '../pages/first.html';
import pour from '../pages/pour.html';
import ridge from '../pages/ridge.html';
import { withBridge } from './play/bridge.js';
import { playHeaders } from './play/serve.js';
import { SHELL_CSP, SHELL_PERMISSIONS } from './shell.js';
import { twin, type GateEnv } from './gate.js';
import { account, type AccountEnv } from './account/auth.js';
import { rails, type TalkEnv } from './model/talk.js';
import { stores } from './store/routes.js';
import { connector } from './connector/routes.js';
import { youtube } from './out/youtube.js';

/*
 * tiffin-app on app.tiffin.club: the app page (built from web/ into dist/, served as static files), the pages it
 * plays, and what the app asks for. Pages are bundled here until they are stored; the routes and the headers are the
 * ones a stored page will be served with.
 */
const PAGES: Readonly<Record<string, { html: string; title: string; color: string }>> = {
  first: { html: first, title: 'Low tide, first light', color: '#36414F' },
  ridge: { html: ridge, title: 'Ridge line, last light', color: '#1E2430' },
  pour: { html: pour, title: 'The pour-over, slowly', color: '#EFE6D8' },
};
/** The house tiffin a person sees before they have one of their own. */
const HOUSE = { title: 'From tiffin', pages: ['first', 'ridge', 'pour'] };

const MANIFEST = JSON.stringify({ name: 'tiffin', short_name: 'tiffin', description: 'The concierge curator', start_url: '/', display: 'standalone', background_color: '#0f0f10', theme_color: '#0f0f10', lang: 'en' });

/** The hardening every public tiffin worker carries (docs/SECURITY-HARDENING.md). Pages are framed by the app, so they skip the framing deny. */
const HSTS = { 'strict-transport-security': 'max-age=31536000; includeSubDomains; preload' };
const PUBLIC = { ...HSTS, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()' };

/** What the worker is given. Production sets none of the staging names. */
export interface Env extends GateEnv, AccountEnv, TalkEnv { APP_ORIGIN?: string; DB?: D1Database; R2?: R2Bucket; ASSETS: Fetcher; /** The commit deployed, set by the release (.github/workflows/release.yml). */ RELEASE?: string }

/** A static file of the app with the public hardening; the hashed build files are kept for a year. */
async function asset(request: Request, env: Env, path: string, extra: Record<string, string> = {}): Promise<Response> {
  const r = await env.ASSETS.fetch(new Request(new URL(path, request.url), { method: 'GET' }));
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries({ ...PUBLIC, ...extra })) h.set(k, v);
  if (path.startsWith('/assets/') && r.ok) h.set('cache-control', 'public, max-age=31536000, immutable');
  return new Response(r.body, { status: r.status, headers: h });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/api/health') return Response.json({ ok: true, release: env.RELEASE ?? null }, { headers: { 'cache-control': 'no-store', ...PUBLIC } });
  if (url.pathname === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=300', ...PUBLIC } });
  const answered = (await account(request, env)) ?? (await rails(request, env)) ?? (await connector(request, env)) ?? (await tracks(request, env)) ?? (await tiffins(request, env)) ?? (await youtube(request));
  if (answered) {
    for (const [k, v] of Object.entries(PUBLIC)) answered.headers.set(k, v);
    return answered;
  }
  const house = HOUSE.pages.map((id) => ({ id, title: PAGES[id]!.title, color: PAGES[id]!.color, tiffin: HOUSE.title, likes: 0 }));
  const made = (await pages(request, env)) ?? (await stores(request, env, house));
  if (made) {
    for (const [k, v] of Object.entries(url.pathname.startsWith('/play/') ? HSTS : PUBLIC)) made.headers.set(k, v);
    return made;
  }
  const play = url.pathname.match(/^\/play\/([a-z0-9-]{1,64})$/);
  if (play) {
    const page = PAGES[play[1]!];
    if (!page) return new Response('Not found', { status: 404 });
    // A page plays inside the app only: opened by itself, it is sent to the app.
    // The answer depends on how it was asked for, so a copy cached for the frame is never reused for a tab.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    const headers = playHeaders(url.origin);
    headers.set('vary', 'Sec-Fetch-Dest');
    headers.set('strict-transport-security', HSTS['strict-transport-security']);
    return new Response(withBridge(page.html), { headers });
  }
  if (url.pathname.startsWith('/assets/') || url.pathname === '/wordmark.png') return asset(request, env, url.pathname);
  if (url.pathname !== '/') return Response.redirect(url.origin + '/', 302);
  return asset(request, env, '/', { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': SHELL_CSP, 'referrer-policy': 'no-referrer', 'permissions-policy': SHELL_PERMISSIONS });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return twin(await handle(request, env), env);
  },
  /** The keeper's tick (wrangler.toml triggers): tiffin's own agent keeps the tiffins due (src/keep/keeper.ts). */
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(keepDue(env).then((kept) => { if (kept.length) console.log(JSON.stringify({ event: 'kept', kept })); }));
  },
} satisfies ExportedHandler<Env>;
