import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';
import { sentTo } from './box.js';
import type { CoversEnv } from '../src/page/covers.js';
import { byNumber, slideName, slidesDue, slidesFor, slidesOf } from '../src/page/slides.js';
import { keepTerms, sayAlone, saysSlides, termsOf } from '../src/page/terms.js';
import { houseShot } from '../src/page/shots.js';

const JPEG = '/9j/' + 'Q'.repeat(800), S = { count: 3, width: 1600, height: 900 };
function world(moved: number[]) {
  const { db, raw } = d1(), kept = new Map<string, unknown>([['pages/pg_a/index.html', '<html><body>x</body></html>']]), asked: { viewport: unknown; steps: unknown[] }[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'g_1', 'tides', 'Tides', 1, 1)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, made_at, updated_at) VALUES ('pg_a', 'tr_1', 'g_1', 'Tides', 7, 7)").run();
  const R2 = { get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k) as string } : null), put: async (k: string, v: unknown) => { kept.set(k, v); }, list: async () => ({ objects: [], truncated: false }) };
  const CSIDE = { fetch: async (_u: string, i: RequestInit) => { const b = await sentTo(i) as unknown as { loads: { viewport: unknown; steps: unknown[] }[] }; asked.push(b.loads[0]!); const n = b.loads[0]!.steps.length / 2; return Response.json({ outs: [{ ok: true, outputs: Array.from({ length: n }, () => [null, JPEG]).flat(), seen: [{ moved: null, flat: false }, ...moved.map((m) => ({ moved: m, flat: false }))] }] }); } };
  return { env: { DB: db, R2, CSIDE } as unknown as CoversEnv, db, raw, kept, asked };
}
describe('a work of slides', () => {
  it('says how many it has and their size, or is sent back', () => {
    expect(slidesOf(S)).toEqual(S); expect(slidesOf(JSON.stringify(S))).toEqual(S);
    for (const b of [{}, { ...S, count: 1 }, { ...S, count: 41 }, { ...S, width: 100 }, { ...S, width: 1600.5 }, { count: 3, width: 3000, height: 300 }, 'x', 4]) expect(slidesOf(b), JSON.stringify(b)).toBeNull();
    expect(termsOf({ slides: S })).toMatchObject({ slides: S }); expect(termsOf({ slides: '' })).toMatchObject({ slides: null }); expect(termsOf({ slides: { count: 1 } })).toEqual({ error: 'BAD_SLIDES' });
  });
  it('opens by its numbers where each brings up something of its own, more than it moves by itself', () => {
    expect(byNumber([0, .4, .2, .3])).toBe(true); expect(byNumber([0, 0, 0, 0])).toBe(false); expect(byNumber([.2, .21, .19, .22])).toBe(false); expect(byNumber([.05, .5, .6])).toBe(true); expect(byNumber([null, .5])).toBe(false); expect(byNumber([0, .4, .3, .5, .4, 0])).toBe(true);
  });
  it('is shot once, at its own size, and is told of only then; a word changed in how many shoots it again', async () => {
    const w = world([0, .4, .3]); await keepTerms(w.db, 'pg_a', { slides: S }, 1); expect((await slidesFor(w.db, ['pg_a'])).size).toBe(0);
    expect(await slidesDue(w.env)).toEqual({ shot: ['pg_a'], failed: [] }); expect(w.asked[0]!.viewport).toEqual({ width: 1600, height: 900, deviceScaleFactor: .8 }); expect(w.asked[0]!.steps).toHaveLength(8);
    expect([...w.kept.keys()].filter((k) => k.includes('slide'))).toEqual([1, 2, 3].map((n) => `pages/pg_a/assets/${slideName(n)}`)); expect(houseShot(slideName(2))).toBe(true);
    expect((await slidesFor(w.db, ['pg_a'])).get('pg_a')).toEqual({ n: 3, w: 1600, h: 900, v: 7 }); await slidesDue(w.env); expect(w.asked).toHaveLength(1);
    await keepTerms(w.db, 'pg_a', { slides: S }, 2); expect((await slidesFor(w.db, ['pg_a'])).size).toBe(1);
    await sayAlone({ DB: w.db, R2: w.env.R2! }, 'g_1', 'pg_a', { slides: { ...S, count: 4 } }, 3); expect((await slidesFor(w.db, ['pg_a'])).size).toBe(0); expect(await saysSlides(w.db, 'pg_a')).toEqual({ ...S, count: 4 });
  });
  it('is played as any page where its numbers bring up nothing', async () => {
    const w = world([0, 0, 0]); await keepTerms(w.db, 'pg_a', { slides: S }, 1); await slidesDue(w.env);
    expect((await slidesFor(w.db, ['pg_a'])).size).toBe(0); expect([...w.kept.keys()].some((k) => k.includes('slide'))).toBe(false); await slidesDue(w.env); expect(w.asked).toHaveLength(1);
  });
  it('a box that does not answer for a page holds it (an hour, then longer), and is not woken for it at every tick', async () => {
    const w = world([0, .4, .3]); await keepTerms(w.db, 'pg_a', { slides: S }, 1);
    const down = { fetch: async () => new Response('starting', { status: 503 }) } as unknown as Fetcher, T0 = Date.UTC(2026, 11, 29);
    expect(await slidesDue({ ...w.env, CSIDE: down }, null, 4, T0)).toMatchObject({ shot: [], failed: [], down: 'C-Side 503' });
    expect(await slidesDue({ ...w.env, CSIDE: down }, null, 4, T0 + 60_000)).toEqual({ shot: [], failed: [] });
    expect((await slidesDue({ ...w.env, CSIDE: down }, null, 4, T0 + 3_600_001)).down).toBe('C-Side 503');
  });
});
