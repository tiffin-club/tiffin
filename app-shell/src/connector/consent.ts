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
.disc img{width:32px;height:auto}.wire{width:40px;height:2px;border-radius:1px;background:rgba(237,237,237,.16)}.wire.on{background:#ededed}
h1{margin:0;font-size:24px;line-height:32px;font-weight:500;letter-spacing:-.01em}p{margin:0;color:#a1a1a6}p,label span,h1{text-wrap:pretty}
fieldset{margin:0 0 8px;padding:8px 16px 16px;border:0;border-radius:16px;background:#19191b}.may{padding:8px 0 4px;font-size:13px}
label{display:flex;gap:12px;align-items:center;min-height:44px;color:#ededed;cursor:pointer}label input{appearance:none;-webkit-appearance:none;width:24px;height:24px;flex:none;margin:0;border-radius:6px;display:grid;place-items:center;box-shadow:inset 0 0 0 2px #85858b}
label input:checked{background:#ededed;box-shadow:none}label input:checked::before{content:"";width:6px;height:12px;margin-top:-3px;border:solid #0f0f10;border-width:0 2px 2px 0;transform:rotate(45deg)}.can{padding:8px 0;color:#ededed}.always{margin-top:8px;font-size:13px;line-height:20px;color:#85858b}
input:focus-visible{outline:2px solid #ededed;outline-offset:2px}
.always a{color:#a1a1a6}.who{font-size:13px;line-height:20px;color:#85858b}form{display:flex;flex-direction:column;gap:8px;margin-top:8px}
button,a.go{height:48px;border-radius:24px;border:0;font:500 16px system-ui;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;cursor:pointer;transition:transform 140ms cubic-bezier(.22,1,.36,1)}
button:active,a.go:active{transform:scale(.98)}.allow,a.go{background:#ededed;color:#0f0f10}.done{height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:inset 0 0 0 1px rgba(237,237,237,.16);color:#a1a1a6;font-weight:500;font-size:16px}a.disc{text-decoration:none}.look{background:#232325;color:#ededed}.cancel{background:transparent;color:#a1a1a6}
button:focus-visible,a:focus-visible{outline:2px solid #ededed;outline-offset:2px}`;

const page = (title: string, body: string, set: string[] = [], more: Record<string, string> = {}): Response => {
  const h = new Headers({ ...more,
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

export function consentPage(p: { app: string; host: string; who: string; csrf: string; scopes: readonly string[]; /** Allow came with no box: asked again by buttons alone. */ none?: boolean }): Response {
  // An app we cannot tell from its host is named by its host, and the name it gave itself is said to be only that.
  const known = verifiedMark(p.host) !== null;
  return page('Connect to tiffin', `<div class="pair" aria-hidden="true"><span class="disc">${appMark(p.app, p.host)}</span><span class="wire"></span>${TIFFIN}</div>
<h1>${p.none ? 'Nothing was ticked' : `${esc(known ? p.app : p.host)} wants to upload to your tiffin`}</h1>${known ? '' : `
<p class="who">Unverified app · named “${esc(p.app)}” by whoever registered it</p>`}
<p>Answers go back to <b>${esc(p.host)}</b>.</p>
<p class="who">Signed in as ${esc(p.who)}</p>
<form method="post" action="/oauth/authorize"><input type="hidden" name="csrf" value="${esc(p.csrf)}">
<fieldset><p class="may">${p.none ? 'It asks to' : 'It may'}</p>${p.scopes.filter((x) => CAN[x]).map((x) => (p.none ? `<p class="can">${esc(CAN[x]!)}</p>` : `<label><input type="checkbox" name="scope" value="${esc(x)}" checked><span>${esc(CAN[x]!)}</span></label>`)).join('')}
<p class="always">It always sees your tiffins and the pages in them. Switch it off or disconnect it at any time in <a href="/mcp/doctor" target="_blank" rel="noopener">AI apps</a>.</p></fieldset>
${p.none ? '<button class="allow" name="decision" value="all">Allow all of these</button><button class="look" name="decision" value="look">Let it only look</button>' : '<button class="allow" name="decision" value="allow">Allow</button>'}<button class="cancel" name="decision" value="deny">Cancel</button></form>`);
}

/** How long "Connected" stands before the browser goes on to the app by itself. */
const SEEN_S = 1;
/**
 * Allowed: said on tiffin's side, then on to the app with its code (owner 2026-12-24: nobody could tell it had gone
 * through). It goes by itself, by the Refresh header; the button is the same address, for a browser that does not.
 */
export function connectedPage(app: string, back: URL): Response {
  const name = verifiedMark(back.host) ? app : back.host;
  return page('Connected', `<div class="pair" role="img" aria-label="Connected"><span class="disc">${appMark(app, back.host)}</span><span class="wire on"></span>${TIFFIN}</div>
<h1>Connected</h1>
<a class="go" href="${esc(back.toString())}">Return to ${esc(name)}</a>`, [], { refresh: `${SEEN_S};url=${back.toString()}` });
}

const GOOGLE = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3.1c1.8-1.7 2.7-4.1 2.7-7z" fill="#4285F4"/><path d="M12 21.5c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-1.9.9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5A9.5 9.5 0 0 0 12 21.5z" fill="#34A853"/><path d="M6.7 13.8a5.7 5.7 0 0 1 0-3.6V7.7H3.5a9.5 9.5 0 0 0 0 8.6z" fill="#FBBC05"/><path d="M12 6.3c1.4 0 2.6.5 3.6 1.4l2.7-2.7A9.5 9.5 0 0 0 3.5 7.7l3.2 2.5C7.4 8 9.5 6.3 12 6.3z" fill="#EA4335"/></svg>';
/**
 * Signed out: one tap to Google, and what the person was doing picks up again right after (`then:`, src/account/auth.ts).
 * Never by way of the app's own front, where nothing says how to go on (owner 2026-12-24). `failed`: they were just there.
 */
export function signInPage(set: string[], asks = 'Sign in to tiffin to connect', then = 'You’ll come back here to allow it.', failed: string | null = null): Response {
  return page('Sign in to tiffin', `<div class="pair" aria-hidden="true">${TIFFIN}</div>
<h1>${esc(failed ? 'Google sign-in did not finish' : asks)}</h1>
<p>${esc(then)}</p>
<a class="go" href="/auth/google/start">${GOOGLE}Continue with Google</a>`, set);
}

const CHECK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/**
 * A twin's closed sign-in (src/account/auth.ts): who Google said you are, and one button to ask to be let in. Asked,
 * the button becomes a mark; approved, the way in. `asking` null: the address is no longer held, so Google again.
 */
export function invitePage(asking: { email: string; csrf: string } | null, state: 'asked' | 'approved' | 'rejected' | null, set: string[] = []): Response {
  const go = `<a class="go" href="/auth/google/start">${GOOGLE}Continue with Google</a>`;
  const act = !asking || state === 'approved' ? go
    : state === 'asked' ? `<p class="done" role="status">${CHECK}Asked</p>`
    : state === 'rejected' ? '<p class="done" role="status">Not approved</p>'
    : `<form method="post" action="/auth/invite"><input type="hidden" name="csrf" value="${esc(asking.csrf)}"><button class="allow">Ask to join</button></form>`;
  return page('Invite only', `<div class="pair"><a class="disc" href="/" aria-label="tiffin"><img src="/wordmark.png" alt=""></a></div>
<h1>Invite only</h1>${asking ? `
<p class="who">${esc(asking.email)}</p>` : ''}
${act}`, set);
}
