import { MARKS } from './marks.js';

/*
 * The one screen a person sees when an AI app asks to connect: which app, where the answer goes, what it may do. Signed
 * out, the same place offers a way in that comes back here. Plain pages from the worker; no script runs on them.
 */
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/*
 * Which mark an app wears is decided by where its answers go, never by the name it registered with (backend review
 * 12-21, S1: any app could call itself by a known app's name and wear its mark). Only the hosts those apps were seen
 * returning to on staging are listed, each exactly; an address on the person's own machine is anyone's.
 */
const VERIFIED: Record<string, keyof typeof MARKS> = {
  'claude.ai': 'claude',
  'chatgpt.com': 'openai',
  'grok.com': 'grok',
  'antigravity.google': 'gemini',
  'oauth-redirect.googleusercontent.com': 'gemini',
  'oauth-redirect-sandbox.googleusercontent.com': 'gemini',
  'oauth-redirect-test.googleusercontent.com': 'gemini',
};

/** The mark of the app this host belongs to, when it is one we know; null otherwise. */
export const verifiedMark = (host: string): keyof typeof MARKS | null => VERIFIED[host.toLowerCase()] ?? null;

/** The asking app's own mark in one ink, when its host is one we know; its initial otherwise. */
export function appMark(app: string, host: string): string {
  const m = verifiedMark(host);
  return m ? `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${MARKS[m]}"/></svg>` : `<b>${esc(app.slice(0, 1))}</b>`;
}

const CSS = `*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f0f10;color:#ededed;font:15px/22px -apple-system,system-ui,sans-serif;padding:24px}
main{width:100%;max-width:360px;display:flex;flex-direction:column;gap:16px}
.pair{display:flex;align-items:center;gap:12px;margin-bottom:8px}.disc{width:56px;height:56px;border-radius:28px;display:grid;place-items:center;background:#19191b;box-shadow:inset 0 0 0 1px rgba(237,237,237,.08);color:#ededed}
.disc img{width:32px;height:auto}.wire{width:40px;height:2px;border-radius:1px;background:rgba(237,237,237,.16)}
h1{margin:0;font-size:24px;line-height:32px;font-weight:500;letter-spacing:-.01em}p{margin:0;color:#a1a1a6}
fieldset{margin:0 0 8px;padding:8px 16px 16px;border:0;border-radius:16px;background:#19191b}.may{padding:8px 0 4px;font-size:13px}
label{display:flex;gap:12px;align-items:center;min-height:44px;color:#ededed;cursor:pointer}label input{width:22px;height:22px;flex:none;margin:0;accent-color:#ededed}.always{margin-top:8px;font-size:13px;line-height:20px;color:#85858b}
input:focus-visible{outline:2px solid #ededed;outline-offset:2px}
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

/** Each thing an app may be let do, as the person reads it on the consent screen (A2); each can be left unticked. */
const CAN: Record<string, string> = {
  'pages:create': 'Put web apps it makes into your Mine, seen by no one else until you share a link',
  'pages:edit': 'Change pages of yours and the data they show, under the same link',
  'pages:trash': 'Move pages of yours to the Trash, and bring them back',
  datasets: 'Keep data for your pages and change it',
  journal: 'Read and draft your journal',
};

export function consentPage(p: { app: string; host: string; who: string; csrf: string; scopes: readonly string[] }): Response {
  // An app we cannot tell from its host is named by its host, and the name it gave itself is said to be only that.
  const known = verifiedMark(p.host) !== null;
  return page('Connect to tiffin', `<div class="pair" aria-hidden="true"><span class="disc">${appMark(p.app, p.host)}</span><span class="wire"></span>${TIFFIN}</div>
<h1>${esc(known ? p.app : p.host)} wants to upload to your tiffin</h1>${known ? '' : `
<p class="who">Unverified app · named “${esc(p.app)}” by whoever registered it</p>`}
<p>Answers go back to <b>${esc(p.host)}</b>.</p>
<p class="who">Signed in as ${esc(p.who)}</p>
<form method="post" action="/oauth/authorize"><input type="hidden" name="csrf" value="${esc(p.csrf)}">
<fieldset><p class="may">It may</p>${p.scopes.filter((x) => CAN[x]).map((x) => `<label><input type="checkbox" name="scope" value="${esc(x)}" checked><span>${esc(CAN[x]!)}</span></label>`).join('')}
<p class="always">It always sees your tiffins and the pages in them. Switch it off or disconnect it at any time in AI apps.</p></fieldset>
<button class="allow" name="decision" value="allow">Allow</button><button class="cancel" name="decision" value="deny">Cancel</button></form>`);
}

/** Signed out: sign in to tiffin, and the app's request picks up again right after. */
export function signInPage(origin: string, set: string[], asks = 'Sign in to tiffin to connect', then = 'You’ll come back here to allow it.'): Response {
  return page('Sign in to tiffin', `<div class="pair" aria-hidden="true">${TIFFIN}</div>
<h1>${esc(asks)}</h1>
<p>${esc(then)}</p>
<a class="go" href="${esc(origin)}/">Sign in</a>`, set);
}
