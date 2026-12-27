import { deviceCookie, personOf } from '../account/auth.js';
import { challengeOf, randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';
import { connectedPage, consentPage, signInPage } from './consent.js';
import { audit } from '../admin/audit.js';
import { keepStep } from './doctor.js';
import { answered, DEVICE_GRANT } from './knock.js';
import { datasetsOn } from '../page/datasets.js';
import { byItselfOn } from '../page/byitself.js';
import type { MoreTools } from './more.js';

/*
 * OAuth 2.1 for tiffin's MCP server, the shape Campsite's connector proved (worker/mcp/oauth.ts) on D1: public clients
 * only (PKCE S256), dynamic client registration as MCP clients expect. The person signs in to tiffin as always and
 * allows one thing: making tiffins and seeing their own. Tokens are kept only as hashes.
 *   apps        a registered app          app_tokens  access (1 h) and refresh (90 days, rotated; a reused one ends its family)
 *   held oreq:  an asking app, 30 min     held ocsrf: the consent form, 30 min     held ocode: a code, 5 min, once
 *   held then:  where a person signing in on the way goes next (src/account/auth.ts)
 */
export interface ConnectorEnv { DB?: D1Database; APP_ORIGIN?: string; MORE?: readonly MoreTools[]; LOUNGE_BY_ITSELF?: string; PLACE?: string }
export const SCOPE = 'tiffins';
/**
 * What an app may do (security review 12-21, A2), each allowed or not on the consent screen. Reading the person's tiffins
 * and pages needs none of them. `tiffins`, the one scope there was, is all five: an app that asks for it, or for nothing,
 * is offered every one there is, and a token of before holds the five there were (`BEFORE`): `comments` speaks in public under
 * the person's name, so it is held only where they allowed it (2026-12-24).
 */
export const SCOPES = ['pages:create', 'pages:edit', 'pages:trash', 'datasets', 'journal', 'comments'] as const;
export type Scope = (typeof SCOPES)[number];
const BEFORE: readonly Scope[] = SCOPES.filter((x) => x !== 'comments');
/** Whether a key's scopes, as kept, hold this one. */
export const holds = (kept: readonly string[], x: Scope): boolean => kept.includes(x) || (kept.includes(SCOPE) && BEFORE.includes(x));
/** The scopes an app asked for, by the `scope` it sent. */
export function asked(scope: string | null): Scope[] {
  const said = (scope ?? '').split(/\s+/).filter(Boolean);
  const known = SCOPES.filter((x) => said.includes(x));
  return said.includes(SCOPE) || !known.length ? [...SCOPES] : known;
}
/** The scopes there is something behind here: datasets is offered only where its tools are listed (src/page/datasets.ts), the journal only where its tools were handed in (more.ts). */
export const offered = (env: { MORE?: readonly MoreTools[] }): Scope[] => SCOPES.filter((x) => (x !== 'datasets' || datasetsOn(env)) && (x !== 'journal' || (env.MORE ?? []).some((m) => Object.values(m.needs).some((n) => n.includes(x)))));
const ACCESS_S = 3600, REFRESH_S = 90 * 86_400, ASK_S = 1800, CODE_S = 300;
/** A used refresh token is kept this long, to see it come back; a reuse within GRACE_MS is the app's own retry. */
const USED_KEPT_MS = 7 * 86_400_000, GRACE_MS = 30_000;

interface Ask { app: string; name: string; redirect: string; challenge: string; state: string; scopes?: Scope[] }
interface Code { app: string; person: string; redirect: string; challenge: string; scopes?: Scope[] }

export const sha = async (s: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (error: string, status = 400): Response => json({ error }, status);
/** A redirect whose headers the worker may still add to (Response.redirect's are immutable). */
const to = (location: string): Response => new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store' } });

/** A return address an app may register: https, or a loopback address for an app on the person's own machine. */
const goodRedirect = (u: unknown): u is string => {
  if (typeof u !== 'string' || u.length > 500) return false;
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  } catch { return false; }
};

export function metadata(env: ConnectorEnv): { resource: Record<string, unknown>; server: Record<string, unknown> } {
  const o = env.APP_ORIGIN ?? '', scopes = [SCOPE, ...offered(env)];
  return {
    resource: { resource: o + '/mcp', authorization_servers: [o], scopes_supported: scopes, bearer_methods_supported: ['header'] },
    server: {
      issuer: o, authorization_endpoint: o + '/oauth/authorize', token_endpoint: o + '/oauth/token', registration_endpoint: o + '/oauth/register', device_authorization_endpoint: o + '/oauth/device',
      response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token', DEVICE_GRANT], code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'], scopes_supported: scopes,
    },
  };
}

