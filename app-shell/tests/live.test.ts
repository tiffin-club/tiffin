import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pages, publishPage } from '../src/page/bundle.js';
import { live, LIVE_FLOOR } from '../src/page/live.js';
import { align, tiffinFor } from '../src/track/align.js';
import { sourceOf } from '../src/track/sources.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Owner 2026-12-21: a kept page moves with its API while people watch ("api 물고 있으면 그것이 송출되는 경험, 한명이 만들고
 * 여러명이 보는"), and an endless backend is shut out in advance ("무한 통신 … 과부하나 과비용청구 우려됨 사전 차단"). So a live
 * pipe is read at the edge once for every viewer, at most every LIVE_FLOOR seconds, writes nothing, and stops on a switch.
 */
const ISS = 'https://api.wheretheiss.at/v1/satellites/25544';
const pipe = (page: string, every?: unknown) => ({ kind: 'api', url: ISS, gives: ['where the ISS is'], pick: ['latitude', 'longitude', 'visibility'], into: { 'iss.lat': 'latitude', 'iss.lon': 'longitude', 'iss.sun': 'visibility' }, page, ...(every === undefined ? {} : { every }) });

/** The edge cache as Workers keeps it: by URL, for the max-age the answer names. */
function edge(clock: { now: number }) {
  const kept = new Map<string, { r: Response; until: number }>();
  return {
    kept,
    cache: {
      // A response out of the Workers cache has immutable headers: the worker setting its own on it throws (1101 on staging, 12-21).
      match: async (k: Request | string) => { const e = kept.get(typeof k === 'string' ? k : k.url); if (!e || e.until <= clock.now) return undefined; const r = e.r.clone(); r.headers.set = () => { throw new TypeError("Can't modify immutable headers."); }; return r; },
      put: async (k: Request | string, r: Response) => { const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '')?.[1] ?? 0); kept.set(typeof k === 'string' ? k : k.url, { r: r.clone(), until: clock.now + age * 1000 }); },
    } as unknown as Cache,
  };
}

async function world(every: unknown) {
  const shared = d1(), writes: string[] = [];
  const r2 = { put: async (k: string) => { writes.push(k); return {}; }, get: async () => null, list: async () => ({ objects: [] }) } as unknown as R2Bucket;
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club' };
  const t = (await tiffinFor(shared.db, 'p1', { subject: 'ISS' }, '')) as { id: string };
  const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'ISS overhead', html: floorPage('iss'), data: { iss: { lat: 0, lon: 0, sun: 'daylight' } } }, async () => new Response('no', { status: 404 }), 'app:Claude');
  const id = (page as { id: string }).id;
  const upkeep = { grows: 'one', watch: ['ISS overhead'], note: 'Kept by a pipe.', sources: [pipe(id, every === 'none' ? undefined : every)] };
  expect(await align(shared.db, 'p1', { tiffin: t.id, upkeep, cadence: 'daily' }, '')).not.toHaveProperty('error');
  writes.length = 0;
  let asked = 0, up = true, lat = 41.2;
  const get = async (u: string): Promise<Response> => { asked++; return up && u === ISS ? Response.json({ latitude: lat, longitude: -73.9, visibility: 'eclipsed', altitude: 420 }) : new Response('down', { status: 503 }); };
  const clock = { now: 1_000_000 };
  return { shared, env, id, writes, clock, get, asked: () => asked, down: () => { up = false; }, move: (to: number) => { lat = to; } };
}
const ask = (id: string) => new Request(`https://staging.tiffin.club/api/pages/${id}/live`, { headers: { 'cf-connecting-ip': '203.0.113.9' } });

describe('a live pipe', () => {
  it('names every, in seconds, held to the floor and an hour', () => {
    expect(sourceOf(pipe('pg_a', 45))).toMatchObject({ every: 45 });
    expect(sourceOf(pipe('pg_a', 5))).toMatchObject({ every: LIVE_FLOOR });
    expect(LIVE_FLOOR).toBe(30);
    expect(sourceOf(pipe('pg_a', 99_999))).toMatchObject({ every: 3600 });
    expect(sourceOf(pipe('pg_a', 'fast'))).toBeNull();
    // Only a pipe is live: an api the keeper reads for a model has no page to move.
    const { into: _i, page: _p, ...plain } = pipe('pg_a', 30);
    expect(sourceOf(plain)).toBeNull();
    expect(sourceOf(pipe('pg_a'))).not.toHaveProperty('every');
  });

  it('reads the API once for everyone watching within every seconds, and writes nothing', async () => {
    const w = await world(30), e = edge(w.clock);
    const first = await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now });
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ set: { iss: { lat: 41.2, lon: -73.9, sun: 'eclipsed' } }, every: 30, at: w.clock.now });
    // A thousand viewers in the same half minute: the API is asked once.
    for (let i = 0; i < 1000; i++) {
      const hit = await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now + 20_000 });
      // The worker sets its own headers on every answer (src/worker.ts): a hit must take them.
      expect(() => hit.headers.set('strict-transport-security', 'max-age=1')).not.toThrow();
    }
    expect(w.asked()).toBe(1);
    // After every seconds the next viewer reads it again, and sees it move.
    w.move(42.0); w.clock.now += 31_000;
    const next = await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now });
    expect(((await next.json()) as { set: { iss: { lat: number } } }).set.iss.lat).toBe(42.0);
    expect(w.asked()).toBe(2);
    expect(w.writes).toEqual([]);
  });

  it('answers NOT_LIVE for a page with no live pipe, and for every page while the switch is off', async () => {
    const quiet = await world('none'), e = edge(quiet.clock);
    const r = await live(quiet.env, ask(quiet.id), quiet.id, { get: quiet.get, cache: e.cache, now: quiet.clock.now });
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: 'NOT_LIVE' });
    const w = await world(30);
    const off = await live({ ...w.env, LIVE: 'off' }, ask(w.id), w.id, { get: w.get, cache: edge(w.clock).cache, now: w.clock.now });
    expect(off.status).toBe(404);
    expect(w.asked()).toBe(0);
  });

  it('refuses a caller over the limit before anything is read', async () => {
    const w = await world(30);
    const LIVE_LIMIT = { limit: async () => ({ success: false }) };
    const r = await live({ ...w.env, LIVE_LIMIT }, ask(w.id), w.id, { get: w.get, cache: edge(w.clock).cache, now: w.clock.now });
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ error: 'TOO_MANY', every: LIVE_FLOOR });
    expect(w.asked()).toBe(0);
  });

  it('keeps an API that is down for every seconds too, so a crowd does not hammer it', async () => {
    const w = await world(30), e = edge(w.clock);
    w.down();
    const r = await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now });
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'SOURCE_DOWN', every: 30 });
    await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now + 10_000 });
    expect(w.asked()).toBe(1);
  });

  it('plays only for whoever the page plays for', async () => {
    const w = await world(30);
    const hidden = await pages(ask(w.id), w.env, w.get);
    expect(hidden!.status).toBe(404);
    w.shared.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(w.id);
    const open = await pages(ask(w.id), w.env, w.get);
    expect(open!.status).toBe(200);
    expect(await open!.json()).toMatchObject({ set: { iss: { lat: 41.2 } }, every: 30 });
  });

  it('has its limit on every Worker that serves pages', () => {
    const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
    for (const env of ['ratelimits', 'env.staging.ratelimits', 'env.hermes.ratelimits']) {
      expect(toml).toMatch(new RegExp(`\\[\\[${env.replace(/\./g, '\\.')}\\]\\]\\s*\\nname = "LIVE_LIMIT"`));
    }
  });
});
