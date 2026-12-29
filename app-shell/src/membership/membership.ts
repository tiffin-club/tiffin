import { personOf } from '../account/auth.js';
import { limitsOf, tierOf, usedOf, type MembershipEnv } from './tier.js';

/*
 * What a person has of tiffin, told to them alone (src/membership/tier.ts).
 *
 *   GET /api/membership → theirs: {tier, by, until, limits, used, holds}
 */
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** Answers the address above; null for anything else. */
export async function membership(request: Request, env: MembershipEnv): Promise<Response | null> {
  if (new URL(request.url).pathname !== '/api/membership' || request.method !== 'GET' || !env.DB) return null;
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const [has, used] = await Promise.all([tierOf(env.DB, p.id), usedOf(env.DB, p.id)]);
  return json({ ...has, limits: limitsOf(has.tier), used, holds: env.MEMBERSHIPS === 'on' });
}
