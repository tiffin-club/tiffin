import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../src/core.js';
import { tierOf } from '../src/membership/tier.js';
import { d1 } from './d1.js';

/*
 * Memberships as Polar sells them (src/membership/polar.ts). Polar is stood in for here, by what its documents say it asks and answers;
 * that it does so is seen with a sandbox account alone. The secrets are made up.
 */
const ORIGIN = 'https://staging.tiffin.club', DAY = 86_400_000, KEY = Buffer.from('a made up key, of no account').toString('base64');
const PRO = '11111111-1111-4111-8111-111111111111', YEAR = '22222222-2222-4222-8222-222222222222', SUB = '99999999-9999-4999-8999-999999999999';
const SET = { POLAR_ACCESS_TOKEN: 'polar_oat_madeup', POLAR_WEBHOOK_SECRET: 'whsec_' + KEY, POLAR_PRODUCTS: `pro/month=${PRO} pro/year=${YEAR}` };
const iso = (ms: number): string => new Date(ms).toISOString();
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const sha = async (t: string): Promise<string> => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).toString('hex');
async function world(more: object = SET, answers: Record<string, () => Response> = {}) {
  const { db, raw } = d1(), env = { DB: db, APP_ORIGIN: ORIGIN, ...more } as { DB: D1Database; APP_ORIGIN: string; POLAR_PRODUCTS?: string }, calls: { at: string; auth: string | null; body: Record<string, unknown> }[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'ana@x.example', 'Ana', '', 0)").run();
  raw.prepare("INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, 'g_1', ?)").run(await sha('tok1tok1tok1tok1'), Date.now() + 1e12);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const at = `${init.method ?? 'GET'} ${url}`;
    calls.push({ at, auth: new Headers(init.headers).get('authorization'), body: init.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {} });
    return answers[at]?.() ?? Response.json({ url: 'https://sandbox.polar.sh/checkout/c1', customer_portal_url: 'https://sandbox.polar.sh/portal/p1', customer_id: 'cus_1' }, { status: 201 });
  });
  const say = (path: string, body: object = {}, headers: Record<string, string> = { 'x-tiffin': '1', cookie: 'tf_sess=tok1tok1tok1tok1' }): Promise<Response> => handle(new Request(ORIGIN + path, { method: 'POST', headers, body: JSON.stringify(body) }), env as never);
  const buy = async (body: object = { tier: 'pro', every: 'month' }): Promise<string> => { expect((await say('/api/membership/checkout', body)).status).toBe(200); return (calls.at(-1)!.body.metadata as { buyer: string }).buyer; };
  /** One event as Polar sends it, signed as Standard Webhooks says. */
  const told = (event: object, o: { at?: number; key?: string; id?: string; changed?: string } = {}): Promise<Response> => {
    const id = o.id ?? 'evt_1', at = String(Math.floor((o.at ?? Date.now()) / 1000)), body = JSON.stringify(event);
    const sign = createHmac('sha256', Buffer.from(o.key ?? KEY, 'base64')).update(`${id}.${at}.${body}`).digest('base64');
    return handle(new Request(`${ORIGIN}/api/membership/polar`, { method: 'POST', headers: { 'webhook-id': id, 'webhook-timestamp': at, 'webhook-signature': `v1,bm90IHRoaXMgb25l v1,${sign}` }, body: o.changed ?? body }), env as never);
  };
  const rows = () => raw.prepare('SELECT id, person_id, seller, tier, state, until, said_at FROM memberships').all() as Record<string, unknown>[];
  return { db, raw, env, calls, say, buy, told, rows };
}
const NOW = Date.now(), END = NOW + 30 * DAY;
const sub = (buyer: string | null, over: object = {}) => ({ type: 'subscription.updated', timestamp: iso(NOW), data: { id: SUB, status: 'active', product_id: PRO, created_at: iso(NOW - 1000), modified_at: iso(NOW), current_period_start: iso(NOW), current_period_end: iso(END), cancel_at_period_end: false, ends_at: null, ended_at: null, past_due_at: null, metadata: buyer ? { buyer } : {}, customer: { external_id: null }, ...over } });

