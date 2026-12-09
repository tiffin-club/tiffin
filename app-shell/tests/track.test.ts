import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { fitsRail, keyOf, subjectOf, tracks } from '../src/track/track.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';

/** A person signed in on staging, through the account and track routes, on a shared D1. */
async function person(shared = d1()) {
  const env = { DB: shared.db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await tracks(req, env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  return { go, shared };
}

describe('a track: what a person keeps coming back to', () => {
  it('is the same track however it is written', () => {
    expect(keyOf('  Lotte  Giants ')).toBe(keyOf('lotte giants'));
    expect(keyOf('ＬＯＴＴＥ Giants')).toBe(keyOf('lotte giants'));
    expect(subjectOf('  Lotte   Giants ')).toBe('Lotte Giants');
    for (const bad of ['', '   ', 3, null, 'x'.repeat(81)]) expect(subjectOf(bad)).toBeNull();
  });

  it('is named for what it is about, never for who made it; the rest of the name is the maker\'s', () => {
    for (const maker of ['tiffin', 'From tiffin', 'by Tiffin', 'made by tiffin', 'from  TIFFIN ']) expect(subjectOf(maker)).toBeNull();
    for (const own of ['Weather', '날씨', 'From Russia with Love', 'Knit happens 🧶', 'tiffin club 뉴스 말고 뜨개질']) expect(subjectOf(own)).toBe(own);
  });

  it('a new one is named short enough to sit in Mine\'s rail; one already kept keeps its name', async () => {
    // Owner 12-09: a shopping-protocol tiffin's long name stretched the rail's band across the middle.
    for (const fits of ['Lotte Giants', 'AI chip supply chain', '뜨개질 요즘', 'UCP 쇼핑', 'Knit happens 🧶']) expect(fitsRail(fits)).toBe(true);
    for (const long of ['Universal Commerce Protocol (UCP)', '유니버설 커머스 프로토콜 동향']) expect(fitsRail(long)).toBe(false);
    const p = await person();
    expect((await p.go('/api/track', { method: 'POST', body: { subject: 'Universal Commerce Protocol (UCP)' } })).status).toBe(400);
    const me = (await p.shared.db.prepare('SELECT id FROM people LIMIT 1').first<{ id: string }>())!;
    await p.shared.db.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_old', ?, 'universal commerce protocol (ucp)', 'Universal Commerce Protocol (UCP)', 0, 0)").bind(me.id).run();
    const again = (await (await p.go('/api/track', { method: 'POST', body: { subject: 'Universal Commerce Protocol (UCP)' } })).json()) as { track: { asked: number } };
    expect(again.track.asked).toBe(2);
  });

  it('is kept once and counted each time it is asked for again; daily unless the person says otherwise', async () => {
    const p = await person();
    const keep = async (body: unknown) => (await p.go('/api/track', { method: 'POST', body })).json() as Promise<{ track: { subject: string; field: string | null; cadence: string; asked: number } }>;
    expect((await keep({ subject: 'Lotte Giants', field: 'baseball' })).track).toMatchObject({ subject: 'Lotte Giants', field: 'baseball', cadence: 'daily', asked: 1 });
    expect((await keep({ subject: 'lotte  giants', cadence: 'weekly' })).track).toMatchObject({ subject: 'Lotte Giants', field: 'baseball', cadence: 'weekly', asked: 2 });
    await keep({ subject: 'Winter mohair' });
    const mine = (await (await p.go('/api/tracks')).json()) as { tracks: { subject: string; asked: number }[] };
    expect(mine.tracks.map((t) => [t.subject, t.asked])).toEqual([['Winter mohair', 1], ['Lotte Giants', 2]]);
  });

  it('belongs to its person alone, and is refused when it is not a subject', async () => {
    const a = await person();
    await a.go('/api/track', { method: 'POST', body: { subject: 'Lotte Giants' } });
    const b = await person(a.shared);
    expect(await (await b.go('/api/tracks')).json()).toEqual({ tracks: [] });
    for (const body of [{ subject: '' }, { subject: 'Lotte Giants', cadence: 'hourly' }, { subject: 'x'.repeat(81) }]) {
      expect((await b.go('/api/track', { method: 'POST', body })).status).toBe(400);
    }
  });

  it('is kept only for someone signed in, and only from the app', async () => {
    const env = { DB: d1().db, APP_ORIGIN: ORIGIN };
    expect((await tracks(new Request(ORIGIN + '/api/tracks'), env))!.status).toBe(401);
    expect((await tracks(new Request(ORIGIN + '/api/track', { method: 'POST', body: '{}' }), env))!.status).toBe(403);
    expect(await tracks(new Request(ORIGIN + '/api/feed'), env)).toBeNull();
  });
});
