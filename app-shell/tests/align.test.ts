import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { align, alignmentOf, tiffinFor, tiffins, tiffinsOf } from '../src/track/align.js';
import { keepTrack } from '../src/track/track.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';

/** A person signed in on staging, through the account and tiffin routes, on a shared D1. */
async function person(shared = d1()) {
  const env = { DB: shared.db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (init.method === 'POST') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body ? { body: JSON.stringify(init.body) } : {}) });
    const r = (await account(req, env as never)) ?? (await tiffins(req, env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me');
  await go('/auth/test', { method: 'POST' });
  await go('/api/age', { method: 'POST', body: { year: 1990 } });
  await go('/api/join', { method: 'POST', body: {} });
  const id = (shared.raw.prepare('SELECT id FROM people ORDER BY rowid DESC LIMIT 1').get() as { id: string }).id;
  return { go, shared, id };
}

describe('a tiffin is aligned with its person: the curator asks, the person answers, and how it is kept is agreed', () => {
  it('is the person\'s track: making a page into a subject finds its tiffin, and never counts it as asked again', async () => {
    const p = await person();
    const [kept] = await keepTrack(p.shared.db, p.id, { subject: 'Banff trip', field: 'travel' }, '');
    const t = await tiffinFor(p.shared.db, p.id, { subject: 'banff  TRIP' }, '');
    expect('error' in kept ? null : kept.track.id).toBe(t && 'id' in t ? t.id : 'none');
    expect((p.shared.raw.prepare('SELECT asked FROM tracks').get() as { asked: number }).asked).toBe(1);
    const fresh = await tiffinFor(p.shared.db, p.id, { subject: 'FC Seoul' }, '');
    expect(fresh).toMatchObject({ subject: 'FC Seoul', cadence: 'daily' });
    expect(await tiffinFor(p.shared.db, p.id, { subject: '' }, '')).toEqual({ error: 'BAD_SUBJECT' });
  });

  it('the curator asks and records the upkeep agreed; the person sees it waiting, answers, and the curator reads it', async () => {
    const p = await person();
    const t = (await tiffinFor(p.shared.db, p.id, { subject: 'Banff trip' }, '')) as { id: string };
    expect(await align(p.shared.db, p.id, { tiffin: t.id, ask: 'New pages each morning, or one page that keeps up?' }, '')).toMatchObject({ id: t.id });
    const waiting = ((await (await p.go('/api/tiffins')).json()) as { tiffins: { id: string; subject: string; waiting: string | null; pages: number }[] }).tiffins;
    expect(waiting).toEqual([expect.objectContaining({ id: t.id, subject: 'Banff trip', waiting: 'New pages each morning, or one page that keeps up?', pages: 0 })]);

    expect((await p.go(`/api/tiffins/${t.id}/align`, { method: 'POST', body: { text: 'One page that keeps up, and tell me when the lakes thaw' } })).status).toBe(200);
    expect(((await (await p.go('/api/tiffins')).json()) as { tiffins: { waiting: string | null }[] }).tiffins[0]!.waiting).toBeNull();

    await align(p.shared.db, p.id, { tiffin: t.id, upkeep: { grows: 'one', watch: ['lake thaw'], note: 'One page kept up daily; a new page when a lake thaws.' }, cadence: 'daily' }, '');
    const thread = await alignmentOf(p.shared.db, p.id, t.id);
    expect(thread.map((l) => [l.who, l.text])).toEqual([
      ['curator', 'New pages each morning, or one page that keeps up?'],
      ['person', 'One page that keeps up, and tell me when the lakes thaw'],
    ]);
    const shown = ((await (await p.go(`/api/tiffins/${t.id}/align`)).json()) as { upkeep: unknown; cadence: string; next: number | null; lines: unknown[] });
    expect(shown).toMatchObject({ upkeep: { keeper: 'tiffin', ...{ grows: 'one', watch: ['lake thaw'], note: 'One page kept up daily; a new page when a lake thaws.' } }, cadence: 'daily' });
    // Agreed and never kept: tiffin's agent keeps it now.
    expect(shown.next).toBeLessThanOrEqual(Date.now());
    expect(shown.lines).toHaveLength(2);
  });

  it('keeps each person\'s tiffins theirs', async () => {
    const shared = d1();
    const a = await person(shared), b = await person(shared);
    const t = (await tiffinFor(shared.db, a.id, { subject: 'Banff trip' }, '')) as { id: string };
    expect(await align(shared.db, b.id, { tiffin: t.id, ask: 'hi' }, '')).toEqual({ error: 'NOT_FOUND' });
    expect((await b.go(`/api/tiffins/${t.id}/align`, { method: 'POST', body: { text: 'mine now' } })).status).toBe(404);
    expect(await alignmentOf(shared.db, b.id, t.id)).toEqual([]);
    expect(((await (await b.go('/api/tiffins')).json()) as { tiffins: unknown[] }).tiffins).toEqual([]);
  });

  it('refuses an empty or endless line, and a cadence it does not know', async () => {
    const p = await person();
    const t = (await tiffinFor(p.shared.db, p.id, { subject: 'Banff trip' }, '')) as { id: string };
    expect(await align(p.shared.db, p.id, { tiffin: t.id, ask: ' ' }, '')).toEqual({ error: 'BAD_TEXT' });
    expect(await align(p.shared.db, p.id, { tiffin: t.id, upkeep: 'keep it up' }, '')).toEqual({ error: 'BAD_UPKEEP' });
    expect(await align(p.shared.db, p.id, { tiffin: t.id, cadence: 'hourly' }, '')).toEqual({ error: 'BAD_CADENCE' });
    expect((await p.go(`/api/tiffins/${t.id}/align`, { method: 'POST', body: { text: '' } })).status).toBe(400);
    expect(await tiffinsOf(p.shared.db, p.id, '')).toHaveLength(1);
  });
});
