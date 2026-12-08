import first from '../pages/first.html';
import { withBridge } from './play/bridge.js';
import { playHeaders } from './play/serve.js';
import { SHELL, SHELL_CSP } from './shell.js';

/*
 * tiffin-app on app.tiffin.club: the app page, and the pages it plays. Pages are bundled here until they are stored;
 * the routes and the headers are the ones a stored page will be served with.
 */
const PAGES: Readonly<Record<string, string>> = { first };

const MANIFEST = JSON.stringify({ name: 'tiffin', short_name: 'tiffin', description: 'The concierge curator', start_url: '/', display: 'standalone', background_color: '#0A0A0A', theme_color: '#0A0A0A', lang: 'en' });

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=300' } });
  const play = url.pathname.match(/^\/play\/([a-z0-9-]{1,64})$/);
  if (play) {
    const html = PAGES[play[1]!];
    if (!html) return new Response('Not found', { status: 404 });
    // A page plays inside the app only: opened by itself, it is sent to the app.
    // The answer depends on how it was asked for, so a copy cached for the frame is never reused for a tab.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    const headers = playHeaders(url.origin);
    headers.set('vary', 'Sec-Fetch-Dest');
    return new Response(withBridge(html), { headers });
  }
  if (url.pathname !== '/') return Response.redirect(url.origin + '/', 302);
  return new Response(SHELL, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': SHELL_CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
}

export default { fetch: handle } satisfies ExportedHandler;
