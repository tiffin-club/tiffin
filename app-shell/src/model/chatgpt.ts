import { challengeOf, randomId } from '../account/google.js';
import { held, hold, take, drop } from '../account/held.js';
import { RailDown, type Rail } from './ask.js';
import { PLAN_RESOURCE, planModels, planRail, type Endpoints } from './rails/plan.js';
import { open, seal, vaultOn, type Sealed, type VaultEnv } from './vault.js';

/*
 * A person's own ChatGPT plan as the model their agent runs on (Sign in with ChatGPT), ported from Campsite
 * (worker/chatgpt.ts) onto D1. It is not a sign-in: the account stays the Google one.
 *
 *   GET /auth/chatgpt/start (signed in) → OpenAI → GET /auth/chatgpt/callback → the app (?chatgpt=…)
 *   POST /auth/chatgpt/logout ← OpenAI's server: a security notice ends the connection it names
 *
 * - Authorization code with PKCE (S256), a fresh state and nonce per try, the ID token checked against OpenAI's JWKS.
 *   A grant without the plan scope is not kept.
 * - Tokens are sealed per person (vault.ts) and never leave the Worker; one person's are only opened for their own calls.
 * - An access token is refreshed five minutes before it ends, one refresh at a time per person (a refresh token used
 *   twice ends the session). A refresh OpenAI refuses ends in CHATGPT_RECONNECT: one tap, not a failure.
 */
export interface PlanEnv extends VaultEnv { DB?: D1Database; APP_ORIGIN?: string; OPENAI_SIWC_CLIENT_ID?: string; OPENAI_SIWC_CLIENT_SECRET?: string; OPENAI_AUTH_BASE?: string; MODEL_API_BASE?: string }
interface Row { person_id: string; sub: string; email: string; sid: string | null; access_enc: string; refresh_enc: string; expires_at: number; models: string; status: 'ok' | 'reconnect'; use: number; connected_at: number }
interface Pending { person: string; verifier: string; nonce: string }
interface Tokens { access_token?: string; refresh_token?: string; id_token?: string; expires_in?: number; scope?: string; error?: string }
interface Discovery { issuer: string; authorization_endpoint: string; token_endpoint: string; jwks_uri: string; revocation_endpoint?: string }

/** What the app sees. No token, ever. */
export interface PlanView { connected: boolean; email?: string; status?: 'ok' | 'reconnect'; active?: boolean }

const ACCESS = 'chatgpt:access', REFRESH = 'chatgpt:refresh';
export const PLAN_SCOPE = 'chatgpt.tokens.use.direct';
const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;
const EARLY_MS = 5 * 60_000;
const DEAD = /^(invalid_grant|invalid_refresh_token|token_expired|refresh_token_expired|refresh_token_invalidated|refresh_token_reused)$/;

export const chatgptOn = (env: PlanEnv): boolean => Boolean(env.OPENAI_SIWC_CLIENT_ID && vaultOn(env) && env.DB);
export const ep = (env: PlanEnv): Endpoints => (env.MODEL_API_BASE ? { base: env.MODEL_API_BASE } : {});
const authBase = (env: PlanEnv): string => (env.OPENAI_AUTH_BASE ?? 'https://auth.openai.com').replace(/\/$/, '');
const redirectUri = (env: PlanEnv): string => (env.APP_ORIGIN ?? '') + '/auth/chatgpt/callback';
const read = (env: PlanEnv, person: string): Promise<Row | null> => env.DB!.prepare('SELECT * FROM plans WHERE person_id = ?').bind(person).first<Row>();

let discovered: { at: string; d: Discovery; until: number } | null = null;
async function discovery(env: PlanEnv): Promise<Discovery> {
  const at = authBase(env);
  if (discovered && discovered.at === at && discovered.until > Date.now()) return discovered.d;
  const r = await fetch(at + '/.well-known/openid-configuration', { signal: AbortSignal.timeout(8_000) }).catch(() => null);
  const d = r?.ok ? await r.json().catch(() => null) as Discovery | null : null;
  if (!d?.authorization_endpoint || !d.token_endpoint || !d.jwks_uri || !d.issuer) throw new RailDown('MODEL_FAILED');
  discovered = { at, d, until: Date.now() + 3_600_000 };
  return d;
}

