import { countryOf, oldEnough, type Born } from './age.js';
import { bake, cookieOf, sessionHash } from './cookie.js';
import { AuthFailure, authorizeUrl, challengeOf, exchangeCode, randomId, verifyIdToken, type GoogleClaims } from './google.js';
import { drop, held, hold, take } from './held.js';
import { invitePage } from '../connector/consent.js';
import { audit } from '../admin/audit.js';
import { visitsOn } from '../carried/visit.js';
import { byItselfOn, onlyMe } from '../page/byitself.js';
import { changesWait } from '../page/confirm.js';
import { spinsBy } from '../page/door.js';
import { isTwin, siblingsOf, TEST_DOMAIN, testLoginOn } from '../gate.js';

/*
 * How a person comes in, ported from Campsite (worker/auth.ts, age.ts, about.ts; owner 12-07) onto D1:
 *   Google first; for someone new, nothing is kept of Google's answer but who it was, on this device for ten minutes,
 *   while they give their birth date and agree to the Terms and the Privacy Policy. Only then is the account made and
 *   signed in. Someone too young is not asked again for a year, and nothing of them is kept.
 * A sign-in's token lives only in its HttpOnly cookie; the database keeps its SHA-256. It goes on as it is used, a year at most. On staging, behind the gate, a
 * test sign-in stands in for Google so the whole way in can be walked without a Google account.
 * One twin hands a person on to the other with a code good once, for a minute, on that origin alone: the session cookie
 * stays each host's own, for a cookie of tiffin.club's would reach production too (owner 2026-12-22).
 */
export interface AccountEnv { DB?: D1Database; LOUNGE_BY_ITSELF?: string; VISITS?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; APP_ORIGIN?: string; STAGING_PASS?: string; TEST_KEY?: string; /** The page turn for someone who never chose one, from /admin (src/admin/settings.ts). */ HOUSE_TURN?: string; /** 'hermes' on hermes.tiffin.club, the agent version (wrangler.toml); none on staging. */ PLACE?: string; /** Who may always sign in to a twin with Google: addresses, comma-separated, a Worker secret set by hand (review 12-21, C1). Empty: anyone, as before. Others ask and are approved (invites). */ TWIN_PEOPLE?: string }
/** `name` is the one shown (their own, else Google's); `googleName` is Google's; `picture` is '' when none is shown. */
export interface Person { id: string; email: string; name: string; googleName: string; picture: string; topics: string[] }

const DEV = 'tf_dev';
export const SESS = 'tf_sess';
/** A sign-in lasts so long from when it was last used, moved on once a day at most, and never longer than the last from when it was made. */
const SESSION_S = 30 * 86_400, MOVED_S = 86_400, SESSION_MOST_S = 365 * 86_400;
const JOIN_S = 600, OAUTH_S = 600, AGE_OK_S = 30 * 86_400, AGE_NO_S = 365 * 86_400;
export const TOPICS = ['sports', 'music', 'film', 'games', 'tech', 'science', 'food', 'travel', 'style', 'art', 'money', 'news'] as const;

