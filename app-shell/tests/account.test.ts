import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { testLoginOn } from '../src/gate.js';
import { minAge, oldEnough } from '../src/account/age.js';
import { d1 } from './d1.js';
import { counted } from './rounds.js';

const ORIGIN = 'https://staging.tiffin.club';
const staging = (db: D1Database) => ({ DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' });

/** A browser: it keeps the cookies it is given and sends them back. */
function browser(env: ReturnType<typeof staging> & Record<string, unknown>) {
  const jar = new Map<string, string>();
  return {
    jar,
    async go(path: string, init: { method?: string; body?: unknown; header?: boolean } = {}): Promise<Response> {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.method === 'POST' && init.header !== false) headers.set('x-tiffin', '1');
      const r = (await account(new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) }), env))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    },
  };
}
const me = async (b: ReturnType<typeof browser>) => (await (await b.go('/api/me')).json()) as { person: { name: string; topics: string[] } | null; joining: { email: string } | null; age: string | null; test: boolean; google: boolean; changesWait?: boolean };
const ADULT = { year: 1990, month: 4, day: 2 }, CHILD = { year: new Date().getUTCFullYear() - 8, month: 1, day: 1 };

describe('the way in: Google, then the birth date, then the agreement', () => {
  it('who is here is said in two rounds at most, signed in or not: the app waits for it before anything else', async () => {
    const { db } = d1(), c = counted(db), env = staging(db), b = browser(env);
    const asks = (): Promise<number> => { env.DB = c.db; return c.of(() => b.go('/api/me')).finally(() => { env.DB = db; }); };
    // A browser never here before has nothing to be asked about; one that was, and is signed out, one round.
    expect(await asks()).toBe(0); expect(await asks()).toBe(1);
    await b.go('/auth/test', { method: 'POST' }); await b.go('/api/age', { method: 'POST', body: ADULT }); await b.go('/api/join', { method: 'POST', body: {} });
    expect((await me(b)).person).not.toBeNull(); expect(await asks()).toBeLessThanOrEqual(2);
  });
  it('a first visit is given a device, and staging offers the test sign-in in place of Google', async () => {
    const { db } = d1(), b = browser(staging(db));
    const m = await me(b);
    expect(b.jar.get('tf_dev')).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(m).toMatchObject({ person: null, joining: null, age: null, test: true, google: false });
  });
  it('someone too young is not let in, nothing of them is kept, and asking again changes nothing', async () => {
    const { db, raw } = d1(), b = browser(staging(db));
    await b.go('/auth/test', { method: 'POST' });
    expect((await me(b)).joining).not.toBeNull();
    expect(await (await b.go('/api/age', { method: 'POST', body: CHILD })).json()).toEqual({ ok: false });
    expect((await me(b)).joining).toBeNull();
    await b.go('/auth/test', { method: 'POST' });
    expect(await (await b.go('/api/age', { method: 'POST', body: ADULT })).json()).toEqual({ ok: false });
    expect((await b.go('/api/join', { method: 'POST', body: { personal: true } })).status).toBe(409);
    expect(raw.prepare('SELECT count(*) AS n FROM people').get()).toEqual({ n: 0 });
  });
  it('old enough and agreed: the account is made and signed in; the sign-in token itself is never stored', async () => {
    const { db, raw } = d1(), b = browser(staging(db));
    await b.go('/auth/test', { method: 'POST' });
    expect(await (await b.go('/api/age', { method: 'POST', body: ADULT })).json()).toEqual({ ok: true });
    expect((await b.go('/api/join', { method: 'POST', body: { personal: true } })).status).toBe(200);
    const token = b.jar.get('tf_sess')!;
    expect(token.length).toBeGreaterThan(30);
    expect(JSON.stringify(raw.prepare('SELECT * FROM sessions').all())).not.toContain(token);
    const m = await me(b);
    expect(m.person?.name).toBe('Test Person');
    expect(m.joining).toBeNull();
    // Joining is taken once.
    expect((await b.go('/api/join', { method: 'POST', body: {} })).status).toBe(409);
  });
  it('the birth date is theirs to skip: agreeing without it still makes the account', async () => {
    const { db } = d1(), b = browser(staging(db));
    await b.go('/auth/test', { method: 'POST' });
    expect((await b.go('/api/join', { method: 'POST', body: {} })).status).toBe(200);
    expect((await me(b)).person?.name).toBe('Test Person');
  });
  it('a change to a work of theirs waits for their yes from the first day', async () => {
    const { db } = d1(), b = browser(staging(db));
    await b.go('/auth/test', { method: 'POST' });
    await b.go('/api/age', { method: 'POST', body: ADULT });
    await b.go('/api/join', { method: 'POST', body: {} });
    expect((await me(b)).changesWait).toBe(true);
  });
  it('what a person tells keeps only topics tiffin knows', async () => {
    const { db } = d1(), b = browser(staging(db));
    await b.go('/auth/test', { method: 'POST' });
    await b.go('/api/age', { method: 'POST', body: ADULT });
    await b.go('/api/join', { method: 'POST', body: { personal: true } });
    expect(await (await b.go('/api/about', { method: 'POST', body: { topics: ['food', 'travel', 'food', '<script>', 7] } })).json()).toEqual({ ok: true, topics: ['food', 'travel'] });
    expect((await me(b)).person?.topics).toEqual(['food', 'travel']);
    await b.go('/auth/logout', { method: 'POST' });
    expect((await me(b)).person).toBeNull();
    expect((await b.go('/api/about', { method: 'POST', body: { topics: ['food'] } })).status).toBe(401);
  });
  it('telling topics is the opt-in: the agreement alone shapes nothing, topics told shape the first pages', async () => {
    const { db, raw } = d1(), b = browser(staging(db));
    await b.go('/auth/test', { method: 'POST' });
    await b.go('/api/age', { method: 'POST', body: ADULT });
    expect((await b.go('/api/join', { method: 'POST', body: {} })).status).toBe(200);
    const personal = () => (raw.prepare('SELECT personal FROM people').get() as { personal: number }).personal;
    expect(personal()).toBe(0);
    await b.go('/api/about', { method: 'POST', body: { topics: ['food'] } });
    expect(personal()).toBe(1);
    await b.go('/api/about', { method: 'POST', body: { topics: [] } });
    expect(personal()).toBe(0);
  });
  it('a write without the app\'s own header is refused; production has no test sign-in', async () => {
    const { db } = d1();
    expect((await browser(staging(db)).go('/auth/test', { method: 'POST', header: false })).status).toBe(403);
    const prod = browser({ DB: db, APP_ORIGIN: 'https://app.tiffin.club' } as ReturnType<typeof staging>);
    expect((await prod.go('/auth/test', { method: 'POST' })).status).toBe(404);
    expect((await me(prod)).test).toBe(false);
  });
  it('a twin with a test key asks for it even where a Google secret is missing', async () => {
    const { db } = d1(), TEST_KEY = 'k'.repeat(32);
    for (const env of [{ ...staging(db), TEST_KEY }, { ...staging(db), TEST_KEY, GOOGLE_CLIENT_ID: 'id' }, { ...staging(db), TEST_KEY: 'short' }]) {
      const b = browser(env);
      expect((await b.go('/auth/test', { method: 'POST' })).status).toBe(404);
      expect((await me(b)).test).toBe(false);
    }
    expect([testLoginOn({ ...staging(db), TEST_KEY }, TEST_KEY), testLoginOn({ ...staging(db), TEST_KEY }, 'z'.repeat(32))]).toEqual([true, false]);
  });
  it('Google\'s answer finishes only in the browser that asked for it', async () => {
    const { db } = d1(), env = { ...staging(db), GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
    const a = browser(env), other = browser(env);
    const start = await a.go('/auth/google/start');
    expect(start.status).toBe(302);
    const google = new URL(start.headers.get('location')!);
    expect(google.host).toBe('accounts.google.com');
    expect(google.searchParams.get('scope')).toBe('openid email profile');
    expect(google.searchParams.get('redirect_uri')).toBe(ORIGIN + '/auth/google/callback');
    await me(other);
    const handed = await other.go(`/auth/google/callback?state=${google.searchParams.get('state')}&code=x`);
    expect(handed.headers.get('location')).toBe(ORIGIN + '/?auth_error=STATE_INVALID');
    // The state was taken by that try: it cannot be used again.
    expect((await a.go(`/auth/google/callback?state=${google.searchParams.get('state')}&code=x`)).headers.get('location')).toBe(ORIGIN + '/?auth_error=STATE_INVALID');
  });
});

describe('who is old enough', () => {
  const day = new Date(Date.UTC(2026, 5, 15));
  it('turns 13 on the day itself in the United States; a year alone is read the safe way', () => {
    expect(oldEnough({ year: 2013, month: 6, day: 15 }, 'US', day)).toBe(true);
    expect(oldEnough({ year: 2013, month: 6, day: 16 }, 'US', day)).toBe(false);
    expect(oldEnough({ year: 2013 }, 'US', day)).toBe(false);
    expect(oldEnough({ year: 2012 }, 'US', day)).toBe(true);
  });
  it('follows each country\'s age of consent', () => {
    expect(minAge('DE')).toBe(16);
    expect(minAge('FR')).toBe(15);
    expect(minAge('KR')).toBe(14);
    expect(minAge('')).toBe(13);
    expect(oldEnough({ year: 2011, month: 1, day: 1 }, 'DE', day)).toBe(false);
  });
});

// Owner 12-18: the maker of a private page, opening its link where tiffin has no session (ChatGPT's in-app browser),
// confirms who they are once and lands on that page, not on the weather or home. Only a page's own address is kept.
describe('signing in on the way to a page', () => {
  const PAGE = '/?p=pg_2f416v716511605g1g';
  it('comes back to the page the link named, after the test sign-in and after Google', async () => {
    const { db } = d1(), b = browser(staging(db));
    await b.go(`/auth/test?then=${encodeURIComponent(PAGE)}`, { method: 'POST' });
    await b.go('/api/age', { method: 'POST', body: ADULT });
    expect(await (await b.go('/api/join', { method: 'POST', body: {} })).json()).toEqual({ ok: true, then: PAGE });
    // Google's way back (a known person is sent to what is held for the device) reads the same hold.
    const other = d1(), g = browser({ ...staging(other.db), GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' });
    const to = new URL((await g.go(`/auth/google/start?then=${encodeURIComponent(PAGE)}`)).headers.get('location')!);
    expect(to.hostname).toBe('accounts.google.com');
    expect(other.raw.prepare('SELECT value FROM held WHERE key = ?').get('then:' + g.jar.get('tf_dev'))).toEqual({ value: JSON.stringify(PAGE) });
  });
  it('keeps no other address: another site, another path, the house page', async () => {
    for (const then of ['//evil.example/?p=pg_2f416v716511605g1g', 'https://evil.example', '/?p=weather', '/?p=pg_2f416v716511605g1g&k=x', '/play/pg_2f416v716511605g1g']) {
      const { db } = d1(), b = browser(staging(db));
      await b.go(`/auth/test?then=${encodeURIComponent(then)}`, { method: 'POST' });
      await b.go('/api/age', { method: 'POST', body: ADULT });
      expect(await (await b.go('/api/join', { method: 'POST', body: {} })).json()).toEqual({ ok: true });
    }
  });
});
