// COPY of the page-side pieces of next/worker/agents/siteqa.ts that server.mjs uses (STUB, withStub) and of
// next/worker/hosts.ts (allowedHost), so the container image needs nothing outside this folder.
// tests/cside.test.ts fails if this copy drifts from siteqa.ts / hosts.ts. The measuring code is not copied: it comes with each request.
export const STUB = `window.__campsiteTimeCalls=0;window.campsiteTime=function(){window.__campsiteTimeCalls++};`;
export const withStub = (html) => { const tag = '<script>' + STUB + '</script>', at = html.search(/<head[^>]*>/i); return at < 0 ? tag + html : html.slice(0, at) + html.slice(at).replace(/<head[^>]*>/i, (m) => m + tag); };
export const SCRIPT_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdn.tailwindcss.com', 'esm.sh'];
export const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
export const allowedHost = (host) => SCRIPT_HOSTS.includes(host) || FONT_HOSTS.includes(host);