/** Where "Use my ChatGPT" goes. The caller has checked the person is signed in. */
export async function chatgptStart(env: PlanEnv, person: string): Promise<string> {
  const d = await discovery(env);
  const state = randomId(24), nonce = randomId(24), verifier = randomId(48);
  await hold(env.DB!, 'cgstate:' + state, { person, verifier, nonce } satisfies Pending, 600);
  const known = await read(env, person);
  const q = new URLSearchParams({
    client_id: env.OPENAI_SIWC_CLIENT_ID!, response_type: 'code', redirect_uri: redirectUri(env), scope: SCOPES, resource: PLAN_RESOURCE,
    state, nonce, code_challenge: await challengeOf(verifier), code_challenge_method: 'S256',
    ...(known?.email ? { login_hint: known.email } : {}),
  });
  return `${d.authorization_endpoint}?${q}`;
}

async function tokenCall(env: PlanEnv, body: Record<string, string>): Promise<Tokens> {
  const d = await discovery(env);
  const secret = env.OPENAI_SIWC_CLIENT_SECRET;
  const r = await fetch(d.token_endpoint, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded', ...(secret ? { authorization: 'Basic ' + btoa(`${encodeURIComponent(env.OPENAI_SIWC_CLIENT_ID!)}:${encodeURIComponent(secret)}`) } : {}) },
    body: new URLSearchParams({ client_id: env.OPENAI_SIWC_CLIENT_ID!, resource: PLAN_RESOURCE, ...body }), signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!r) throw new RailDown('MODEL_FAILED');
  const j = await r.json().catch(() => ({})) as Tokens;
  if (r.ok && j.access_token) return j;
  const code = String(j.error ?? '');
  console.error(JSON.stringify({ level: 'warn', event: 'chatgpt_token_failed', status: r.status, code: code.slice(0, 40) }));
  throw new RailDown(DEAD.test(code) ? 'CHATGPT_RECONNECT' : 'MODEL_FAILED');
}

const fromB64url = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;
class Invalid extends Error {}

/** The claims of a token OpenAI signed for this client, after its signature, issuer, audience and expiry are checked. */
async function signedClaims(env: PlanEnv, token: string, now = Date.now() / 1000): Promise<Record<string, unknown>> {
  const d = await discovery(env);
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) throw new Invalid();
  const header = JSON.parse(new TextDecoder().decode(fromB64url(h))) as { alg?: string; kid?: string };
  if (header.alg !== 'RS256' || !header.kid) throw new Invalid();
  const r = await fetch(d.jwks_uri, { signal: AbortSignal.timeout(5_000) }).catch(() => null);
  const jwk = r?.ok ? ((await r.json().catch(() => ({}))) as { keys?: { kid?: string; kty?: string; n?: string; e?: string }[] }).keys?.find((k) => k.kid === header.kid && k.kty === 'RSA') : undefined;
  if (!jwk?.n || !jwk.e) throw new Invalid();
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, RS256, false, ['verify']);
  if (!(await crypto.subtle.verify(RS256, key, fromB64url(s), new TextEncoder().encode(`${h}.${p}`)))) throw new Invalid();
  const c = JSON.parse(new TextDecoder().decode(fromB64url(p))) as Record<string, unknown>;
  const client = env.OPENAI_SIWC_CLIENT_ID!;
  const aud = Array.isArray(c['aud']) ? c['aud'] as unknown[] : [c['aud']];
  if (c['iss'] !== d.issuer || !aud.includes(client) || ((aud.length > 1 || 'azp' in c) && c['azp'] !== client)) throw new Invalid();
  if (typeof c['exp'] !== 'number' || c['exp'] + 60 < now) throw new Invalid();
  return c;
}