describe('buying one', () => {
  it('sends the person to the sandbox\'s checkout, and tells Polar nothing of who they are', async () => {
    const w = await world(), r = await w.say('/api/membership/checkout', { tier: 'pro', every: 'year' });
    expect(await r.json()).toEqual({ go: 'https://sandbox.polar.sh/checkout/c1' });
    const c = w.calls[0]!, buyer = (c.body.metadata as { buyer: string }).buyer;
    expect(c.at).toBe('POST https://sandbox-api.polar.sh/v1/checkouts/');
    expect(c.auth).toBe('Bearer polar_oat_madeup');
    expect(c.body).toEqual({ products: [YEAR], external_customer_id: buyer, metadata: { buyer }, success_url: ORIGIN + '/' });
    expect(buyer).toMatch(/^[\w-]{20,}$/);
    expect(JSON.stringify(c.body)).not.toMatch(/g_1|ana@|Ana/);
    expect(await w.buy()).toBe(buyer); // the same one each time
  });

  it('is asked by the app alone, signed in, for what is sold, and by nobody who has one', async () => {
    const w = await world(), at = '/api/membership/checkout', pro = { tier: 'pro', every: 'month' };
    expect((await w.say(at, pro, { cookie: 'tf_sess=tok1tok1tok1tok1' })).status).toBe(403);
    expect((await w.say(at, pro, { 'x-tiffin': '1' })).status).toBe(401);
    for (const b of [{ tier: 'max', every: 'month' }, { tier: 'free', every: 'month' }, { tier: 'pro' }, {}]) expect((await w.say(at, b)).status, JSON.stringify(b)).toBe(400);
    expect(w.calls).toEqual([]);
    await w.told(sub(await w.buy()));
    expect((await w.say(at, pro)).status).toBe(409);
    await w.told(sub((w.raw.prepare("SELECT buyer FROM people WHERE id = 'g_1'").get() as { buyer: string }).buyer, { status: 'past_due', past_due_at: iso(NOW - 9 * DAY), modified_at: iso(NOW + 1000) }));
    expect((await tierOf(w.db, 'g_1')).tier).toBe('free');
    expect((await w.say(at, pro)).status).toBe(409); // late, and there still: paid there, not bought twice
  });

  it('says so where Polar does not answer', async () => {
    const w = await world(SET, { 'POST https://sandbox-api.polar.sh/v1/checkouts/': () => new Response('down', { status: 503 }) });
    expect((await w.say('/api/membership/checkout', { tier: 'pro', every: 'month' })).status).toBe(502);
  });

  it('is changed or stopped by them at Polar', async () => {
    const w = await world();
    expect((await w.say('/api/membership/manage')).status).toBe(404);
    await w.told(sub(await w.buy()));
    expect(await (await w.say('/api/membership/manage')).json()).toEqual({ go: 'https://sandbox.polar.sh/portal/p1' });
    expect(w.calls.slice(-2).map((c) => [c.at, c.body])).toEqual([[`GET https://sandbox-api.polar.sh/v1/subscriptions/${SUB}`, {}], ['POST https://sandbox-api.polar.sh/v1/customer-sessions/', { customer_id: 'cus_1', return_url: ORIGIN + '/' }]]);
  });

  it('is nowhere with no account set, and never in production, whatever is set there', async () => {
    for (const env of [{}, { ...SET, POLAR_ACCESS_TOKEN: '' }, { ...SET, POLAR_WEBHOOK_SECRET: '' }, { ...SET, APP_ORIGIN: 'https://app.tiffin.club' }]) {
      const w = await world(env);
      expect((await w.say('/api/membership/checkout', { tier: 'pro', every: 'month' })).status).toBe(404);
      expect((await w.told(sub('b'))).status).toBe(404);
      expect(w.calls).toEqual([]);
    }
  });
});