/** The name an app gives itself, as it is kept. */
export const nameOf = (v: unknown): string => (typeof v === 'string' ? v.replace(/[<>"'&]/g, '').trim().slice(0, 60) : '') || 'An AI app';

export async function register(request: Request, db: D1Database): Promise<Response> {
  const body = await request.json().catch(() => null) as { redirect_uris?: unknown; client_name?: unknown } | null;
  const redirects = Array.isArray(body?.redirect_uris) ? body.redirect_uris : [];
  if (!redirects.length || redirects.length > 10 || !redirects.every(goodRedirect)) return fail('invalid_redirect_uri');
  const name = nameOf(body?.client_name);
  const id = 'c_' + randomId(16);
  await db.prepare('INSERT INTO apps (id, name, redirects, made_at) VALUES (?, ?, ?, ?)').bind(id, name, JSON.stringify(redirects), Date.now()).run();
  return json({ client_id: id, client_name: name, redirect_uris: redirects, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }, 201);
}

const appOf = async (db: D1Database, id: string): Promise<{ id: string; name: string; redirects: string[] } | null> => {
  const r = await db.prepare('SELECT id, name, redirects FROM apps WHERE id = ?').bind(id).first<{ id: string; name: string; redirects: string }>();
  return r && { id: r.id, name: r.name, redirects: JSON.parse(r.redirects) as string[] };
};

/*
 * The browser step. GET with the app's request: checked, held, and the consent screen shown (or, signed out, a way to
 * sign in that comes back here). GET with ?ask= after signing in: the held request again. POST: the person's answer.
 */
export async function authorize(request: Request, env: ConnectorEnv): Promise<Response> {
  const db = env.DB!, url = new URL(request.url), q = url.searchParams;
  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const csrf = String(form?.get('csrf') ?? '');
    const c = await take<{ ask: string; person: string }>(db, 'ocsrf:' + csrf);
    const a = c ? await take<Ask>(db, 'oreq:' + c.ask) : null;
    if (!c || !a) return fail('invalid_request');
    // The answer counts only from the person the form was shown to.
    if ((await personOf(request, db))?.id !== c.person) return fail('access_denied', 403);
    const back = new URL(a.redirect);
    if (a.state) back.searchParams.set('state', a.state);
    const said = form?.get('decision');
    if (said !== 'allow' && said !== 'all' && said !== 'look') { back.searchParams.set('error', 'access_denied'); return to(back.toString()); }
    // Only what it asked for and the person left ticked (A2).
    const all = a.scopes ?? offered(env), given = form?.getAll('scope').map(String) ?? [];
    const scopes = said === 'all' ? all : said === 'look' ? [] : all.filter((x) => given.includes(x));
    // Allow with no box ticked, or none that came through (Muse, 2026-12-24: every box was ticked on the screen and the app
    // could only look, which nobody was told): never taken for a yes to either. Asked once more, by buttons alone.
    if (said === 'allow' && all.length && !scopes.length) {
      console.log(JSON.stringify({ level: 'warn', event: 'oauth.none_ticked', app: a.app, fields: [...new Set(form?.keys() ?? [])], scopes: given.length }));
      await hold(db, 'oreq:' + c.ask, a, ASK_S);
      return consent(env, c.ask, a, (await personOf(request, db))!, true);
    }
    const code = randomId(32);
    await hold(db, 'ocode:' + code, { app: a.app, person: c.person, redirect: a.redirect, challenge: a.challenge, scopes } satisfies Code, CODE_S);
    back.searchParams.set('code', code);
    // A browser's own page is shown that it went through; anything else (a script, an older browser) is sent on at once.
    return request.headers.get('sec-fetch-dest') === 'document' ? connectedPage(a.name, back, a.redirect) : to(back.toString());
  }

  let askId = q.get('ask') ?? '';
  let ask: Ask | null = askId ? await take<Ask>(db, 'oreq:' + askId) : null;
  if (!askId) {
    const app = await appOf(db, q.get('client_id') ?? '');
    const redirect = q.get('redirect_uri') ?? '';
    // A return address the app did not register is never followed: the answer would go to someone else.
    if (!app || !app.redirects.includes(redirect)) return fail('invalid_client');
    const challenge = q.get('code_challenge') ?? '';
    if (q.get('response_type') !== 'code' || q.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)) return fail('invalid_request');
    ask = { app: app.id, name: app.name, redirect, challenge, state: (q.get('state') ?? '').slice(0, 4096), scopes: asked(q.get('scope')).filter((x) => offered(env).includes(x)) };
    askId = randomId(24);
  }
  if (!ask) return fail('invalid_request');
  await hold(db, 'oreq:' + askId, ask, ASK_S);
  const person = await personOf(request, db);
  if (!person) return signInFirst(request, db, '/oauth/authorize?ask=' + askId);
  return consent(env, askId, ask, person);
}

/**
 * Signed out: on to Google, then back to `then` (held for this device). Tapping Connect in the app was the asking (owner
 * 2026-12-25); tiffin's own page stands only where Google did not finish, so it never sends anyone round in a ring.
 */
export async function signInFirst(request: Request, db: D1Database, then: string): Promise<Response> {
  const { device, set } = deviceCookie(request);
  await hold(db, 'then:' + device, then, ASK_S);
  const failed = new URL(request.url).searchParams.get('auth_error');
  if (failed) return signInPage(set, undefined, undefined, failed);
  const on = to('/auth/google/start');
  for (const c of set) on.headers.append('set-cookie', c);
  return on;
}

/** The consent screen for a held request, its form good once and for this person alone. */
async function consent(env: ConnectorEnv, askId: string, ask: Ask, person: { id: string; email: string }, none = false): Promise<Response> {
  const csrf = randomId(24);
  await hold(env.DB!, 'ocsrf:' + csrf, { ask: askId, person: person.id }, ASK_S);
  return consentPage({ app: ask.name, back: ask.redirect, who: person.email, csrf, scopes: ask.scopes ?? [...SCOPES], none, lounge: byItselfOn(env) });
}

/** The person's first agent is let in: from here a new account goes on (web/src/OneAgent.tsx). The first stands. */
export const agentIn = (db: D1Database, person: string, now: number): D1PreparedStatement => db.prepare('UPDATE people SET agent_at = ? WHERE id = ? AND agent_at IS NULL').bind(now, person);

export interface Keys { access_token: string; token_type: 'Bearer'; expires_in: number; refresh_token: string; scope: string }
/** A new pair of keys for an app, kept as hashes. */
export async function grant(db: D1Database, app: string, person: string, family: string, now: number, audience: string | null, scope: string | null, step: 'allowed' | 'renewed'): Promise<Keys> {
  const access = randomId(32), refresh = randomId(32);
  await db.batch([
    db.prepare('DELETE FROM app_tokens WHERE expires_at < ?').bind(now),
    db.prepare('INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience, scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(await sha(access), 'access', person, app, now + ACCESS_S * 1000, family, audience, scope),
    db.prepare('INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience, scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(await sha(refresh), 'refresh', person, app, now + REFRESH_S * 1000, family, audience, scope),
    ...(step === 'allowed' ? [agentIn(db, person, now)] : []),
  ]);
  await keepStep(db, { person, app }, audience ?? '', step, '', now);
  return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_S, refresh_token: refresh, scope: scope ?? SCOPE };
}

/*
 * Rotated: a refresh token works once, and the new pair replaces it. The used one is kept, marked, for a week (backend
 * review 12-21, S2): if it comes back after GRACE_MS, someone else holds a copy, so the whole family is ended, the app's
 * own tokens with the thief's, and the person connects the app again. Within GRACE_MS it is refused and nothing ends: a
 * client retrying a refresh whose answer it lost. Switched off by its person, an app is refused and its token is left
 * unspent, so switching it on again is all it takes; until 12-24 it still renewed, though /mcp refused what it was given.
 */
const AWAKE = 'NOT EXISTS (SELECT 1 FROM app_paused p WHERE p.person_id = app_tokens.person_id AND p.app_id = app_tokens.app_id)';
async function rotate(db: D1Database, presented: string, client: string, now: number, audience: string | null): Promise<Response> {
  const hash = await sha(presented);
  // A token of before this has no family: it is given one now, with the pair that replaces it.
  const r = await db.prepare(`UPDATE app_tokens SET used_at = ?, expires_at = MIN(expires_at, ?), family = COALESCE(family, ?) WHERE hash = ? AND kind = 'refresh' AND used_at IS NULL AND expires_at > ? AND (audience IS NULL OR ? IS NULL OR audience = ?) AND ${AWAKE} RETURNING person_id, app_id, family, scope`).bind(now, now + USED_KEPT_MS, 'f_' + randomId(16), hash, now, audience, audience).first<{ person_id: string; app_id: string; family: string; scope: string | null }>();
  if (r) return r.app_id === client ? json(await grant(db, r.app_id, r.person_id, r.family, now, audience, r.scope, 'renewed')) : fail('invalid_grant');
  if (await db.prepare(`SELECT 1 FROM app_tokens WHERE hash = ? AND kind = 'refresh' AND app_id = ? AND used_at IS NULL AND expires_at > ? AND (audience IS NULL OR ? IS NULL OR audience = ?) AND NOT ${AWAKE}`).bind(hash, client, now, audience, audience).first()) return fail('access_denied', 403);
  const used = await db.prepare("SELECT person_id, app_id, family, used_at FROM app_tokens WHERE hash = ? AND kind = 'refresh' AND used_at IS NOT NULL AND (audience IS NULL OR ? IS NULL OR audience = ?)").bind(hash, audience, audience).first<{ person_id: string; app_id: string; family: string; used_at: number }>();
  if (used && now - used.used_at > GRACE_MS) {
    await db.prepare('DELETE FROM app_tokens WHERE family = ?').bind(used.family).run();
    console.log(JSON.stringify({ level: 'warn', event: 'oauth.refresh_reuse', person: used.person_id, app: used.app_id, family: used.family, after_ms: now - used.used_at }));
    await audit(db, { actor: 'system', action: 'oauth.refresh_reuse', target: used.person_id, after: { app: used.app_id, family: used.family, after_ms: now - used.used_at } }, now);
  }
  return fail('invalid_grant');
}

/** The token endpoint, at `audience` (the origin it serves): the pair it gives is taken by that origin alone (A2). */
export async function token(request: Request, db: D1Database, now = Date.now(), audience: string | null = null): Promise<Response> {
  const f = await request.formData().catch(() => null);
  const get = (k: string): string => String(f?.get(k) ?? '');
  if (get('grant_type') === 'authorization_code') {
    const c = await take<Code>(db, 'ocode:' + get('code'));
    if (!c || c.app !== get('client_id') || c.redirect !== get('redirect_uri') || (await challengeOf(get('code_verifier'))) !== c.challenge) return fail('invalid_grant');
    return json(await grant(db, c.app, c.person, 'f_' + randomId(16), now, audience, (c.scopes ?? BEFORE).join(' '), 'allowed'));
  }
  if (get('grant_type') === DEVICE_GRANT) return answered(db, get('device_code'), audience, audience ?? new URL(request.url).origin, now);
  if (get('grant_type') === 'refresh_token') return rotate(db, get('refresh_token'), get('client_id'), now, audience);
  return fail('unsupported_grant_type');
}

/** The person an app's access token stands for, the app, and what it may do; a token another origin gave out is not taken here (A2). */
export async function bearer(request: Request, db: D1Database, audience: string | null = null): Promise<{ person: string; app: string; scopes: Scope[] } | null> {
  const t = (request.headers.get('authorization') ?? '').match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!t) return null;
  const r = await db.prepare("SELECT t.person_id, t.app_id, t.scope FROM app_tokens t WHERE t.hash = ? AND t.kind = 'access' AND t.expires_at > ? AND (t.audience IS NULL OR ? IS NULL OR t.audience = ?) AND NOT EXISTS (SELECT 1 FROM app_paused p WHERE p.person_id = t.person_id AND p.app_id = t.app_id)").bind(await sha(t), Date.now(), audience, audience).first<{ person_id: string; app_id: string; scope: string | null }>();
  return r && { person: r.person_id, app: r.app_id, scopes: r.scope === null ? [...BEFORE] : SCOPES.filter((x) => r.scope!.split(' ').includes(x)) };
}

/**
 * Whether an app may still act for a person with no key in hand, as an upload's put_url does (src/connector/uploads.ts).
 * 'may': it holds a key of theirs that is neither spent nor past its time, it is not switched off, and a key lets it do one
 * of `need` (none: anything it is connected for). 'gone': it holds no such key at all, as once the person disconnected it
 * or left tiffin. 'off': it is switched off, or allowed less than `need`; both the person can undo.
 */
export async function appMay(db: D1Database, person: string, app: string, need: readonly Scope[], now = Date.now()): Promise<'may' | 'off' | 'gone'> {
  const rows = (await db.prepare('SELECT t.scope AS scope, EXISTS (SELECT 1 FROM app_paused p WHERE p.person_id = t.person_id AND p.app_id = t.app_id) AS off FROM app_tokens t WHERE t.person_id = ? AND t.app_id = ? AND t.used_at IS NULL AND t.expires_at > ?').bind(person, app, now).all<{ scope: string | null; off: number }>()).results ?? [];
  if (!rows.length) return 'gone';
  return rows.some((r) => !r.off && (r.scope === null || !need.length || need.some((x) => r.scope!.split(' ').includes(x)))) ? 'may' : 'off';
}

/** An app that waits comes again within a minute (wait.ts); one that has not is not said to hear. */
export const WAITS_MS = 90_000;
/** The apps a person has connected, each name once (an app that registers again is the same app), whether it can still renew its access and is switched on, and what they allowed it (`may`; it always reads their tiffins). */
export async function connected(db: D1Database, person: string): Promise<{ name: string; live: boolean; on: boolean; linked: boolean; may: Scope[]; /** What they say in tiffin reaches it as they say it (events.ts, wait.ts), or can: it has read that tiffin has events. */ hears?: 'on' | 'can'; /** When it last came and called, a key renewed by itself aside (doctor.ts). */ at?: number }[]> {
  const now = Date.now();
  const rows = (await db.prepare("SELECT a.name AS name, MAX(CASE WHEN t.kind = 'refresh' AND t.used_at IS NULL AND t.expires_at > ? THEN 1 ELSE 0 END) AS live, MIN(CASE WHEN p.app_id IS NULL THEN 1 ELSE 0 END) AS awake, GROUP_CONCAT(CASE WHEN t.used_at IS NULL AND t.expires_at > ? THEN COALESCE(t.scope, 'tiffins') END, ' ') AS scope, MAX(EXISTS (SELECT 1 FROM event_subs s WHERE s.person_id = t.person_id AND s.app_id = t.app_id AND s.missed = 0 AND s.checked_at > 0 AND (s.until IS NULL OR s.until > ?)) OR EXISTS (SELECT 1 FROM ask_waits w WHERE w.person_id = t.person_id AND w.app_id = t.app_id AND w.seen_at > ?)) AS hears, MAX(EXISTS (SELECT 1 FROM app_steps e WHERE e.person_id = t.person_id AND e.app_id = t.app_id AND e.step = 'events')) AS can, MAX((SELECT MAX(c.at) FROM app_steps c WHERE c.person_id = t.person_id AND c.app_id = t.app_id AND c.step IN ('allowed', 'hello', 'list', 'done', 'bad'))) AS at FROM app_tokens t JOIN apps a ON a.id = t.app_id LEFT JOIN app_paused p ON p.person_id = t.person_id AND p.app_id = t.app_id WHERE t.person_id = ? GROUP BY a.name ORDER BY a.name").bind(now, now, now, now - WAITS_MS, person).all<{ name: string; live: number; awake: number; scope: string | null; hears: number; can: number; at: number | null }>()).results;
  // Switched off, an app is no longer connected as far as the apps' dial is concerned; it is still `linked`, so its row in
  // AI apps stays, with its switch off, until the person disconnects it (Connections.tsx AppRow).
  return rows.map((r) => ({ name: r.name, live: r.live === 1 && r.awake === 1, on: r.awake === 1, linked: r.live === 1, may: SCOPES.filter((x) => holds(r.scope?.split(' ') ?? [], x)), ...(r.live === 1 && r.awake === 1 && (r.hears || r.can) ? { hears: r.hears ? 'on' as const : 'can' as const } : {}), ...(r.at ? { at: r.at } : {}) }));
}

/**
 * A person switches a connected app off or on, or disconnects it (red-team review 12-21: until now nothing wrote
 * app_paused, and an app's 90-day refresh token could only be ended by deleting the account). An app is named as the
 * person sees it, by its name, which may cover several registrations of the same app; only their own tokens are touched.
 * Switched off, its access is refused at once (bearer) and kept; disconnected, every token it holds for them is deleted.
 */
export async function switchApp(db: D1Database, person: string, name: string, act: 'off' | 'on' | 'disconnect'): Promise<boolean> {
  const ids = ((await db.prepare('SELECT DISTINCT t.app_id AS id FROM app_tokens t JOIN apps a ON a.id = t.app_id WHERE t.person_id = ? AND a.name = ?').bind(person, name).all<{ id: string }>()).results ?? []).map((r) => r.id);
  if (!ids.length) return false;
  for (const id of ids) await switchOne(db, person, id, act);
  return true;
}
/** One registration of theirs, whatever others share its name (the doctor's, src/connector/doctor.ts). */
export async function switchOne(db: D1Database, person: string, id: string, act: 'off' | 'on' | 'disconnect'): Promise<void> {
  if (act === 'on') await db.prepare('DELETE FROM app_paused WHERE person_id = ? AND app_id = ?').bind(person, id).run();
  else if (act === 'off') await db.prepare('INSERT OR IGNORE INTO app_paused (person_id, app_id) VALUES (?, ?)').bind(person, id).run();
  else await db.batch([db.prepare('DELETE FROM app_tokens WHERE person_id = ? AND app_id = ?').bind(person, id), db.prepare('DELETE FROM app_paused WHERE person_id = ? AND app_id = ?').bind(person, id), db.prepare('DELETE FROM app_steps WHERE person_id = ? AND app_id = ?').bind(person, id), db.prepare('DELETE FROM event_subs WHERE person_id = ? AND app_id = ?').bind(person, id), db.prepare('DELETE FROM ask_waits WHERE person_id = ? AND app_id = ?').bind(person, id)]);
}

/**
 * What a connected app was refused, allowed after the fact by the person (doctor.ts): added to the keys it holds here, so
 * its next call goes through with nothing to reconnect. A key of before the scopes holds what there was already: it is written
 * out only to add what came after.
 */
export async function allowMore(db: D1Database, person: string, app: string, scopes: Scope[], audience: string): Promise<void> {
  if (!scopes.length) return;
  if (scopes.some((x) => !BEFORE.includes(x))) await db.prepare('UPDATE app_tokens SET scope = ? WHERE person_id = ? AND app_id = ? AND scope IS NULL AND used_at IS NULL AND (audience IS NULL OR audience = ?)').bind(BEFORE.join(' '), person, app, audience).run();
  await db.batch(scopes.map((x) => db.prepare("UPDATE app_tokens SET scope = TRIM(scope || ' ' || ?1) WHERE person_id = ?2 AND app_id = ?3 AND scope IS NOT NULL AND used_at IS NULL AND (audience IS NULL OR audience = ?4) AND ' ' || scope || ' ' NOT LIKE '% ' || ?1 || ' %'").bind(x, person, app, audience)));
  await audit(db, { actor: person, action: 'oauth.scope_added', target: app, after: { scopes } });
}