/** Back from OpenAI: our own result code for the app, never OpenAI's text. */
export async function chatgptCallback(env: PlanEnv, url: URL, signedIn: string | null): Promise<string> {
  const saved = await take<Pending>(env.DB!, 'cgstate:' + (url.searchParams.get('state') ?? ''));
  // Only the person who started it finishes it: a callback link handed to someone else never puts a plan on their account.
  if (!saved || signedIn !== saved.person) return 'STATE_INVALID';
  if (url.searchParams.get('error')) return 'DENIED';
  const named = url.searchParams.get('client_id');
  if (named && named !== env.OPENAI_SIWC_CLIENT_ID) return 'STATE_INVALID';
  try {
    const t = await tokenCall(env, { grant_type: 'authorization_code', code: url.searchParams.get('code') ?? '', code_verifier: saved.verifier, redirect_uri: redirectUri(env) });
    if (!t.id_token || !t.refresh_token) return 'FAILED';
    const c = await signedClaims(env, t.id_token);
    if (c['nonce'] !== saved.nonce || typeof c['sub'] !== 'string') return 'FAILED';
    // Signed in, but the plan was not allowed: nothing is kept.
    if (!String(t.scope ?? '').split(/\s+/).includes(PLAN_SCOPE)) return 'NO_PLAN';
    const before = await read(env, saved.person), now = Date.now();
    const email = typeof c['email'] === 'string' ? c['email'].toLowerCase().slice(0, 200) : '';
    const sid = typeof c['sid'] === 'string' && c['sid'] ? c['sid'] : null;
    await env.DB!.prepare(`INSERT INTO plans (person_id, sub, email, sid, access_enc, refresh_enc, expires_at, models, status, use, connected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ok', 1, ?)
      ON CONFLICT(person_id) DO UPDATE SET sub = excluded.sub, email = excluded.email, sid = excluded.sid, access_enc = excluded.access_enc, refresh_enc = excluded.refresh_enc, expires_at = excluded.expires_at, models = excluded.models, status = 'ok', use = 1, connected_at = excluded.connected_at`)
      .bind(saved.person, c['sub'], email, sid,
        JSON.stringify(await seal(env, saved.person, ACCESS, t.access_token!)), JSON.stringify(await seal(env, saved.person, REFRESH, t.refresh_token)),
        now + (t.expires_in ?? 3600) * 1000, JSON.stringify(await planModels(t.access_token!, ep(env))), now).run();
    // The first plan this person connects is confirmed once (OpenAI's guidelines); a reconnect is not.
    return before ? 'ok' : 'first';
  } catch (e) {
    return e instanceof RailDown && e.code === 'CHATGPT_RECONNECT' ? 'DENIED' : 'FAILED';
  }
}

const LOGOUT_EVENT = 'http://schemas.openid.net/event/backchannel-logout';
/** OpenAI's account security notice (OIDC Back-Channel Logout): the connection it names ends, its tokens with it. */
export async function chatgptLogout(env: PlanEnv, form: URLSearchParams): Promise<boolean> {
  let c: Record<string, unknown>;
  try { c = await signedClaims(env, form.get('logout_token') ?? ''); } catch { return false; }
  const events = c['events'] as Record<string, unknown> | undefined;
  if (typeof events?.[LOGOUT_EVENT] !== 'object' || 'nonce' in c || typeof c['jti'] !== 'string' || !c['jti']) return false;
  if (await held(env.DB!, 'cglogout:' + c['jti'])) return false;
  await hold(env.DB!, 'cglogout:' + c['jti'], 1, Math.max(60, Math.ceil(Number(c['exp']) + 60 - Date.now() / 1000)));
  const sub = typeof c['sub'] === 'string' ? c['sub'] : null, sid = typeof c['sid'] === 'string' ? c['sid'] : null;
  if (!sub && !sid) return false;
  // With a session, only the connection made in it; without one, all of the person's.
  if (sid) await env.DB!.prepare('DELETE FROM plans WHERE sid = ? AND (? IS NULL OR sub = ?)').bind(sid, sub, sub).run();
  else await env.DB!.prepare('DELETE FROM plans WHERE sub = ?').bind(sub).run();
  return true;
}

export async function chatgptView(env: PlanEnv, person: string): Promise<PlanView | null> {
  if (!chatgptOn(env)) return null;
  const r = await read(env, person);
  return r ? { connected: true, email: r.email, status: r.status, active: r.use === 1 } : { connected: false };
}

