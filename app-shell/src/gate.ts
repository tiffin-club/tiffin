/*
 * Staging runs open, as production does: a person starts with Google sign-in in the app, never at a phrase door
 * (owner 12-09). Only search engines are kept out of the twin, by a noindex on every answer from an origin that is
 * not production.
 *
 * STAGING_PASS no longer opens anything; set, it marks a twin where the test sign-in may run. The test sign-in exists
 * only where Google sign-in is not set up (a local run), never on the production origin.
 */
export interface GateEnv { STAGING_PASS?: string; APP_ORIGIN?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string }

const PRODUCTION = 'https://app.tiffin.club';

/** Where the test sign-in's people live: no real person's address is ever at it. */
export const TEST_DOMAIN = 'staging.tiffin.club';

/** The answer as it goes out: on a twin, marked so search engines leave it alone. */
export function twin(r: Response, env: GateEnv): Response {
  if (!env.APP_ORIGIN || env.APP_ORIGIN === PRODUCTION) return r;
  const out = new Response(r.body, r);
  out.headers.set('x-robots-tag', 'noindex');
  return out;
}

export const testLoginOn = (env: GateEnv): boolean =>
  Boolean(env.STAGING_PASS) && !(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) && env.APP_ORIGIN !== PRODUCTION;
