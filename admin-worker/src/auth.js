/*
 * Gate one of three: Cloudflare Access, checked here as well as at the edge. admin.tiffin.club sits behind a Zero Trust
 * Access application, so only addresses allowed there reach this Worker; the Worker still verifies the Access JWT on
 * every request, because the same Worker also listens on its workers.dev name and any other hostname, where Access is
 * not in front. Nothing here fails open:
 *   - ACCESS_TEAM_DOMAIN or ACCESS_AUD empty -> 503 for everyone, whatever token is sent;
 *   - no Cf-Access-Jwt-Assertion -> 401;
 *   - bad signature, wrong alg, wrong iss, wrong aud, expired -> 403.
 * The JWKS is read from <team domain>/cdn-cgi/access/certs and kept five minutes in this isolate; an unknown kid asks
 * for it once more (key rotation).
 */

export const DEFAULT_ADMIN_EMAILS = 'ckiwon7@gmail.com,support@tiffin.club';

const JWKS_TTL_MS = 5 * 60_000;
const CLOCK_SKEW_MS = 5_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

/** team -> { at, keys: Map<kid, jwk> } */
const keyCache = new Map();

/** Tests and a rotated team domain start from an empty cache. */
export function clearKeyCache() {
  keyCache.clear();
}

/** The team domain as an origin (https://<team>.cloudflareaccess.com), or '' when it is not set. */
export function teamDomainOf(env) {
  const raw = typeof env?.ACCESS_TEAM_DOMAIN === 'string' ? env.ACCESS_TEAM_DOMAIN.trim() : '';
  if (!raw) return '';
  const withScheme = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
  return withScheme.replace(/\/+$/, '');
}

export function audOf(env) {
  return typeof env?.ACCESS_AUD === 'string' ? env.ACCESS_AUD.trim() : '';
}

/** The whitelisted operator addresses, lowercased. Unset or empty keeps the default owners. */
export function adminEmailsOf(env) {
  const raw = typeof env?.ADMIN_EMAILS === 'string' && env.ADMIN_EMAILS.trim() ? env.ADMIN_EMAILS : DEFAULT_ADMIN_EMAILS;
  return [...new Set(raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];
}

export function isAdminEmail(env, email) {
  const e = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return Boolean(e) && adminEmailsOf(env).includes(e);
}

function b64urlToBytes(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]+$/.test(s)) throw new Error('bad base64url');
  let b = s.replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  const bin = atob(b);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function jsonPart(s) {
  const o = JSON.parse(dec.decode(b64urlToBytes(s)));
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not an object');
  return o;
}

async function keysOf(team, fetchFn, now, force = false) {
  const hit = keyCache.get(team);
  if (!force && hit && now - hit.at < JWKS_TTL_MS) return hit.keys;
  const res = await fetchFn(team + '/cdn-cgi/access/certs', { headers: { accept: 'application/json' } });
  if (!res || !res.ok) throw new Error('JWKS ' + (res ? res.status : 'unreachable'));
  const body = await res.json();
  const keys = new Map();
  for (const k of body?.keys ?? []) {
    if (k && k.kty === 'RSA' && typeof k.kid === 'string' && k.n && k.e && (!k.alg || k.alg === 'RS256')) keys.set(k.kid, k);
  }
  if (!keys.size) throw new Error('JWKS empty');
  keyCache.set(team, { at: now, keys });
  return keys;
}

async function verifySignature(team, kid, signingInput, signature, fetchFn, now) {
  let keys = await keysOf(team, fetchFn, now, false);
  let jwk = keys.get(kid);
  if (!jwk) {
    // A key rolled out since the cache was written: read the JWKS once more before refusing.
    keys = await keysOf(team, fetchFn, now, true);
    jwk = keys.get(kid);
  }
  if (!jwk) return false;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signingInput);
}

/**
 * Checks the Access JWT on this request. Returns { ok: true, email, claims } or { ok: false, status, code }.
 * `fetchFn` is global fetch in the Worker and is handed in by tests.
 */
export async function verifyAccess(request, env, now = Date.now(), fetchFn = fetch) {
  const team = teamDomainOf(env);
  const aud = audOf(env);
  if (!team || !aud) return { ok: false, status: 503, code: 'ACCESS_NOT_CONFIGURED' };
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return { ok: false, status: 401, code: 'ACCESS_REQUIRED' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  const [h, p, s] = parts;
  let header, claims;
  try {
    header = jsonPart(h);
    claims = jsonPart(p);
  } catch {
    return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  let signature;
  try {
    signature = b64urlToBytes(s);
  } catch {
    return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  }
  if (typeof claims.exp !== 'number' || !Number.isFinite(claims.exp)) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  if (now > claims.exp * 1000 + CLOCK_SKEW_MS) return { ok: false, status: 403, code: 'ACCESS_EXPIRED' };
  if (typeof claims.nbf === 'number' && now + CLOCK_SKEW_MS < claims.nbf * 1000) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  const iss = typeof claims.iss === 'string' ? claims.iss.replace(/\/+$/, '') : '';
  if (iss !== team) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  const auds = Array.isArray(claims.aud) ? claims.aud : typeof claims.aud === 'string' ? [claims.aud] : [];
  if (!auds.includes(aud)) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  let valid = false;
  try {
    valid = await verifySignature(team, header.kid, enc.encode(h + '.' + p), signature, fetchFn, now);
  } catch (e) {
    console.log(JSON.stringify({ level: 'error', event: 'admin.access_jwks_failed', message: e instanceof Error ? e.message : String(e) }));
    return { ok: false, status: 503, code: 'ACCESS_UNAVAILABLE' };
  }
  if (!valid) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  if (!email) return { ok: false, status: 403, code: 'ACCESS_INVALID' };
  return { ok: true, email, claims };
}
