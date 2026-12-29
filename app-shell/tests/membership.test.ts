import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetPerson } from '../src/account/forget.js';
import { membership } from '../src/membership/membership.js';
import { GRACE_MS, limitsOf, roomFor, tierOf, usedOf } from '../src/membership/tier.js';
import { PAGE_ALL_MAX } from '../src/page/limits.js';
import { d1 } from './d1.js';
import { fakeClock, html, ORIGIN, world } from './look-world.js';

/*
 * What a person has of tiffin (CONTEXT.md, Membership): Free unless they pay for more, or run a library that others' works in the
 * Lounge stand on. The limits hold nobody until a place turns them on (MEMBERSHIPS); then what is over them waits for its look, and
 * nothing is refused: the work is up and its link plays.
 */
const NOW = Date.UTC(2026, 11, 29, 12), DAY = 86_400_000, LIB = 'https://github.com/ana/tides';
const base = () => {
  const { db, raw } = d1();
  for (const p of ['g_1', 'g_2']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ? || '@x.example', 'A', '', 1)").run(p, p);
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_2', 't', 'T', 1, 1)").run();
  const pays = (id: string, more: Partial<{ tier: string; state: string; until: number | null; person: string }> = {}) => raw.prepare("INSERT INTO memberships (id, person_id, seller, tier, state, until, said_at, at) VALUES (?, ?, 'test', ?, ?, ?, 1, 1)").run(id, more.person ?? 'g_1', more.tier ?? 'pro', more.state ?? 'active', more.until === undefined ? NOW + 30 * DAY : more.until);
  const work = (id: string, by: string, o: { lounge?: boolean; licence?: string | null; bytes?: number } = {}) => {
    raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place, lounge_at, bytes) VALUES (?, 'tr_1', ?, 'T', '#000', 1, 1, 'app', '', ?, ?)").run(id, by, o.lounge ? 5 : null, o.bytes ?? null);
    if (o.licence !== undefined) raw.prepare("INSERT INTO page_open_sources (page_id, url, name, license, pos, at) VALUES (?, ?, 'tides', ?, 0, 1)").run(id, LIB, o.licence);
  };
  const runs = (until = NOW + DAY) => raw.prepare("INSERT INTO library_stewards (url, person_id, repo_id, owner_id, github_id, login, role, at, until) VALUES (?, 'g_1', 1, 1, 1, 'ana', 'owner', 1, ?)").run(LIB, until);
  return { db, raw, pays, work, runs };
};

describe('what a person has', () => {
  it('is Free with nothing paid for, and what they pay for while it holds', async () => {
    const { db, raw, pays } = base();
    expect(await tierOf(db, 'g_1', NOW)).toEqual({ tier: 'free', by: null, until: null });
    pays('s1');
    expect(await tierOf(db, 'g_1', NOW)).toEqual({ tier: 'pro', by: 'paid', until: NOW + 30 * DAY });
    expect((await tierOf(db, 'g_2', NOW)).tier).toBe('free');
    pays('s2', { tier: 'team', until: null });
    expect((await tierOf(db, 'g_1', NOW)).tier).toBe('team'); // the most of what holds
    raw.prepare("UPDATE memberships SET state = 'ended'").run();
    expect((await tierOf(db, 'g_1', NOW)).tier).toBe('free');
  });

  it('goes on a few days past its time where the next payment is not heard of yet, and not where it was to end', async () => {
    for (const [state, at, tier] of [['active', NOW - DAY, 'pro'], ['late', NOW - DAY, 'pro'], ['active', NOW - GRACE_MS - 1, 'free'], ['late', NOW - GRACE_MS - 1, 'free'], ['ending', NOW + DAY, 'pro'], ['ending', NOW - 1, 'free']] as const) {
      const { db, pays } = base(); pays('s', { state, until: at });
      expect((await tierOf(db, 'g_1', NOW)).tier, `${state} ${at - NOW}`).toBe(tier);
    }
  });

  it('is Pro for the steward of a library that somebody else\'s work in the Lounge stands on, while GitHub\'s word holds', async () => {
    const has = async (o: Parameters<ReturnType<typeof base>['work']>[2], by = 'g_2', until?: number): Promise<string> => { const b = base(); b.runs(until); b.work('pg_a', by, o); return (await tierOf(b.db, 'g_1', NOW)).tier; };
    expect(await has({ lounge: true, licence: 'MIT' })).toBe('pro');
    expect(await has({ lounge: true, licence: 'MIT' }, 'g_1')).toBe('free'); // their own work alone: an empty project would do
    expect(await has({ lounge: false, licence: 'MIT' })).toBe('free');
    expect(await has({ lounge: true, licence: null })).toBe('free');
    expect(await has({ lounge: true, licence: 'MIT' }, 'g_2', NOW - 1)).toBe('free');
    const b = base(); b.runs(); b.work('pg_a', 'g_2', { lounge: true, licence: 'MIT' });
    expect(await tierOf(b.db, 'g_1', NOW)).toEqual({ tier: 'pro', by: 'steward', until: NOW + DAY });
    b.pays('s', { tier: 'max' });
    expect(await tierOf(b.db, 'g_1', NOW)).toMatchObject({ tier: 'max', by: 'paid' });
  });

  it('never makes one work smaller than every work may be: 30 MB, for Free too', () => {
    for (const t of ['free', 'pro', 'max', 'team'] as const) expect(limitsOf(t).work, t).toBe(PAGE_ALL_MAX);
    expect(PAGE_ALL_MAX).toBe(30_000_000);
    expect(limitsOf('pro').kept).toBeGreaterThan(limitsOf('free').kept);
    expect(limitsOf('pro').checks).toBeGreaterThan(limitsOf('free').checks);
    expect((['free', 'pro', 'max', 'team'] as const).filter((t) => limitsOf(t).library_runs)).toEqual(['team']);
  });
});