export { bake, cookieOf, sessionHash };
const hash = (token: string): Promise<string> => sessionHash(token);
const json = (body: unknown, status = 200, cookies: string[] = []): Response => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
};
const back = (env: AccountEnv, query: string, cookies: string[] = []): Response => {
  const h = new Headers({ location: `${env.APP_ORIGIN ?? ''}/?${query}`, 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
};
const googleOn = (env: AccountEnv): boolean => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const redirectUri = (env: AccountEnv): string => (env.APP_ORIGIN ?? '') + '/auth/google/callback';

/** This browser's device id, and the cookie that sets it when it had none. */
export function deviceCookie(request: Request): { device: string; set: string[] } {
  const had = cookieOf(request, DEV);
  if (had) return { device: had, set: [] };
  const device = randomId(18);
  return { device, set: [bake(DEV, device, 365 * 86_400)] };
}

/*
 * Where someone goes once they are in, when they started signing in on the way somewhere (an AI app asking to connect,
 * src/connector/oauth.ts): held for their device, taken once. Only an address on this origin.
 */
// A phone pairing a TV (web/src/tv/PairPage.tsx) signs in on the way and comes back to the code it scanned: /tv/pair?c=XXXX.
const TV_THEN = /^\/tv\/pair\?c=\d{4}$/;
const THEN = { test: (t: string): boolean => t === '/mcp/doctor' || /^\/oauth\/authorize\?ask=[A-Za-z0-9_-]+$/.test(t) || /^\/in\/[A-Za-z0-9_-]{22}$/.test(t) || PAGE_THEN.test(t) || PROJECT_THEN.test(t) || TV_THEN.test(t) };
const thenOf = async (db: D1Database, device: string): Promise<string | null> => {
  const t = await take<string>(db, 'then:' + device);
  return t && THEN.test(t) ? t : null;
};
/**
 * A page's own address asked for on the way in (owner 12-18): the maker of a private page, opening its link where tiffin
 * has no session, signs in once and lands on that page. Only /?p=<page id> is kept; who may see it is still the page's (link.ts).
 * `&mine=1` (owner 12-18): Save tapped signed out; the app saves it once they land (web/src/fork.ts bringing). `&k=`: the key of
 * the link it was opened by (src/page/link.ts), so a page sent by its link is saved by that link.
 */
const THEN_S = 900;
const PAGE_THEN = /^\/\?p=(?:pg_[a-z0-9]{12,32}|t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?)(?:&mine=1|&like=1)?(?:&k=[0-9a-z]{1,12}\.[A-Za-z0-9_-]{43})?$/;
/** An open source project's own page (web/src/Library.tsx), by its owner and name on GitHub. */
const PROJECT_THEN = /^\/\?of=[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
const holdThen = async (db: D1Database, device: string, then: string | null): Promise<void> => {
  if (then && (PAGE_THEN.test(then) || PROJECT_THEN.test(then) || TV_THEN.test(then))) await hold(db, 'then:' + device, then, THEN_S);
};

/**
 * Someone with one Google account is signed in with no list to choose from (owner 2026-12-25). After signing out, a sign-in
 * that did not finish, or an account not let in, the next one from this browser shows the list: they may want another.
 */
const chooseNext = (db: D1Database, device: string): Promise<void> => hold(db, 'choose:' + device, true, SESSION_S);

/**
 * A sign-in on the way somewhere that does not finish comes back there, saying why (a page, owner 12-18; an AI app's request
 * or the doctor, 12-24), never to the app's front. The address is left held, for a second try.
 */
const unfinished = async (db: D1Database, env: AccountEnv, device: string | null, query: string): Promise<Response> => {
  if (device) await chooseNext(db, device);
  const then = device ? await held<string>(db, 'then:' + device) : null;
  return then && THEN.test(then) ? new Response(null, { status: 302, headers: { location: `${env.APP_ORIGIN ?? ''}${then}${then.includes('?') ? '&' : '?'}${query}`, 'cache-control': 'no-store' } }) : back(env, query);
};

/** A sign-in as it is kept, and whose it is. */
interface Session { person: Person; hash: string; until: number; began: number }
async function sessionOf(request: Request, db: D1Database, now: number): Promise<Session | null> {
  const token = cookieOf(request, SESS);
  if (!token) return null;
  const kept = await hash(token);
  const row = await db.prepare('SELECT p.id, p.email, p.name, p.picture, p.about, p.shown_name, p.photo, s.expires_at, s.began_at FROM sessions s JOIN people p ON p.id = s.person_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(kept, now).first<{ id: string; email: string; name: string; picture: string; about: string | null; shown_name: string | null; photo: string | null; expires_at: number; began_at: number | null }>();
  if (!row) return null;
  const about = row.about ? JSON.parse(row.about) as { topics?: string[] } : {};
  const picture = row.photo === 'none' ? '' : row.photo ? '/photo/' + row.photo : row.picture;
  return { person: { id: row.id, email: row.email, name: row.shown_name || row.name, googleName: row.name, picture, topics: about.topics ?? [] }, hash: kept, until: row.expires_at, began: row.began_at ?? row.expires_at - SESSION_S * 1000 };
}
/** The person signed in on this request, if any. */
export const personOf = async (request: Request, db: D1Database, now = Date.now()): Promise<Person | null> => (await sessionOf(request, db, now))?.person ?? null;

/**
 * Someone who keeps coming back stays signed in: their sign-in is moved on, and the cookie with it, under the same token (a new one would sign
 * out whatever else this browser has open and asking). Only a session still kept moves: signed out or erased meanwhile, it stays gone.
 */
async function goesOn(request: Request, db: D1Database, s: Session, now: number): Promise<string[]> {
  const until = Math.min(now + SESSION_S * 1000, s.began + SESSION_MOST_S * 1000);
  if (until - s.until < MOVED_S * 1000) return [];
  const moved = await db.prepare('UPDATE sessions SET expires_at = ?, began_at = ? WHERE token_hash = ? AND expires_at = ? RETURNING expires_at').bind(until, s.began, s.hash, s.until).first().catch(() => null);
  return moved ? [bake(SESS, cookieOf(request, SESS)!, Math.floor((until - now) / 1000))] : [];
}

async function signIn(db: D1Database, personId: string, now = Date.now()): Promise<string> {
  const token = randomId(32);
  await db.prepare('INSERT INTO sessions (token_hash, person_id, expires_at, began_at) VALUES (?, ?, ?, ?)').bind(await hash(token), personId, now + SESSION_S * 1000, now).run();
  return bake(SESS, token, SESSION_S);
}

type Age = 'ok' | 'no' | null;
const ageOf = async (db: D1Database, device: string): Promise<Age> => (await held<Age>(db, 'age:' + device)) ?? null;
/** A person handed from one twin to the other; its code is kept only as its SHA-256. */
interface Handoff { person: string; from: string; to: string }
const HANDOFF_S = 60, HANDOFFS_A_MINUTE = 10;
/** A handoff code is randomId(24), base64url: anything else of another shape opens nothing and is never hashed or looked up. */
const HANDOFF_CODE = /^[A-Za-z0-9_-]{24,}$/;
interface Pending { verifier: string; nonce: string; device: string }
/** Someone Google verified whom a twin does not let in yet, held for this device while they ask: with the ask form's own token. */
interface Asking { email: string; name: string; csrf: string }
/** Asks waiting for the owner at once; past it a new one is not kept. */
const ASK_S = 3600, ASKS_WAITING = 200;
type Answer = 'asked' | 'approved' | 'rejected';
/** What this browser's account was told, once Google has said whose it is; `state` null: it has not asked yet. */
async function askingOf(db: D1Database, device: string | null): Promise<(Asking & { state: Answer | null }) | null> {
  const asking = device ? await held<Asking>(db, 'invite:' + device) : null; if (!asking) return null;
  return { ...asking, state: (await db.prepare('SELECT state FROM invites WHERE email = ?').bind(asking.email).first<{ state: Answer }>())?.state ?? null };
}
/** Asks once: an address that has asked stays as it was answered. This browser goes on knowing it, for as long as it would be signed in. */
async function askIn(db: D1Database, device: string, { email, name, csrf }: Asking): Promise<void> {
  await db.prepare("INSERT INTO invites (email, name, asked_at, state) SELECT ?, ?, ?, 'asked' WHERE (SELECT COUNT(*) FROM invites WHERE state = 'asked') < ? ON CONFLICT (email) DO NOTHING")
    .bind(email, name, Date.now(), ASKS_WAITING).run();
  await hold(db, 'invite:' + device, { email, name, csrf } satisfies Asking, SESSION_S);
}

/** Answers the sign-in and account routes; null for anything else. */
export async function account(request: Request, env: AccountEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  if (!/^\/(auth\/(google\/(start|callback)|test|logout|handoff|invite)|api\/(me|age|join|invite|about|auth\/handoff))$/.test(path)) return null;
  const db = env.DB;
  if (!db) return json({ error: 'NOT_HERE' }, 404);
  // A write must come from the app itself: a custom header a form on another site cannot send.
  // The ask form is a plain page's, with no script to set one: it carries its own token.
  if (request.method === 'POST' && path !== '/auth/invite' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const had = cookieOf(request, DEV);
  const device = had ?? randomId(18);
  const minted = had ? [] : [bake(DEV, device, 365 * 86_400)];

  if (path === '/api/me' && request.method === 'GET') {
    // The app waits for this before anything else, so it goes in two rounds: who it is, and then all that is said of them at once.
    // A browser with no device yet has nothing kept under it, and one with no session is asked about as somebody signed out from the first.
    const now = Date.now(), out = async (): Promise<[GoogleClaims | null, Awaited<ReturnType<typeof askingOf>>]> => (had ? Promise.all([held<GoogleClaims>(db, 'join:' + had), isTwin(env) ? askingOf(db, had) : null]) : [null, null]);
    const [session, age, early] = await Promise.all([sessionOf(request, db, now), had ? ageOf(db, had) : null, cookieOf(request, SESS) ? null : out()]), person = session?.person ?? null;
    const [more, stays, spins, waits, moved] = session && person ? await Promise.all([
      db.prepare('SELECT turn, agent_at FROM people WHERE id = ?').bind(person.id).first<{ turn: string | null; agent_at: number | null }>(),
      byItselfOn(env) ? onlyMe(db, person.id) : null, spinsBy(db, person.id), changesWait(db, person.id), goesOn(request, db, session, now),
    ]) : [null, null, null, null, []];
    const [joining, asked] = person ? [null, null] : early ?? await out(), asking = joining ? null : asked;
    return json({
      person: person && { name: person.name, googleName: person.googleName, email: person.email, picture: person.picture, topics: person.topics,
        // How their pages turn (profile.ts /api/turn); null: never chosen on the account.
        turn: more?.turn ?? null },
      joining: joining && { name: joining.name, email: joining.email },
      // Not let in yet: whose account it is, and how their ask stands.
      ...(asking ? { asking: { email: asking.email, state: asking.state } } : {}),
      // Somebody with no account may have a version made here, by a line to an AI of theirs (src/carried/carried.ts).
      ...(!person && visitsOn(env) ? { visits: true } : {}),
      age, google: googleOn(env), test: testLoginOn(env), ...(env.HOUSE_TURN ? { houseTurn: env.HOUSE_TURN } : {}),
      // A new account brings an agent before it goes on (owner 2026-12-27, web/src/OneAgent.tsx); the test sign-in's does not.
      ...(more && more.agent_at === null && !person!.email.endsWith('@' + TEST_DOMAIN) ? { needsAgent: true } : {}),
      // The agent version (owner 2026-12-21): Hermes and what only agents use are shown where this is true.
      ...(env.PLACE === 'hermes' ? { agents: true } : {}),
      // Whether this person's works stay in Mine; there only where works go to the Lounge by themselves (src/page/byitself.ts).
      ...(person && byItselfOn(env) ? { onlyMe: stays! } : {}),
      // Whether their new works open to spin-offs in the Lounge (src/page/door.ts).
      ...(person ? { spins: spins! } : {}),
      // Whether a change an app sends to a work of theirs waits for their yes (src/page/confirm.ts).
      ...(person ? { changesWait: waits! } : {}),
    }, 200, [...minted, ...moved]);
  }

  // A twin's closed sign-in: asking to be let in. Only for the address Google just verified on this device.
  if (path === '/auth/invite' && isTwin(env)) {
    const asking = await askingOf(db, had);
    const again = new Response(null, { status: 303, headers: { location: `${env.APP_ORIGIN}/auth/invite`, 'cache-control': 'no-store' } });
    if (request.method === 'POST') {
      const form = await request.formData().catch(() => null);
      if (asking && form?.get('csrf') === asking.csrf) await askIn(db, had!, asking);
      return again;
    }
    return invitePage(asking, asking?.state ?? null, minted);
  }
  // The same ask, from the app.
  if (path === '/api/invite' && request.method === 'POST' && isTwin(env)) {
    const asking = await askingOf(db, had);
    if (!asking) return json({ error: 'SIGN_IN' }, 401);
    await askIn(db, had!, asking);
    return json({ asking: { email: asking.email, state: (await askingOf(db, had))?.state ?? null } });
  }

  if (path === '/auth/google/start' && request.method === 'GET') {
    if (!googleOn(env)) return back(env, 'auth_error=GOOGLE_OFF', minted);
    if ((await ageOf(db, device)) === 'no') return back(env, 'age=no', minted);
    await holdThen(db, device, url.searchParams.get('then'));
    const state = randomId(24), nonce = randomId(24), verifier = randomId(48);
    await hold(db, 'oauth:' + state, { verifier, nonce, device } satisfies Pending, OAUTH_S);
    const h = new Headers({ location: authorizeUrl({ clientId: env.GOOGLE_CLIENT_ID!, redirectUri: redirectUri(env), state, nonce, challenge: await challengeOf(verifier), choose: (await take(db, 'choose:' + device)) !== null }), 'cache-control': 'no-store' });
    for (const c of minted) h.append('set-cookie', c);
    return new Response(null, { status: 302, headers: h });
  }

  if (path === '/auth/google/callback' && request.method === 'GET') {
    if (!googleOn(env)) return json({ error: 'NOT_HERE' }, 404);
    const saved = await take<Pending>(db, 'oauth:' + (url.searchParams.get('state') ?? ''));
    const failed = (query: string): Promise<Response> => unfinished(db, env, had, query);
    // Sign-in finishes only in the browser that started it: a callback link handed to someone else signs nobody in.
    if (!saved || saved.device !== had) return failed('auth_error=STATE_INVALID');
    if (url.searchParams.get('error')) return failed('auth_error=ACCESS_DENIED');
    try {
      const idToken = await exchangeCode({ clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, redirectUri: redirectUri(env), code: url.searchParams.get('code') ?? '', verifier: saved.verifier });
      const claims = await verifyIdToken(idToken, env.GOOGLE_CLIENT_ID!, saved.nonce);
      return await arrive(db, env, claims, saved.device);
    } catch (e) {
      const code = e instanceof AuthFailure ? e.code : 'INTERNAL';
      if (code === 'INTERNAL') console.error(JSON.stringify({ level: 'error', event: 'auth.google.failed', message: e instanceof Error ? e.message : 'unknown' }));
      return failed('auth_error=' + code);
    }
  }

  if (path === '/auth/test' && request.method === 'POST') {
    if (!testLoginOn(env, request.headers.get('x-test-key') ?? '')) return json({ error: 'NOT_HERE' }, 404);
    await holdThen(db, device, url.searchParams.get('then'));
    const sub = 'test-' + randomId(6);
    await hold(db, 'join:' + device, { sub, email: `${sub}@${TEST_DOMAIN}`, name: 'Test Person', picture: '' } satisfies GoogleClaims, JOIN_S);
    return json({ ok: true }, 200, minted);
  }

  if (path === '/api/age' && request.method === 'POST') {
    if (!(await held(db, 'join:' + device))) return json({ error: 'NO_JOIN' }, 409);
    if ((await ageOf(db, device)) === 'no') return json({ ok: false });
    const b = await request.json().catch(() => null) as Born | null;
    const ok = Boolean(b) && oldEnough({ year: Number(b!.year), ...(b!.month && b!.day ? { month: Number(b!.month), day: Number(b!.day) } : {}) }, countryOf(request));
    await hold(db, 'age:' + device, ok ? 'ok' : 'no', ok ? AGE_OK_S : AGE_NO_S);
    // Too young: Google's answer is dropped too, so nothing of them is kept.
    if (!ok) await drop(db, 'join:' + device);
    return json({ ok });
  }

  if (path === '/api/join' && request.method === 'POST') {
    // The birth date is theirs to skip; one that showed them too young still keeps them out.
    if ((await ageOf(db, device)) === 'no') return json({ error: 'NO_AGE' }, 409);
    const claims = await take<GoogleClaims>(db, 'join:' + device);
    if (!claims) return json({ error: 'NO_JOIN' }, 409);
    const b = await request.json().catch(() => ({})) as { personal?: unknown };
    const id = 'g_' + claims.sub, now = Date.now();
    await db.prepare('INSERT INTO people (id, email, name, picture, created_at, agreed_at, personal, changes_wait) VALUES (?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture, agreed_at = excluded.agreed_at, personal = excluded.personal')
      .bind(id, claims.email, claims.name, claims.picture, now, now, b.personal === true ? 1 : 0).run();
    const then = await thenOf(db, device);
    return json({ ok: true, ...(then ? { then } : {}) }, 200, [await signIn(db, id)]);
  }

  if (path === '/api/about' && request.method === 'POST') {
    const person = await personOf(request, db);
    if (!person) return json({ error: 'SIGN_IN' }, 401);
    const b = await request.json().catch(() => ({})) as { topics?: unknown };
    const topics = Array.isArray(b.topics) ? [...new Set(b.topics.filter((t): t is string => (TOPICS as readonly string[]).includes(t as string)))] : [];
    // Telling topics is the opt-in to pages shaped by them: told, it is on; told nothing, it is off.
    await db.prepare('UPDATE people SET about = ?, personal = ? WHERE id = ?').bind(JSON.stringify({ topics }), topics.length ? 1 : 0, person.id).run();
    return json({ ok: true, topics });
  }

  if (path === '/api/auth/handoff' && request.method === 'POST' && isTwin(env)) {
    const person = await personOf(request, db);
    if (!person) return json({ error: 'SIGN_IN' }, 401);
    const to = ((await request.json().catch(() => null)) as { to?: unknown } | null)?.to;
    if (typeof to !== 'string' || !siblingsOf(env).includes(to)) return json({ error: 'NOT_SIBLING' }, 403);
    if (!(await letsIn(db, env, person.email))) return json({ error: 'NOT_INVITED' }, 403);
    const now = new Date().toISOString();
    const n = (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(`xauth:${person.id}:${now.slice(11, 16)}`, now.slice(0, 10)).first<{ n: number }>())?.n ?? 0;
    if (n > HANDOFFS_A_MINUTE) return json({ error: 'TOO_MANY' }, 429);
    const code = randomId(24);
    await hold(db, 'xauth:' + await hash(code), { person: person.id, from: env.APP_ORIGIN!, to } satisfies Handoff, HANDOFF_S);
    await audit(db, { actor: person.id, action: 'auth.handoff', target: to, place: env.APP_ORIGIN! });
    return json({ url: `${to}/auth/handoff?code=${code}`, expires_in: HANDOFF_S });
  }
  if (path === '/auth/handoff' && request.method === 'GET' && isTwin(env)) {
    // Only where a person is brought by a twin: a link on some other site, made with its maker's own code, signs nobody in as them.
    if (request.headers.get('sec-fetch-site') === 'cross-site') return back(env, 'auth_error=HANDOFF');
    const code = url.searchParams.get('code') ?? '';
    const rec = HANDOFF_CODE.test(code) ? await take<Handoff>(db, 'xauth:' + await hash(code)) : null;
    const known = rec && rec.to === env.APP_ORIGIN ? await db.prepare('SELECT id, email FROM people WHERE id = ?').bind(rec.person).first<{ id: string; email: string }>() : null;
    if (!known || !(await letsIn(db, env, known.email))) return back(env, 'auth_error=HANDOFF');
    return back(env, 'auth=ok', [await signIn(db, known.id)]);
  }

  if (path === '/auth/logout' && request.method === 'POST') {
    const token = cookieOf(request, SESS);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hash(token)).run();
    if (had) await chooseNext(db, had);
    return json({ ok: true }, 200, [bake(SESS, '', 0)]);
  }
  return json({ error: 'NOT_FOUND' }, 404);
}

/** Whether TWIN_PEOPLE lets this address sign in to a twin: anyone while it is empty; else one on it. Production lets anyone. */
export function twinLets(env: AccountEnv, email: string): boolean {
  if (!isTwin(env)) return true;
  const who = (env.TWIN_PEOPLE ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return !who.length || who.includes(email.trim().toLowerCase());
}

/** Whether this address may sign in: TWIN_PEOPLE's, always; else one who asked and was let in (`invites`). */
export async function letsIn(db: D1Database, env: AccountEnv, email: string): Promise<boolean> {
  return twinLets(env, email) || Boolean(await db.prepare("SELECT 1 FROM invites WHERE email = ? AND state = 'approved'").bind(email.trim().toLowerCase()).first());
}

/** Back from Google: someone who already joined is signed in; someone new is held on this device until they answer. */
async function arrive(db: D1Database, env: AccountEnv, claims: GoogleClaims, device: string): Promise<Response> {
  // Who signs in to a twin is the owner's list, or asked and was let in.
  if (!(await letsIn(db, env, claims.email))) {
    // Where they were going stays held (then:), so once approved the same way in lands there.
    await chooseNext(db, device);
    const asked = await db.prepare('SELECT 1 FROM invites WHERE email = ?').bind(claims.email).first();
    await hold(db, 'invite:' + device, { email: claims.email, name: claims.name, csrf: randomId(24) } satisfies Asking, asked ? SESSION_S : ASK_S);
    return new Response(null, { status: 302, headers: { location: `${env.APP_ORIGIN ?? ''}/?auth=ask`, 'cache-control': 'no-store' } });
  }
  await drop(db, 'invite:' + device);
  const id = 'g_' + claims.sub;
  const known = await db.prepare('SELECT id FROM people WHERE id = ?').bind(id).first();
  if (known) {
    await db.prepare('UPDATE people SET email = ?, name = ?, picture = ? WHERE id = ?').bind(claims.email, claims.name, claims.picture, id).run();
    const cookie = await signIn(db, id), then = await thenOf(db, device);
    if (then) return new Response(null, { status: 302, headers: { location: (env.APP_ORIGIN ?? '') + then, 'cache-control': 'no-store', 'set-cookie': cookie } });
    return back(env, 'auth=ok', [cookie]);
  }
  await hold(db, 'join:' + device, claims, JOIN_S);
  return back(env, 'join=1');
}
