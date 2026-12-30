import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { account } from '../src/account/auth.js';
import { forgetPerson } from '../src/account/forget.js';
import { d1 } from './d1.js';

// Owner 12-30: signed out again and again in the browser. A sign-in ended thirty days after it was made, however often it was used.
const ORIGIN = 'https://staging.tiffin.club', DAY = 86_400_000, START = Date.UTC(2026, 11, 1, 9);
/** A browser that keeps a cookie only for as long as it was given. */
function world() {
  const { db, raw } = d1(), jar = new Map<string, { v: string; until: number }>(), said: string[] = [];
  const go = async (path: string, method = 'GET', body?: unknown): Promise<Response> => {
    const cookie = [...jar].filter(([, c]) => c.until > Date.now()).map(([k, c]) => `${k}=${c.v}`).join('; ');
    const r = (await account(new Request(ORIGIN + path, { method, headers: { cookie, 'x-tiffin': '1' }, ...(body ? { body: JSON.stringify(body) } : {}) }), { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }))!;
    for (const c of r.headers.getSetCookie()) { said.push(c); const [, k, v, s] = c.match(/^(\w+)=([^;]*); Path=\/; Max-Age=(\d+); HttpOnly; Secure; SameSite=Lax$/)!; jar.set(k!, { v: v!, until: Date.now() + Number(s) * 1000 }); }
    return r;
  };
  const rows = () => raw.prepare('SELECT expires_at, began_at FROM sessions').all() as { expires_at: number; began_at: number | null }[];
  return { db, raw, jar, said, go, rows, join: async () => { await go('/auth/test', 'POST'); await go('/api/join', 'POST', {}); said.length = 0; }, isIn: async () => ((await (await go('/api/me')).json()) as { person: unknown }).person !== null };
}
const on = (days: number): void => { vi.setSystemTime(START + days * DAY); };

describe('a sign-in goes on as it is used', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); on(0); });
  afterEach(() => { vi.useRealTimers(); });

  it('opened now and then, they are in for as long as they come: the same token, thirty days from the last time', async () => {
    const w = world(); await w.join(); const token = w.jar.get('tf_sess')!.v;
    for (const d of [1, 25, 29, 50, 79, 108]) { on(d); expect(await w.isIn()).toBe(true); }
    expect(w.jar.get('tf_sess')!.v).toBe(token);
    expect(w.rows()).toEqual([{ expires_at: START + 138 * DAY, began_at: START }]);
  });
  it('is written once a day at most, and a cookie is given only then', async () => {
    const w = world(); await w.join();
    for (const d of [0, .1, .5, .99]) { on(d); expect(await w.isIn()).toBe(true); }
    expect([w.said, w.rows()[0]!.expires_at]).toEqual([[], START + 30 * DAY]);
    on(1); await w.isIn(); await w.isIn(); on(1.9); await w.isIn();
    expect([w.said.length, w.rows()[0]!.expires_at]).toEqual([1, START + 31 * DAY]);
  });
  it('not used for thirty days, it is over', async () => {
    const w = world(); await w.join(); on(10); await w.isIn(); on(40.01);
    expect(await w.isIn()).toBe(false);
  });
  it('a year from when it was made, it is over however often it is used', async () => {
    const w = world(); await w.join();
    for (let d = 7; d < 365; d += 7) { on(d); expect(await w.isIn()).toBe(true); }
    expect(w.rows()[0]!.expires_at).toBe(START + 365 * DAY); expect(w.jar.get('tf_sess')!.until).toBe(START + 365 * DAY);
    on(365.01); expect(await w.isIn()).toBe(false);
  });
  it('one made before this was kept goes on too, from when it was made', async () => {
    const w = world(); await w.join(); w.raw.exec('UPDATE sessions SET began_at = NULL'); on(20);
    expect(await w.isIn()).toBe(true); expect(w.rows()).toEqual([{ expires_at: START + 50 * DAY, began_at: START }]);
  });
  it('signed out, or the account erased, nothing brings it back: not the old cookie either', async () => {
    const w = world(); await w.join(); const had = w.jar.get('tf_sess')!; on(5);
    await w.go('/auth/logout', 'POST'); expect(w.rows()).toEqual([]); expect(await w.isIn()).toBe(false);
    w.jar.set('tf_sess', had); w.said.length = 0; expect(await w.isIn()).toBe(false); expect([w.rows(), w.said]).toEqual([[], []]);
    const e = world(); await e.join(); on(9); const id = (e.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    await forgetPerson({ DB: e.db }, id); expect(await e.isIn()).toBe(false); expect(e.rows()).toEqual([]);
  });
  it('signed out in one window while another asks who is here: the asking does not bring it back', async () => {
    const w = world(); await w.join(); on(5);
    const prepare = w.db.prepare.bind(w.db); let out = false;
    w.db.prepare = (q: string) => { if (q.startsWith('UPDATE sessions') && !out) { out = true; w.raw.exec('DELETE FROM sessions'); } return prepare(q); };
    await w.isIn(); expect(out).toBe(true); expect([w.rows(), w.said]).toEqual([[], []]); expect(await w.isIn()).toBe(false);
  });
  it('where it cannot be written, who is here is still answered', async () => {
    const w = world(); await w.join(); on(5);
    const prepare = w.db.prepare.bind(w.db); w.db.prepare = (q: string) => { return q.startsWith('UPDATE sessions') ? { bind: () => ({ first: async () => { throw new Error('D1 is busy'); } }) } as unknown as D1PreparedStatement : prepare(q); };
    expect(await w.isIn()).toBe(true); expect(w.said).toEqual([]);
  });
});