describe('what they have used', () => {
  it('is what their works weigh, and the month\'s checks', async () => {
    const { db, raw, work } = base();
    work('pg_a', 'g_1', { bytes: 700 }); work('pg_b', 'g_1', { bytes: 300 }); work('pg_c', 'g_2', { bytes: 9 }); work('pg_new', 'g_1');
    work('pg_trash', 'g_1', { bytes: 50 }); raw.prepare("UPDATE pages SET deleted_at = 1 WHERE id = 'pg_trash'").run();
    work('pg_copy', 'g_1', { bytes: 700 }); raw.prepare("UPDATE pages SET copy_of = 'pg_a' WHERE id = 'pg_copy'").run(); // its place in the Lounge, not a work of its own
    for (const [day, n] of [['2026-11-30', 40], ['2026-12-01', 3], ['2026-12-29', 4]] as const) raw.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?)').run('look:g_1', day, n);
    expect(await usedOf(db, 'g_1', NOW)).toEqual({ kept: 1000, checks: 7 });
  });

  it('holds nobody until the place says so, and then whoever is over', async () => {
    const { db, raw, pays } = base(), on = { DB: db, MEMBERSHIPS: 'on' };
    raw.prepare("INSERT INTO spend (key, day, n) VALUES ('look:g_1', '2026-12-29', ?)").run(limitsOf('free').checks);
    expect([await roomFor({ DB: db }, 'g_1', NOW), await roomFor(on, 'g_1', NOW), await roomFor(on, 'g_2', NOW)]).toEqual([true, false, true]);
    pays('s');
    expect(await roomFor(on, 'g_1', NOW)).toBe(true);
    expect(await roomFor(on, 'g_1', Date.UTC(2027, 0, 1))).toBe(true);
  });

  it('goes with their account', async () => {
    const { db, raw, pays } = base(); pays('s'); pays('t', { person: 'g_2' });
    await forgetPerson({ DB: db }, 'g_1');
    expect(raw.prepare('SELECT id FROM memberships').all()).toEqual([{ id: 't' }]);
  });
});

describe('a work put up over the limit', () => {
  beforeEach(fakeClock);
  afterEach(() => { vi.useRealTimers(); });
  it('is up and plays by its link at once; its check waits, and so does its place in the Lounge', async () => {
    const w = world({ phone: 1000, rest: 1000 }, { MEMBERSHIPS: 'on', VAULT_SECRET: btoa('7'.repeat(32)) });
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('look:g_1', ?, ?)").run(new Date().toISOString().slice(0, 10), limitsOf('free').checks);
    const r = (await w.call('publish_page', { subject: 'Tides', title: 'Tides', html: html('tide'), lounge: true, model: 'claude-opus-5-6' })).out.content[0]!.text, id = /id: (pg_[a-z0-9]+)/.exec(r)![1]!;
    expect(r).toMatch(/link: https:/);
    expect(r).toMatch(/this month/);
    expect([w.n.calls, w.page(id).lounge_at]).toEqual([0, null]);
    expect((await w.web(`/play/${id}?k=${encodeURIComponent(/[?&]k=([^\s&]+)/.exec(r)![1]!)}`, {}, null)).status).toBe(200);
  });
});

describe('GET /api/membership', () => {
  beforeEach(fakeClock);
  afterEach(() => { vi.useRealTimers(); });
  it('tells a person their own, and nobody else', async () => {
    const w = world({ phone: 1, rest: 1 }), ask = (cookie = '') => membership(new Request(`${ORIGIN}/api/membership`, { headers: cookie ? { cookie } : {} }), w.env);
    expect((await ask())!.status).toBe(401);
    expect(await (await ask('tf_sess=tok1tok1tok1tok1'))!.json()).toEqual({ tier: 'free', by: null, until: null, limits: limitsOf('free'), used: { kept: 0, checks: 0 }, holds: false });
    expect(await membership(new Request(`${ORIGIN}/api/else`), w.env)).toBeNull();
  });
});
