import { personOf } from '../account/auth.js';
import { randomId } from '../account/google.js';
import { isProduction } from '../gate.js';
import { same } from '../safety/same.js';
import type { State, Tier } from './tier.js';

/*
 * Memberships as Polar sells them: Polar is the merchant, takes the card and the tax, and tells tiffin how each subscription stands.
 * What it says is written in `memberships`, and what a person has is read from there (src/membership/tier.ts).
 *
 *   POST /api/membership/checkout {tier, every: 'month' | 'year'} → {go}: where at Polar they pay
 *   POST /api/membership/manage                                   → {go}: where at Polar they change it, or stop it
 *   POST /api/membership/polar                                    ← Polar's word, signed (polar.sh/docs/integrate/webhooks)
 *
 * The sandbox alone: its address is the only one here, a key of the real one opens nothing there, and production has none of these
 * addresses. Without all three of its settings nobody has them.
 */
export interface PolarEnv { DB?: D1Database; APP_ORIGIN?: string; POLAR_ACCESS_TOKEN?: string; /** `whsec_…`, as Polar shows it. */ POLAR_WEBHOOK_SECRET?: string; /** What is sold, by Polar's id of it: `pro/month=<id> pro/year=<id>`. */ POLAR_PRODUCTS?: string }
const API = 'https://sandbox-api.polar.sh/v1';
/** A word signed longer ago than this, or for later, is not taken. */
const FRESH_MS = 5 * 60_000;
const WORD_MAX = 256_000, WAIT_MS = 8000;

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const note = (event: string, more: object = {}): void => console.error(JSON.stringify({ level: 'warn', event, ...more }));
const soldBy = (env: PolarEnv): { id: string; tier: Tier; every: string }[] =>
  [...(env.POLAR_PRODUCTS ?? '').matchAll(/\b(pro|max|team)\/(month|year)=([0-9a-f-]{36})\b/g)].map((m) => ({ tier: m[1] as Tier, every: m[2]!, id: m[3]! }));

/** Asks Polar; null where it gave no answer. */
async function ask(env: PolarEnv, method: string, path: string, body?: object): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try {
    const r = await fetch(API + path, { method, headers: { authorization: `Bearer ${env.POLAR_ACCESS_TOKEN}`, 'content-type': 'application/json', 'polar-version': '2026-10' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(WAIT_MS) });
    return { status: r.status, body: await r.json().catch(() => ({})) as Record<string, unknown> };
  } catch { return null; }
}
/** A place at Polar to go to, or that it did not say one. */
const goTo = (r: Awaited<ReturnType<typeof ask>>, field: string): Response => {
  const go = r && r.status < 300 ? r.body[field] : null;
  if (typeof go === 'string' && go.startsWith('https://')) return json({ go });
  note('polar.no_answer', { status: r?.status ?? null });
  return json({ error: 'SELLER_SILENT' }, 502);
};