export async function useChatgpt(env: PlanEnv, person: string, use: boolean): Promise<void> {
  await env.DB!.prepare('UPDATE plans SET use = ? WHERE person_id = ?').bind(use ? 1 : 0, person).run();
}

/** Revokes the renewable session at OpenAI and forgets the tokens. */
export async function chatgptDisconnect(env: PlanEnv, person: string): Promise<void> {
  const r = await read(env, person);
  if (!r) return;
  const refresh = await open(env, person, REFRESH, JSON.parse(r.refresh_enc) as Sealed);
  const end = refresh && chatgptOn(env) ? (await discovery(env).catch(() => null))?.revocation_endpoint : undefined;
  if (end) await fetch(end, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh!, token_type_hint: 'refresh_token', client_id: env.OPENAI_SIWC_CLIENT_ID! }), signal: AbortSignal.timeout(8_000) }).then((x) => x.body?.cancel(), () => undefined);
  await env.DB!.prepare('DELETE FROM plans WHERE person_id = ?').bind(person).run();
}

/** The person's plan as a rail, when it is connected and in use; undefined otherwise. A session already ended is not offered. */
export async function planRailOf(env: PlanEnv, person: string): Promise<Rail | undefined> {
  if (!chatgptOn(env)) return undefined;
  const r = await read(env, person);
  if (!r || r.use !== 1 || r.status !== 'ok') return undefined;
  return planRail({ models: JSON.parse(r.models) as string[], token: () => chatgptToken(env, person), ended: async () => { await markReconnect(env, person); } }, ep(env));
}

const markReconnect = (env: PlanEnv, person: string): Promise<unknown> => env.DB!.prepare("UPDATE plans SET status = 'reconnect' WHERE person_id = ?").bind(person).run();
const inflight = new Map<string, Promise<string>>();

/** A working access token, refreshed first when it is about to end. */
export async function chatgptToken(env: PlanEnv, person: string, now = Date.now()): Promise<string> {
  for (let tries = 0; ; tries++) {
    const r = await read(env, person);
    if (!r) throw new RailDown('MODEL_OFF');
    if (r.status === 'reconnect') throw new RailDown('CHATGPT_RECONNECT');
    if (r.expires_at - now > EARLY_MS) {
      const t = await open(env, person, ACCESS, JSON.parse(r.access_enc) as Sealed);
      if (t) return t;
    }
    // One refresh per person: in this isolate by a shared promise, across isolates by a short lease.
    const mine = inflight.get(person);
    if (mine) return mine;
    if (await held(env.DB!, 'cglock:' + person)) {
      if (tries >= 4) throw new RailDown('MODEL_BUSY');
      await new Promise((z) => setTimeout(z, 1500));
      continue;
    }
    const job = refresh(env, person, r).finally(() => { inflight.delete(person); void drop(env.DB!, 'cglock:' + person); });
    inflight.set(person, job);
    return job;
  }
}

async function refresh(env: PlanEnv, person: string, r: Row): Promise<string> {
  await hold(env.DB!, 'cglock:' + person, 1, 60);
  const old = await open(env, person, REFRESH, JSON.parse(r.refresh_enc) as Sealed);
  if (!old) { await markReconnect(env, person); throw new RailDown('CHATGPT_RECONNECT'); }
  let t: Tokens;
  try { t = await tokenCall(env, { grant_type: 'refresh_token', refresh_token: old }); }
  catch (e) { if (e instanceof RailDown && e.code === 'CHATGPT_RECONNECT') await markReconnect(env, person); throw e; }
  const models = JSON.parse(r.models) as string[];
  await env.DB!.prepare('UPDATE plans SET access_enc = ?, refresh_enc = ?, expires_at = ?, models = ? WHERE person_id = ?').bind(
    JSON.stringify(await seal(env, person, ACCESS, t.access_token!)),
    t.refresh_token ? JSON.stringify(await seal(env, person, REFRESH, t.refresh_token)) : r.refresh_enc,
    Date.now() + (t.expires_in ?? 3600) * 1000,
    JSON.stringify(models.length ? models : await planModels(t.access_token!, ep(env))), person).run();
  return t.access_token!;
}