describe('what Polar says of it', () => {
  it('makes them Pro, once, however often it is said', async () => {
    const w = await world(), buyer = await w.buy();
    for (const id of ['evt_1', 'evt_1', 'evt_2']) expect((await w.told(sub(buyer), { id })).status).toBe(200);
    expect(w.rows()).toEqual([{ id: SUB, person_id: 'g_1', seller: 'polar', tier: 'pro', state: 'active', until: END, said_at: NOW }]);
    expect(await tierOf(w.db, 'g_1')).toEqual({ tier: 'pro', by: 'paid', until: END });
  });

  it('is believed only as it was signed, and only while it is fresh', async () => {
    const w = await world(), e = sub(await w.buy());
    expect((await w.told(e, { key: Buffer.from('another').toString('base64') })).status).toBe(403);
    expect((await w.told(e, { changed: JSON.stringify(sub('somebody')) })).status).toBe(403);
    expect((await w.told(e, { at: Date.now() - 6 * 60_000 })).status).toBe(403);
    expect((await w.told(e, { at: Date.now() + 6 * 60_000 })).status).toBe(403);
    expect((await w.say('/api/membership/polar', e)).status).toBe(403);
    expect(w.rows()).toEqual([]);
  });

  it('is taken by when it was so, not by when it came', async () => {
    const w = await world(), buyer = await w.buy(), over = { status: 'canceled', ended_at: iso(NOW), modified_at: iso(NOW + 5000) };
    await w.told(sub(buyer, over));
    await w.told(sub(buyer));
    await w.told(sub(buyer, { modified_at: iso(NOW + 5000) }));
    expect(w.rows()).toMatchObject([{ state: 'ended', said_at: NOW + 5000 }]);
    await w.told(sub(buyer, { modified_at: iso(NOW + 9000) }));
    expect(w.rows()).toMatchObject([{ state: 'active' }]);
  });

  it('is read by how it stands', async () => {
    const past = NOW - 1000;
    for (const [over, state, until, tier] of [
      [{ status: 'trialing' }, 'active', END, 'pro'],
      [{ cancel_at_period_end: true, ends_at: iso(END) }, 'ending', END, 'pro'],
      [{ status: 'past_due', past_due_at: iso(past) }, 'late', past, 'pro'], // a few days to pay, not the month they did not pay for
      [{ status: 'past_due', past_due_at: iso(NOW - 9 * DAY) }, 'late', NOW - 9 * DAY, 'free'],
      [{ status: 'past_due', current_period_start: iso(past) }, 'late', past, 'pro'],
      ...['canceled', 'unpaid', 'paused', 'incomplete', 'incomplete_expired', 'trial_ended'].map((status) => [{ status }, 'ended', END, 'free'] as const),
    ] as const) {
      const w = await world(); await w.told(sub(await w.buy(), over));
      expect(w.rows(), JSON.stringify(over)).toMatchObject([{ state, until }]);
      expect((await tierOf(w.db, 'g_1')).tier, JSON.stringify(over)).toBe(tier);
    }
  });

  it('is heard of one bought before, though what it was bought as is sold no more', async () => {
    const w = await world(), buyer = await w.buy(); await w.told(sub(buyer));
    w.env.POLAR_PRODUCTS = `pro/month=${YEAR}`;
    await w.told(sub(buyer, { modified_at: iso(NOW + 1000), current_period_end: iso(END + 30 * DAY) }));
    expect(w.rows()).toMatchObject([{ tier: 'pro', state: 'active', until: END + 30 * DAY }]);
    await w.told(sub(buyer, { modified_at: iso(NOW + 2000), status: 'canceled' }));
    expect(w.rows()).toMatchObject([{ state: 'ended' }]);
  });

  it('is let be where it says nothing tiffin can place: no error, or Polar would stop telling', async () => {
    const seen = vi.spyOn(console, 'error').mockImplementation(() => undefined), w = await world(), buyer = await w.buy();
    for (const e of [{ type: 'order.paid', timestamp: iso(NOW), data: {} }, sub(null), sub('nobody'), sub(buyer, { product_id: SUB }), sub(buyer, { status: 'new_word' }), sub(buyer, { modified_at: null, created_at: null })]) expect((await w.told(e)).status).toBe(200);
    expect(w.rows()).toEqual([]);
    expect(seen).toHaveBeenCalledTimes(5); // all but the order are said in the log
    expect(JSON.stringify(seen.mock.calls)).not.toContain('ana@');
  });
});

describe('an account deleted', () => {
  const END_IT = `DELETE https://sandbox-api.polar.sh/v1/subscriptions/${SUB}`;
  const there = (w: Awaited<ReturnType<typeof world>>): number => (w.raw.prepare("SELECT COUNT(*) AS n FROM people WHERE id = 'g_1'").get() as { n: number }).n;
  it('is paid for no more', async () => {
    const w = await world(); await w.told(sub(await w.buy()));
    expect((await w.say('/api/delete')).status).toBe(200);
    expect(w.calls.at(-1)!.at).toBe(END_IT);
    expect([there(w), w.rows()]).toEqual([0, []]);
  });

  it('waits where Polar did not end it, so that nobody pays for an account that is gone', async () => {
    for (const answer of [() => new Response('down', { status: 503 }), () => Response.json({ error: 'insufficient_scope' }, { status: 403 }), () => { throw new TypeError('no answer'); }]) {
      const w = await world(SET, { [END_IT]: answer }); await w.told(sub(await w.buy()));
      const r = await w.say('/api/delete');
      expect([r.status, await r.json(), there(w)]).toEqual([502, { error: 'STILL_PAID' }, 1]);
    }
  });

  it('goes on where it had ended there already, and asks nothing for one who pays nothing', async () => {
    for (const answer of [() => Response.json({ error: 'AlreadyCanceledSubscription' }, { status: 403 }), () => new Response('{}', { status: 404 })]) {
      const w = await world(SET, { [END_IT]: answer }); await w.told(sub(await w.buy()));
      expect((await w.say('/api/delete')).status).toBe(200);
    }
    const free = await world({});
    expect((await free.say('/api/delete')).status).toBe(200);
    expect(free.calls).toEqual([]);
  });
});