/** Whether Polar signed it, as Standard Webhooks says: HMAC-SHA256 of `id.timestamp.body`, by the key after `whsec_`. */
async function signed(h: Headers, body: string, secret: string, now: number): Promise<boolean> {
  const id = h.get('webhook-id'), at = h.get('webhook-timestamp') ?? '';
  if (!id || !/^\d+$/.test(at) || Math.abs(now - Number(at) * 1000) > FRESH_MS) return false;
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(secret.replace(/^whsec_/, '')), (c) => c.charCodeAt(0)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mine = 'v1,' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${at}.${body}`)))));
  return (h.get('webhook-signature') ?? '').split(' ').some((x) => same(x, mine));
}

/** A subscription as Polar's word holds it, as far as it is read here. */
interface Sub { id?: string; status?: string; product_id?: string; created_at?: string | null; modified_at?: string | null; current_period_start?: string | null; current_period_end?: string | null; cancel_at_period_end?: boolean; ends_at?: string | null; past_due_at?: string | null; metadata?: { buyer?: unknown }; customer?: { external_id?: unknown } }
const time = (x: string | null | undefined): number | null => { const t = Date.parse(x ?? ''); return Number.isNaN(t) ? null : t; };
/** How it stands, and up to when it is paid for; null for a word that is not known. */
function standing(s: Sub): { state: State; until: number | null } | null {
  const end = time(s.ends_at) ?? time(s.current_period_end);
  switch (s.status) {
    case 'active': case 'trialing': return { state: s.cancel_at_period_end ? 'ending' : 'active', until: end };
    // Paid for up to where the payment did not go through, not to the end of the time it was for.
    case 'past_due': return { state: 'late', until: time(s.past_due_at) ?? time(s.current_period_start) };
    case 'canceled': case 'unpaid': case 'paused': case 'incomplete': case 'incomplete_expired': case 'trial_ended': return { state: 'ended', until: end };
    default: return null;
  }
}

/**
 * Writes what Polar said of one subscription. Said twice it is written the same, and an older word never takes the place of a newer: they
 * may come in any order. What cannot be placed is said in the log and let be, since Polar stops telling whoever keeps answering with an error.
 */
async function hear(env: PolarEnv, db: D1Database, word: { type?: unknown; data?: Sub }, now: number): Promise<void> {
  if (typeof word.type !== 'string' || !word.type.startsWith('subscription.')) return;
  const s = word.data ?? {}, stands = standing(s), at = time(s.modified_at) ?? time(s.created_at), had = s.id ? await db.prepare('SELECT person_id AS id, tier FROM memberships WHERE id = ?').bind(s.id).first<{ id: string; tier: Tier }>() : null;
  // One that is here already keeps its tier where what it was bought as is sold no more: it is still paid for, and still ends.
  const tier = soldBy(env).find((p) => p.id === s.product_id)?.tier ?? had?.tier;
  // What was set as they went to pay (it comes with the subscription), or whom Polar already knew by it.
  const buyer = [s.metadata?.buyer, s.customer?.external_id].find((x) => typeof x === 'string') as string | undefined;
  const person = had ?? (buyer ? await db.prepare('SELECT id FROM people WHERE buyer = ?').bind(buyer).first<{ id: string }>() : null);
  if (!s.id || !stands || at === null || !tier || !person) return note('polar.not_placed', { type: word.type, id: s.id ?? null, status: s.status ?? null, why: !person ? 'person' : !tier ? 'product' : !stands ? 'status' : 'time' });
  await db.prepare(`INSERT INTO memberships (id, person_id, seller, tier, state, until, said_at, at) VALUES (?1, ?2, 'polar', ?3, ?4, ?5, ?6, ?7)
      ON CONFLICT(id) DO UPDATE SET tier = excluded.tier, state = excluded.state, until = excluded.until, said_at = excluded.said_at, at = excluded.at
      WHERE excluded.said_at > memberships.said_at OR excluded.said_at = memberships.said_at AND memberships.state != 'ended'`)
    .bind(s.id, person.id, tier, stands.state, stands.until, at, now).run();
}

/** Their subscriptions that run, the newest first. */
const running = async (db: D1Database, person: string): Promise<string[]> => (await db.prepare("SELECT id FROM memberships WHERE person_id = ? AND seller = 'polar' AND state != 'ended' ORDER BY said_at DESC").bind(person).all<{ id: string }>()).results.map((r) => r.id);

/** Ends whatever they pay for, there and then, before their account goes (src/account/profile.ts); false where it may still run. */
export async function stopPaying(env: PolarEnv, person: string): Promise<boolean> {
  for (const id of env.DB ? await running(env.DB, person) : []) {
    const r = env.POLAR_ACCESS_TOKEN ? await ask(env, 'DELETE', `/subscriptions/${id}`) : null;
    if (!r || !(r.status < 300 || r.status === 404 || r.body.error === 'AlreadyCanceledSubscription')) { note('polar.not_ended', { id, status: r?.status ?? null }); return false; }
  }
  return true;
}

/** Answers the addresses above; null for anything else. */
export async function polar(request: Request, env: PolarEnv, now = Date.now()): Promise<Response | null> {
  const what = /^\/api\/membership\/(checkout|manage|polar)$/.exec(new URL(request.url).pathname)?.[1], db = env.DB;
  if (!what || request.method !== 'POST' || !db || isProduction(env) || !env.POLAR_ACCESS_TOKEN || !env.POLAR_WEBHOOK_SECRET || !env.POLAR_PRODUCTS) return null;
  if (what === 'polar') {
    if (Number(request.headers.get('content-length') ?? 0) > WORD_MAX) return json({ error: 'TOO_BIG' }, 413);
    const body = await request.text();
    if (!(await signed(request.headers, body, env.POLAR_WEBHOOK_SECRET, now))) return json({ error: 'FORBIDDEN' }, 403);
    await hear(env, db, JSON.parse(body) as { type?: unknown; data?: Sub }, now);
    return json({ ok: true });
  }
  // Asked by the app alone, never by a link.
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const person = await personOf(request, db);
  if (!person) return json({ error: 'SIGN_IN' }, 401);
  const back = (env.APP_ORIGIN ?? '') + '/';
  if (what === 'manage') {
    const [id] = await running(db, person.id);
    if (!id) return json({ error: 'NONE' }, 404);
    const of = await ask(env, 'GET', `/subscriptions/${id}`), customer = of && of.status < 300 ? of.body.customer_id : null;
    return goTo(customer ? await ask(env, 'POST', '/customer-sessions/', { customer_id: customer, return_url: back }) : of && { ...of, body: {} }, 'customer_portal_url');
  }
  const b = await request.json().catch(() => null) as { tier?: unknown; every?: unknown } | null, sold = soldBy(env).find((p) => p.tier === b?.tier && p.every === b.every);
  if (!sold) return json({ error: 'NOT_SOLD' }, 400);
  // One that is late runs too: it is paid at Polar, not bought again beside it.
  if ((await running(db, person.id)).length) return json({ error: 'HAS_ONE' }, 409);
  const { buyer } = (await db.prepare('UPDATE people SET buyer = COALESCE(buyer, ?) WHERE id = ? RETURNING buyer').bind(randomId(24), person.id).first<{ buyer: string }>())!;
  return goTo(await ask(env, 'POST', '/checkouts/', { products: [sold.id], external_customer_id: buyer, metadata: { buyer }, success_url: back }), 'url');
}
