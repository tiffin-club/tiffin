import { MARKS } from './marks.js';

/*
 * The one screen a person sees when an AI app asks to connect: which app, where the answer goes, what it may do. Signed
 * out, the same place offers a way in that comes back here. Plain pages from the worker; no script runs on them.
 */
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The asking app's own mark in one ink, when it is one we know; its initial otherwise. */
function appMark(app: string): string {
  const d = /claude/i.test(app) ? MARKS.claude : /chatgpt|openai/i.test(app) ? MARKS.openai : /gemini|google/i.test(app) ? MARKS.gemini : /grok|xai/i.test(app) ? MARKS.grok : '';
  return d ? `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${d}"/></svg>` : `<b>${esc(app.slice(0, 1))}</b>`;
}

const CSS = `*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f0f10;color:#ededed;font:15px/22px -apple-system,system-ui,sans-serif;padding:24px}
main{width:100%;max-width:360px;display:flex;flex-direction:column;gap:16px}
.pair{display:flex;align-items:center;gap:12px;margin-bottom:8px}.disc{width:56px;height:56px;border-radius:28px;display:grid;place-items:center;background:#19191b;box-shadow:inset 0 0 0 1px rgba(237,237,237,.08);color:#ededed}
.disc img{width:32px;height:auto}.wire{width:40px;height:2px;border-radius:1px;background:rgba(237,237,237,.16)}
h1{margin:0;font-size:24px;line-height:32px;font-weight:500;letter-spacing:-.01em}p{margin:0;color:#a1a1a6}
ul{margin:0;padding:16px 16px 16px 36px;border-radius:16px;background:#19191b;color:#ededed}li+li{margin-top:8px}
.who{font-size:13px;line-height:20px;color:#85858b}form{display:flex;flex-direction:column;gap:8px;margin-top:8px}
button,a.go{height:48px;border-radius:24px;border:0;font:500 16px system-ui;width:100%;display:grid;place-items:center;text-decoration:none;cursor:pointer;transition:transform 140ms cubic-bezier(.22,1,.36,1)}
button:active,a.go:active{transform:scale(.98)}.allow,a.go{background:#ededed;color:#0f0f10}.cancel{background:transparent;color:#a1a1a6}
button:focus-visible,a:focus-visible{outline:2px solid #ededed;outline-offset:2px}`;

const page = (title: string, body: string, set: string[] = []): Response => {
  const h = new Headers({
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self' https: http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'",
  });
  for (const c of set) h.append('set-cookie', c);
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex">
<title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`, { headers: h });
};

const TIFFIN = '<span class="disc"><img src="/wordmark.png" alt=""></span>';

export function consentPage(p: { app: string; host: string; who: string; csrf: string }): Response {
  return page('Connect to tiffin', `<div class="pair" aria-hidden="true"><span class="disc">${appMark(p.app)}</span><span class="wire"></span>${TIFFIN}</div>
<h1>${esc(p.app)} wants to upload to your tiffin</h1>
<p>Answers go back to <b>${esc(p.host)}</b>.</p>
<ul><li>Put web apps it makes into your Mine, seen by no one else until you share a link</li><li>See your tiffins and the pages in them</li><li>Change pages of yours and the data they show, under the same link</li><li>Read and draft your journal</li><li>Switch it off or disconnect it at any time in AI apps</li></ul>
<p class="who">Signed in as ${esc(p.who)}</p>
<form method="post" action="/oauth/authorize"><input type="hidden" name="csrf" value="${esc(p.csrf)}">
<button class="allow" name="decision" value="allow">Allow</button><button class="cancel" name="decision" value="deny">Cancel</button></form>`);
}

/** Signed out: sign in to tiffin, and the app's request picks up again right after. */
export function signInPage(origin: string, set: string[]): Response {
  return page('Sign in to tiffin', `<div class="pair" aria-hidden="true">${TIFFIN}</div>
<h1>Sign in to tiffin to connect</h1>
<p>You’ll come back here to allow it.</p>
<a class="go" href="${esc(origin)}/">Sign in</a>`, set);
}
