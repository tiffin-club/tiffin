/*
 * A visit: somebody with no account who said to an AI of theirs what they would change (carried.ts). They are a row of `people` with
 * no sign-in, known to one browser by a cookie. What comes of it plays in that browser alone: it has no link, is in no list and is told
 * to nobody. Signed in there and kept by one press it is theirs, as if they had made it signed in. Not kept, nothing of it is left.
 * On only where the place says so (VISITS, wrangler.toml). How it is kept, and how it ends: keeps.ts.
 */
import { bake, cookieOf, sessionHash } from '../account/cookie.js';
import { randomId } from '../account/google.js';
import { held, hold } from '../account/held.js';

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
  const person = was ?? 'v_' + randomId(12), token = (was && cookieOf(request, COOKIE)) || randomId(32);
  // only_me: nothing of a visit goes to the Lounge. agent_at: they are asked for no agent.
  if (!was) await db.prepare("INSERT INTO people (id, email, name, picture, created_at, only_me, agent_at) VALUES (?1, ?1 || '@visit.invalid', '', '', ?2, 1, ?2)").bind(person, Date.now()).run();
  await hold(db, 'visit:' + await sessionHash(token), person, VISIT_S);
  return { person, cookie: visitCookie(token, VISIT_S) };
}
/** Whether a page is what this browser's visit made. Any other page is answered with no look at the cookie. */
export const madeHere = async (request: Request, db: D1Database, page: { made_by: string }): Promise<boolean> => isVisit(page.made_by) && await visitOf(request, db) === page.made_by;
