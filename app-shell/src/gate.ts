/*
 * Staging is closed to everyone who does not know its phrase (owner: Cloudflare Access needs a billing consent, so the
 * gate lives in the worker). The phrase is the STAGING_PASS secret, set by the owner and never read back. Once given, a
 * cookie carries a keyed hash of it for thirty days; a new phrase ends every old cookie. Production never sets the
 * secret, so there the gate is open and nothing here runs.
 *
 * Doors an outside app must reach without a person's cookie stay open: the MCP server, its OAuth endpoints and the
 * sign-in callbacks, OpenAI's account security notice, and the health check that names the running commit.
 */
export interface GateEnv { STAGING_PASS?: string }

const COOKIE = 'tf_gate';
const OPEN = [/^\/api\/health$/, /^\/mcp(\/|$)/, /^\/\.well-known\//, /^\/oauth\//, /^\/auth\/[a-z]+\/callback$/, /^\/auth\/chatgpt\/logout$/, /^\/manifest\.webmanifest$/];

const enc = new TextEncoder();
async function mark(pass: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('tiffin staging gate')));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Equal strings in a time that does not depend on where they differ. */
export function same(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

const cookieOf = (req: Request, name: string): string => {
  const m = (req.headers.get('cookie') ?? '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]!) : '';
};

const DOOR = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>tiffin staging</title><style>html,body{margin:0;height:100%;background:#0A0A0A;color:#ededed;font:15px/1.4 system-ui,sans-serif}
form{height:100%;display:grid;place-content:center;gap:12px;width:280px;margin:0 auto}
input{height:44px;border-radius:10px;border:0;background:#232325;color:#ededed;padding:0 14px;font:inherit}
button{height:44px;border-radius:10px;border:0;background:#ededed;color:#0f0f10;font:inherit;font-weight:500}</style></head>
<body><form method="post" action="/gate"><input type="password" name="pass" aria-label="Phrase" autocomplete="current-password" autofocus><button>Enter</button></form></body></html>`;

/** null when the request may go on; otherwise the answer that stops it (the door, or the cookie that opens it). */
export async function gate(req: Request, env: GateEnv): Promise<Response | null> {
  const pass = env.STAGING_PASS;
  if (!pass) return null;
  const url = new URL(req.url);
  if (OPEN.some((r) => r.test(url.pathname))) return null;
  const want = await mark(pass);
  if (url.pathname === '/gate' && req.method === 'POST') {
    const given = String((await req.formData().catch(() => null))?.get('pass') ?? '');
    if (!same(given, pass)) return new Response(DOOR, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': `${COOKIE}=${want}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`, 'cache-control': 'no-store' } });
  }
  if (same(cookieOf(req, COOKIE), want)) return null;
  return new Response(DOOR, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

/** The staging-only test sign-in exists only behind the gate, and never on the production origin. */
export const testLoginOn = (env: GateEnv & { APP_ORIGIN?: string }): boolean => Boolean(env.STAGING_PASS) && env.APP_ORIGIN !== 'https://app.tiffin.club';
