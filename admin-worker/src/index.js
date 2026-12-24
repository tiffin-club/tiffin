/*
 * admin-worker, the owner's admin apart from the app: admin.tiffin.club.
 *
 * Three gates, none of which fails open:
 *   1. the Cloudflare Access JWT on every request (src/auth.js). ACCESS_AUD or ACCESS_TEAM_DOMAIN empty -> 503;
 *      no token -> 401; a token that does not verify for this team and application -> 403;
 *   2. the operator whitelist ADMIN_EMAILS (default ckiwon7@gmail.com,support@tiffin.club) -> 403 for anyone else;
 *   3. every change is POST with x-tiffin: 1 -> 403 without it, and each change writes audit_log (src/actions.js).
 *
 * It reads and turns staging's data: D1 tiffin-staging (the database staging.tiffin.club and hermes.tiffin.club run on)
 * and the tiffin-staging R2 bucket (appealed uploads' text). It deploys with no build step: plain modules.
 */
import { verifyAccess, adminEmailsOf } from './auth.js';
import { catalogOf, categoryCountsOf, summaryOf, reviewOf, knobsOf, beatOf, meterOf, invitesOf } from './data.js';
import { applyAct } from './actions.js';
import { PAGE, APP } from './ui.js';

const CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const SECURITY = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...SECURITY } });

/** Everything the page shows for its current filters. */
export async function stateOf(env, searchParams, actor, now = Date.now()) {
  const db = env.DB;
  if (!db) return { error: 'NO_DB' };
  const knobs = await knobsOf(env, now);
  const perDay = Number(knobs.find((k) => k.key === 'cside_day_seconds')?.value) || 0;
  const [catalog, summary, categories, review, beat, invites] = await Promise.all([
    catalogOf(db, Object.fromEntries(searchParams.entries())),
    summaryOf(db),
    categoryCountsOf(db),
    reviewOf(db, env.R2),
    beatOf(db, now),
    invitesOf(db),
  ]);
  const cside = perDay > 0 ? await meterOf(db, perDay, now).catch(() => null) : null;
  return { actor, admins: adminEmailsOf(env), now, release: env.RELEASE ?? null, beat, cside, knobs, review, invites, catalog: { ...catalog, summary, categories } };
}

/** The Worker's fetch, with `now` and `fetchFn` handed in so the tests can pin the clock and the JWKS. */
export async function handle(request, env, now = Date.now(), fetchFn = fetch) {
  // Gate 1: Cloudflare Access JWT, verified here (fails closed when the team domain or AUD is not set).
  const gate = await verifyAccess(request, env, now, fetchFn);
  if (!gate.ok) return json({ error: gate.code }, gate.status);

  // Gate 2: only the whitelisted operator addresses.
  const actor = gate.email;
  if (!adminEmailsOf(env).includes(actor)) return json({ error: 'NOT_ADMIN' }, 403);

  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const read = method === 'GET' || method === 'HEAD';

  // Gate 3: every change is a POST with x-tiffin: 1.
  if (!read && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);

  if (url.pathname === '/' && read) {
    return new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': CSP, ...SECURITY } });
  }
  if (url.pathname === '/app.js' && read) {
    return new Response(APP, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', ...SECURITY } });
  }
  if (url.pathname === '/api/state' && read) {
    const state = await stateOf(env, url.searchParams, actor, now);
    if (state.error) return json(state, 503);
    return json(state);
  }
  if (url.pathname === '/api/action' && method === 'POST') {
    const body = await request.json().catch(() => null);
    const out = await applyAct(env, actor, body, now);
    return json(out.body, out.status);
  }
  return json({ error: 'NOT_FOUND' }, 404);
}

export default {
  fetch: (request, env) => handle(request, env),
};
