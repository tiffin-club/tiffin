/*
 * Staging runs open, as production does: a person starts with Google sign-in in the app, never at a phrase door
 *. Only search engines are kept out of the twin, by a noindex on every answer from an origin that is
 * not production.
 *
 * STAGING_PASS no longer opens anything; set, it marks a twin where the test sign-in may run. The test sign-in exists
 * only where Google sign-in is not set up (a local run), never on the production origin.
 *
 * TEST_KEY: a twin with Google set up also opens it, to a request that carries the key in x-test-key, so a
 * session can check signed-in screens on staging and Hermes itself. It is set on the Worker by hand, never in git; each
 * sign-in is a new test person at TEST_DOMAIN, never anyone's account.
 */
export interface GateEnv { TEST_KEY?: string; STAGING_PASS?: string; APP_ORIGIN?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; /** The twins, by origin, comma apart (wrangler.toml, the twins' alone); production sets none. */ TWIN_SIBLINGS?: string }

const PRODUCTION = 'https://app.tiffin.club';

/** Where the test sign-in's people live: no real person's address is ever at it. */
export const TEST_DOMAIN = 'staging.tiffin.club';

/** Whether this is production, app.tiffin.club. */
export const isProduction = (env: { APP_ORIGIN?: string }): boolean => env.APP_ORIGIN === PRODUCTION;
/** Whether this is a twin: an origin set at all, and not production's. */
export const isTwin = (env: GateEnv): boolean => Boolean(env.APP_ORIGIN) && env.APP_ORIGIN !== PRODUCTION;

/** The other twins this one is told of: whose app may ask its API (src/page/twin-cors.ts), and where a person may be handed on (src/account/auth.ts). Production has none, and is nobody's. */
export const siblingsOf = (env: GateEnv): string[] => (isTwin(env) ? (env.TWIN_SIBLINGS ?? '').split(',').map((x) => x.trim()).filter((x) => /^https:\/\/[a-z0-9.-]+$/.test(x) && x !== env.APP_ORIGIN && x !== PRODUCTION) : []);

/** The answer as it goes out: on a twin, marked so search engines leave it alone. */
export function twin(r: Response, env: GateEnv): Response {
  if (!isTwin(env)) return r;
  const out = new Response(r.body, r);
  out.headers.set('x-robots-tag', 'noindex');
  return out;
}

const KEY_MIN = 32;

/** Compared in time that does not depend on where the two first differ. */
function same(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

export const testLoginOn = (env: GateEnv, key = ''): boolean => {
  if (env.APP_ORIGIN === PRODUCTION) return false;
  if (env.TEST_KEY && env.TEST_KEY.length >= KEY_MIN && key && same(key, env.TEST_KEY)) return true;
  return Boolean(env.STAGING_PASS) && !(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
};
