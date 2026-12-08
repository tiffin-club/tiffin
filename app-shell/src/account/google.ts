/*
 * Google sign-in, ported from Campsite (worker/google.ts): authorization code + PKCE S256, nonce,
 * prompt=select_account; the ID token is checked for its RS256 signature (Google JWKS), issuer, audience, expiry
 * (±60 s), nonce and email_verified. Sign-in asks for openid, email and profile only.
 */
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const JWKS = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const SKEW = 60;
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;

export interface GoogleClaims { readonly sub: string; readonly email: string; readonly name: string; readonly picture: string }
export class AuthFailure extends Error { constructor(readonly code: string) { super(code); } }

export const b64url = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export const randomId = (bytes = 16): string => b64url(crypto.getRandomValues(new Uint8Array(bytes)));

export async function challengeOf(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}

export function authorizeUrl(p: { clientId: string; redirectUri: string; state: string; nonce: string; challenge: string }): string {
  const url = new URL(AUTH);
  url.search = new URLSearchParams({
    response_type: 'code', client_id: p.clientId, redirect_uri: p.redirectUri, scope: 'openid email profile',
    state: p.state, nonce: p.nonce, code_challenge: p.challenge, code_challenge_method: 'S256', prompt: 'select_account',
  }).toString();
  return url.toString();
}

export async function exchangeCode(p: { clientId: string; clientSecret: string; redirectUri: string; code: string; verifier: string }): Promise<string> {
  const response = await fetch(TOKEN, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ code: p.code, client_id: p.clientId, client_secret: p.clientSecret, redirect_uri: p.redirectUri, grant_type: 'authorization_code', code_verifier: p.verifier }),
  });
  const json = await response.json().catch(() => null) as { id_token?: string; access_token?: string } | null;
  if (!response.ok || typeof json?.id_token !== 'string') throw new AuthFailure(response.status >= 500 ? 'INTERNAL' : 'TOKEN_INVALID');
  // Sign-in needs only who it is: the access token goes back to Google at once.
  if (typeof json.access_token === 'string') await revoke(json.access_token);
  return json.id_token;
}

async function revoke(token: string): Promise<void> {
  await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }), signal: AbortSignal.timeout(10_000) }).then((r) => r.body?.cancel()).catch(() => undefined);
}

let cache: { keys: Map<string, CryptoKey>; until: number } | null = null;
async function keys(force = false): Promise<Map<string, CryptoKey>> {
  if (!force && cache && cache.until > Date.now()) return cache.keys;
  const response = await fetch(JWKS, { signal: AbortSignal.timeout(5_000) });
  if (!response.ok) throw new AuthFailure('INTERNAL');
  const body = await response.json() as { keys?: { kty: string; kid: string; n: string; e: string }[] };
  const map = new Map<string, CryptoKey>();
  for (const k of body.keys ?? []) {
    if (k.kty !== 'RSA') continue;
    map.set(k.kid, await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e, alg: 'RS256', ext: true }, RS256, false, ['verify']));
  }
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1] ?? 300);
  cache = { keys: map, until: Date.now() + Math.min(maxAge, 86_400) * 1000 };
  return map;
}

export async function verifyIdToken(token: string, clientId: string, nonce: string, now = Date.now() / 1000): Promise<GoogleClaims> {
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) throw new AuthFailure('TOKEN_INVALID');
  const header = JSON.parse(new TextDecoder().decode(fromB64url(h))) as { alg?: string; kid?: string };
  if (header.alg !== 'RS256' || !header.kid) throw new AuthFailure('TOKEN_INVALID');
  // A kid not seen yet means Google rotated its keys: fetch once more before refusing.
  const key = (await keys()).get(header.kid) ?? (await keys(true)).get(header.kid);
  if (!key || !(await crypto.subtle.verify(RS256, key, fromB64url(s), new TextEncoder().encode(`${h}.${p}`)))) throw new AuthFailure('TOKEN_INVALID');
  const c = JSON.parse(new TextDecoder().decode(fromB64url(p))) as Record<string, unknown>;
  if (!ISSUERS.includes(String(c['iss'])) || c['aud'] !== clientId || typeof c['exp'] !== 'number' || c['exp'] + SKEW < now) throw new AuthFailure('TOKEN_INVALID');
  if (c['nonce'] !== nonce) throw new AuthFailure('TOKEN_INVALID');
  if (c['email_verified'] !== true || typeof c['email'] !== 'string' || typeof c['sub'] !== 'string') throw new AuthFailure('EMAIL_UNVERIFIED');
  return { sub: c['sub'], email: c['email'].toLowerCase(), name: String(c['name'] ?? '').slice(0, 200), picture: String(c['picture'] ?? '') };
}
