// COPY of the page-side pieces of next/worker/agents/siteqa.ts that server.mjs uses (STUB, withStub) and of
// next/worker/hosts.ts (allowedHost), so the container image needs nothing outside this folder.
// tests/cside.test.ts fails if this copy drifts from siteqa.ts / hosts.ts. The measuring code is not copied: it comes with each request.
export const STUB = `window.__campsiteTimeCalls=0;window.campsiteTime=function(){window.__campsiteTimeCalls++};`;
export const withStub = (html) => { const tag = '<script>' + STUB + '</script>', at = html.search(/<head[^>]*>/i); return at < 0 ? tag + html : html.slice(0, at) + html.slice(at).replace(/<head[^>]*>/i, (m) => m + tag); };
export const SCRIPT_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdn.tailwindcss.com', 'esm.sh'];
export const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
export const allowedHost = (host) => SCRIPT_HOSTS.includes(host) || FONT_HOSTS.includes(host);

/*
 * A look's page finds its own files where it plays (app-shell src/page/bundle.ts: /play/<id>/<path>, under
 * <base href="/play/<id>/">): the app puts <base href="OWN"> in the page it sends, with its files beside it, and the box
 * answers every request under OWN from those files, whatever asked (an attribute, a script's fetch or import, a worker,
 * a style's url()). The host never resolves: nothing under it leaves the box. As served: assets/<path> is the same file,
 * a miss is a 404, and the page, which has no origin of its own, may read them (CORS).
 */
export const OWN = 'https://look.tiffin.invalid/play/look/';
const OWN_HOST = new URL(OWN).origin + '/';

/** The answer for an address under OWN's host, from the files sent (a Map of path to { type, body }); null for any other address. */
export const ownFile = (url, files) => {
  if (typeof url !== 'string' || !url.startsWith(OWN_HOST)) return null;
  const path = url.split(/[?#]/)[0];
  let name = path.startsWith(OWN) ? path.slice(OWN.length) : null;
  if (name?.startsWith('assets/')) name = name.slice('assets/'.length);
  const f = name ? files.get(name) : undefined;
  const headers = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
  return f ? { status: 200, contentType: f.type, headers, body: f.body } : { status: 404, contentType: 'text/plain', headers, body: 'Not found' };
};

/** The files a look sends ({ name, type, base64 }), as ownFile reads them. */
export const filesOf = (sent) => new Map((Array.isArray(sent) ? sent : [])
  .filter((f) => f && typeof f.name === 'string' && typeof f.base64 === 'string')
  .map((f) => [f.name, { type: typeof f.type === 'string' && f.type ? f.type : 'application/octet-stream', body: Buffer.from(f.base64, 'base64') }]));
