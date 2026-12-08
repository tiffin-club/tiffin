import first from '../pages/first.html';
import { withBridge } from './play/bridge.js';
import { playHeaders } from './play/serve.js';
import { SHELL, SHELL_CSP } from './shell.js';
import { gate, type GateEnv } from './gate.js';

/*
 * tiffin-app on app.tiffin.club: the app page, and the pages it plays. Pages are bundled here until they are stored;
 * the routes and the headers are the ones a stored page will be served with.
 */
const PAGES: Readonly<Record<string, string>> = { first };

const MANIFEST = JSON.stringify({ name: 'tiffin', short_name: 'tiffin', description: 'The concierge curator', start_url: '/', display: 'standalone', background_color: '#0A0A0A', theme_color: '#0A0A0A', lang: 'en' });

/** The hardening every public tiffin worker carries (docs/SECURITY-HARDENING.md). Pages are framed by the app, so they skip the framing deny. */
const HSTS = { 'strict-transport-security': 'max-age=31536000; includeSubDomains; preload' };
const PUBLIC = { ...HSTS, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()' };

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=300', ...PUBLIC } });
  const play = url.pathname.match(/^\/play\/([a-z0-9-]{1,64})$/);
  if (play) {
    const html = PAGES[play[1]!];
    if (!html) return new Response('Not found', { status: 404 });
    // A page plays inside the app only: opened by itself, it is sent to the app.
    // The answer depends on how it was asked for, so a copy cached for the frame is never reused for a tab.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    const headers = playHeaders(url.origin);
    headers.set('vary', 'Sec-Fetch-Dest');
    headers.set('strict-transport-security', HSTS['strict-transport-security']);
    return new Response(withBridge(html), { headers });
  }
  if (url.pathname !== '/') return Response.redirect(url.origin + '/', 302);
  return new Response(SHELL, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': SHELL_CSP, 'referrer-policy': 'no-referrer', ...PUBLIC } });
}

/** What the worker is given. Production sets none of the staging names. */
export interface Env extends GateEnv { APP_ORIGIN?: string; DB?: D1Database; R2?: R2Bucket; ANTHROPIC_API_KEY?: string }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (await gate(request, env)) ?? handle(request);
  },
} satisfies ExportedHandler<Env>;
