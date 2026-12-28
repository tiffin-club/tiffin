import { personOf } from '../account/auth.js';
import { randomId } from '../account/google.js';
import { held, hold, take } from '../account/held.js';
import { byItselfOn } from '../page/byitself.js';
import { doorPage, knockPage } from './consent.js';
import { agentIn, nameOf, sha, signInFirst, switchOne, type ConnectorEnv } from './oauth.js';
import { joined, PAIRED } from './pair.js';

/*
 * An agent that comes first (owner 2026-12-27): its person said they want tiffin, and it asks to be let in by itself,
 * with no line pasted to it. The device flow of OAuth (RFC 8628), which an agent already knows from its own terminal:
 *   POST /oauth/device {client_name}  → a device_code it keeps, and the link and four letters it gives its person
 *   GET  /in/<id>                     the person, signed in on their own screen, sees which agent asks, with the same letters
 *   POST /in/<id>                     Allow, or Not mine
 *   POST /oauth/token                 grant_type=…:device_code: authorization_pending until then, and its keys once
 * Until Allow the agent is told nothing of anyone, and there is no key to take. It holds what a pairing line gives
 * (pair.ts). The letters are only to compare: nowhere takes them typed in, so there is nothing to guess.
 *   held kdev: the agent's code, as its hash → the request     held kask: the request     held kcsrf: the form, once
 */
export const DEVICE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';
export const LIVES_S = 900, EVERY_S = 5;
export const KNOCK = /^\/in\/([A-Za-z0-9_-]{22})$/;
// No 0/O, 1/I/L, 2/Z, 5/S, 8/B: four letters a person compares at a glance.
const LETTERS = 'ACDEFGHJKMNPQRTUVWXY34679';
const letters = (): string => { let s = ''; while (s.length < 4) { const b = crypto.getRandomValues(new Uint8Array(1))[0]!; if (b < 250) s += LETTERS[b % LETTERS.length]; } return s; };

/** `from`: where the network it came by stands, as Cloudflare tells it. */
interface Knock { name: string; code: string; from: string; at: number; state: 'asks' | 'in' | 'no'; person?: string }
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const fail = (error: string, error_description: string): Response => json({ error, error_description }, 400);

/** The name it gives itself, sent as JSON or as a form. */
async function calls(request: Request): Promise<string> {
  const text = await request.text().catch(() => '');
  try { return nameOf((JSON.parse(text) as { client_name?: unknown } | null)?.client_name); } catch { return nameOf(new URLSearchParams(text).get('client_name') ?? undefined); }
}

const waits = (origin: string, id: string): string => `${origin}/in/${id}`;
/** A request, held: the code its agent keeps, and the link and four letters for its person. */
export async function begin(request: Request, db: D1Database, origin: string, name: string, now = Date.now()): Promise<{ device: string; code: string; url: string }> {
  const cf = (request as { cf?: { city?: unknown; country?: unknown } }).cf, id = randomId(16), device = randomId(32), code = letters();
  await hold(db, 'kask:' + id, { name, code, from: [cf?.city, cf?.country].filter((x) => typeof x === 'string' && x).join(', '), at: now, state: 'asks' } satisfies Knock, LIVES_S, now);
  await hold(db, 'kdev:' + await sha(device), id, LIVES_S, now);
  return { device, code, url: waits(origin, id) };
}
/** How the request a code began stands; null once it is over. */
export async function stands(db: D1Database, device: string, origin: string, now = Date.now()): Promise<{ state: Knock['state']; code: string; url: string } | null> {
  const id = await held<string>(db, 'kdev:' + await sha(device), now), k = id && await held<Knock>(db, 'kask:' + id, now);
  return id && k ? { state: k.state, code: k.code, url: waits(origin, id) } : null;
}

/** An agent asks: what it keeps, and what it gives its person. */
export async function knock(request: Request, db: D1Database, origin: string, now = Date.now()): Promise<Response> {
  const { device, code, url } = await begin(request, db, origin, await calls(request), now);
  return json({
    device_code: device, user_code: code, verification_uri: url, verification_uri_complete: url, expires_in: LIVES_S, interval: EVERY_S,
    next: `Give your person this link and these four letters, and nothing else: ${url} ${code}. They sign in there and allow you themselves; never open it for them. Then ask ${origin}/oauth/token every ${EVERY_S} seconds with grant_type=${DEVICE_GRANT} and your device_code, which you keep to yourself.`,
  });
}

/** What an agent that waits is told: to wait on, that it was not let in, or its keys, once. */
export async function answered(db: D1Database, device: string, audience: string | null, origin: string, now = Date.now()): Promise<Response> {
  const key = 'kdev:' + await sha(device), id = await held<string>(db, key, now), k = id && await held<Knock>(db, 'kask:' + id, now);
  if (!k) return fail('expired_token', 'This request is over. Ask again at /oauth/device, and give your person the new link.');
  if (k.state === 'asks') return fail('authorization_pending', `Your person has not answered yet. Ask again in ${EVERY_S} seconds.`);
  if (await take(db, key, now) === null) return fail('expired_token', 'The keys were given already, once.');
  if (k.state === 'no' || !k.person) return fail('access_denied', 'Your person did not let you in. Do not ask again unless they tell you to.');
  return json({ ...await joined(db, k.person, k.name, now, audience), mcp_url: origin + '/mcp' });
}

/** The person's side: who asks, and their answer. */
export async function door(request: Request, env: ConnectorEnv, id: string, now = Date.now()): Promise<Response> {
  const db = env.DB!, key = 'kask:' + id, k = await held<Knock>(db, key, now);
  const person = await personOf(request, db);
  // Over, or answered by somebody else: the same page, which says nothing of who.
  if (!k || (k.state !== 'asks' && k.person !== person?.id)) return doorPage('over');
  if (!person) return signInFirst(request, db, `/in/${id}`);
  if (k.state !== 'asks') return doorPage(k.state);
  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const c = await take<{ id: string; person: string }>(db, 'kcsrf:' + String(form?.get('csrf') ?? ''), now);
    // The answer counts only from the person the form was shown to, for the agent it named.
    if (!c || c.id !== id || c.person !== person.id) return new Response(null, { status: 303, headers: { location: `/in/${id}`, 'cache-control': 'no-store' } });
    const state = form?.get('decision') === 'allow' ? 'in' : 'no';
    const was = JSON.stringify(k), done = await db.prepare('UPDATE held SET value = ? WHERE key = ? AND value = ? RETURNING key').bind(JSON.stringify({ ...k, state, person: person.id } satisfies Knock), key, was).first();
    if (!done) return doorPage('over');
    // Allowed is enough for the person to go on; the agent comes for its keys in its own time.
    if (state === 'in') await agentIn(db, person.id, now).run();
    // Switched off in AI apps, and let in anew by the person's own hand: what it held before ends, and it starts again.
    if (state === 'in') for (const a of (await db.prepare("SELECT p.app_id AS id FROM app_paused p JOIN apps a ON a.id = p.app_id WHERE p.person_id = ? AND a.redirects = '[]' AND a.name = ? COLLATE NOCASE").bind(person.id, k.name).all<{ id: string }>()).results) await switchOne(db, person.id, a.id, 'disconnect');
    return doorPage(state);
  }
  const csrf = randomId(24);
  await hold(db, 'kcsrf:' + csrf, { id, person: person.id }, LIVES_S, now);
  return knockPage({ app: k.name, code: k.code, from: k.from, minutes: Math.floor((now - k.at) / 60_000), who: person.email, csrf, id, scopes: PAIRED, lounge: byItselfOn(env) });
}
