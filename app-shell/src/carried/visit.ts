/*
 * A visit: somebody with no account who said to an AI of theirs what they would change (carried.ts). They are a row of `people` with
 * no sign-in, known to one browser by a cookie. What comes of it plays in that browser alone: it has no link, is in no list and is told
 * to nobody. Signed in there and kept by one press it is theirs, as if they had made it signed in. Not kept, nothing of it is left.
 * A work an AI made with no line (open.ts) is a visit too, held by a key in the address its person is given (`keep.…`) in the place of a cookie.
 * On only where the place says so (VISITS, wrangler.toml). How it is kept, and how it ends: keeps.ts.
 */
import { bake, cookieOf, sessionHash } from '../account/cookie.js';
import { b64url, randomId } from '../account/google.js';
import { held, hold } from '../account/held.js';
import { linkKey, type LinkEnv } from '../page/link.js';
import { same } from '../safety/same.js';

/** `__Host-`: no other host of ours can hand this one a visit. */
const COOKIE = '__Host-tf_visit';
export const VISIT_S = 7 * 86_400;
export const visitsOn = (env: { VISITS?: string }): boolean => env.VISITS === 'on';
export const isVisit = (person: string): boolean => person.startsWith('v_');
/** Of pages `p`: the clock takes no picture of a draft and plays none, until it is kept. */
export const NO_DRAFT = "p.made_by NOT GLOB 'v_*'";
export const visitCookie = (token: string, seconds: number): string => bake(COOKIE, token, seconds);
export const visitKey = async (request: Request): Promise<string | null> => { const t = cookieOf(request, COOKIE); return t ? 'visit:' + await sessionHash(t) : null; };

export const visitOf = async (request: Request, db: D1Database, now = Date.now()): Promise<string | null> => { const k = await visitKey(request); return k ? held<string>(db, k, now) : null; };
/** A new visit, or the one this browser has, for seven days from now; and the cookie that says so. */
export async function visits(request: Request, db: D1Database, was: string | null): Promise<{ person: string; cookie: string }> {
  const token = was && cookieOf(request, COOKIE);
  if (was && token) { await hold(db, 'visit:' + await sessionHash(token), was, VISIT_S); return { person: was, cookie: visitCookie(token, VISIT_S) }; }
  const v = await newVisit(db); return { person: v.person, cookie: visitCookie(v.token, VISIT_S) };
}
/** Somebody new with no account, and the token that holds what they make. */
export async function newVisit(db: D1Database, token = randomId(32)): Promise<{ person: string; token: string }> {
  const person = 'v_' + randomId(12);
  // only_me: nothing of a visit goes to the Lounge. agent_at: they are asked for no agent.
  await db.prepare("INSERT INTO people (id, email, name, picture, created_at, only_me, agent_at) VALUES (?1, ?1 || '@visit.invalid', '', '', ?2, 1, ?2)").bind(person, Date.now()).run();
  await hold(db, 'visit:' + await sessionHash(token), person, VISIT_S);
  return { person, token };
}
/** Something of theirs came: seven days from now again. */
export const renews = async (db: D1Database, person: string): Promise<void> => { await db.prepare("UPDATE held SET expires_at = ?1 WHERE key LIKE 'visit:%' AND value = json_quote(?2)").bind(Date.now() + VISIT_S * 1000, person).run(); };

/** The key in the address of a work made with no line: whoever has it may see the work in the app, and keep it. It sends nothing, and no frame is given it. */
export const keepKey = (token: string): string => 'keep.' + token;
/** The token of a work made with no line, by the code it is sent with: whoever may send its next version is told, each time, where it is kept. */
export const tokenOf = async (code: string): Promise<string> => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('keep ' + code))));
export const keepAt = async (origin: string, page: string, code: string): Promise<string> => `${origin}/?p=${page}&k=${keepKey(await tokenOf(code))}`;
export const keptBy = async (k: unknown): Promise<string | null> => { const m = /^keep\.([A-Za-z0-9_-]{43})$/.exec(typeof k === 'string' ? k : ''); return m ? 'visit:' + await sessionHash(m[1]!) : null; };
/** Whether a draft is what this browser's visit made, or what the key opens. Any other page is answered with no look at either. */
export async function madeHere(request: Request, db: D1Database, page: { made_by: string }, k: string | null): Promise<boolean> {
  if (!isVisit(page.made_by)) return false;
  const by = await keptBy(k); return (by !== null && await held<string>(db, by) === page.made_by) || await visitOf(request, db) === page.made_by;
}
type Row = { id: string; made_by: string; link_gen: number };
/** What a draft's frame is asked for by: the key of the link it will have once it is kept. Till then it plays the frame, and opens nothing in the app. */
export const draftKey = (env: LinkEnv, page: Row): Promise<string | null> => (isVisit(page.made_by) ? linkKey(env, page.id, Math.abs(page.link_gen)) : Promise.resolve(null));
export async function framesDraft(env: LinkEnv, page: Row, k: string | null): Promise<boolean> { const key = k && await draftKey(env, page); return Boolean(key) && same(k!, key!); }
