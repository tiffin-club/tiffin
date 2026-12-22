import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pages, publishPage } from '../src/page/bundle.js';
import { live, LIVE_FLOOR, pipeMark } from '../src/page/live.js';
import { align, tiffinFor } from '../src/track/align.js';
import { readSource, sourceOf, type Source } from '../src/track/sources.js';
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
      // The domain's browser cache time goes over the answer's own on a hit: four hours for one kept 30 s (seen on staging, 12-22).
      // A response out of the Workers cache has immutable headers: the worker setting its own on it throws (1101 on staging, 12-21).
      match: async (k: Request | string) => { const e = kept.get(typeof k === 'string' ? k : k.url); if (!e || e.until <= clock.now) return undefined; const r = e.r.clone(); r.headers.set('cache-control', 'public, max-age=14400'); r.headers.set = () => { throw new TypeError("Can't modify immutable headers."); }; return r; },
      put: async (k: Request | string, r: Response) => { const age = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '')?.[1] ?? 0); kept.set(typeof k === 'string' ? k : k.url, { r: r.clone(), until: clock.now + age * 1000 }); },
      delete: async (k: Request | string) => kept.delete(typeof k === 'string' ? k : k.url),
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
  return { shared, env, id, writes, clock, get, asked: () => asked, down: () => { up = false; }, back: () => { up = true; }, move: (to: number) => { lat = to; } };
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
    expect(await first.json()).toEqual({ set: { iss: { lat: 41.2, lon: -73.9, sun: 'eclipsed' } }, every: 30, at: w.clock.now, source: { host: 'api.wheretheiss.at', url: ISS }, fp: expect.stringMatching(/^[0-9a-f]{12}$/) });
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

  it('keeps an API that is down as down 30 s, though it is read every 15 minutes, and says why', async () => {
    const w = await world(900), e = edge(w.clock), look = () => live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now });
    w.down();
    const r = await look();
    expect([r.status, r.headers.get('cache-control'), r.headers.get('retry-after')]).toEqual([503, 'public, max-age=30', '30']);
    expect(await r.json()).toEqual({ error: 'SOURCE_DOWN', every: 900, retry_after_s: 30, attempts: 1, reason: 'http_503', source: { kind: 'api', url: ISS, host: 'api.wheretheiss.at' } });
    // A crowd does not hammer it.
    w.clock.now += 10_000;
    for (let i = 0; i < 100; i++) expect((await look()).status).toBe(503);
    expect(w.asked()).toBe(1);
    // Still down: twice as long each time, five minutes at most.
    const waits: string[] = [];
    for (let i = 0; i < 5; i++) { w.clock.now += 300_000; waits.push((await look()).headers.get('retry-after')!); }
    expect(waits).toEqual(['60', '120', '240', '300', '300']);
    // Back: read again at its own pace, and the next failure is a first one.
    w.back(); w.clock.now += 300_000;
    expect((await look()).headers.get('cache-control')).toBe('public, max-age=900');
    w.down(); w.clock.now += 901_000;
    expect(await (await look()).json()).toMatchObject({ attempts: 1, retry_after_s: 30 });
    // An hour with nobody watching forgets how often it failed.
    w.clock.now += 31_000; expect(await (await look()).json()).toMatchObject({ attempts: 2 });
    w.clock.now += 3_601_000; expect(await (await look()).json()).toMatchObject({ attempts: 1 });
    expect(w.writes).toEqual([]);
  });

  it('tells a browser to keep an answer off the edge only for what is left of it', async () => {
    const w = await world(900), e = edge(w.clock), look = async () => { const r = await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now }); return [r.status, r.headers.get('cache-control'), r.headers.get('retry-after')]; };
    expect(await look()).toEqual([200, 'public, max-age=900', null]);
    w.clock.now += 300_000; expect(await look()).toEqual([200, 'public, max-age=600', null]);
    w.down(); w.clock.now += 600_000; expect(await look()).toEqual([503, 'public, max-age=30', '30']);
    w.clock.now += 20_000; expect(await look()).toEqual([503, 'public, max-age=10', '10']);
    expect(w.asked()).toBe(2);
  });

  it('is never kept as down longer than it is read', async () => {
    const w = await world(30), e = edge(w.clock); w.down();
    for (const n of [1, 2, 3]) { expect(await (await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now })).json()).toMatchObject({ attempts: n, retry_after_s: 30 }); w.clock.now += 31_000; }
  });

  it('shows a page\'s new pipe at once, on an edge that holds the last one\'s answer', async () => {
    const w = await world(600), e = edge(w.clock), look = () => live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now });
    expect(await (await look()).json()).toMatchObject({ every: 600, set: { iss: { lat: 41.2 } } });
    w.move(7);
    const up = JSON.parse((w.shared.raw.prepare('SELECT upkeep FROM tracks').get() as { upkeep: string }).upkeep) as { sources: unknown[] };
    w.shared.raw.prepare('UPDATE tracks SET upkeep = ?').run(JSON.stringify({ ...up, sources: [pipe(w.id, 900)] }));
    expect(await (await look()).json()).toMatchObject({ every: 900, set: { iss: { lat: 7 } } });
  });

  it('is known by its address, pace, pick and mapping, and by nothing else', async () => {
    const s = sourceOf(pipe('pg_a', 60)) as Source, at = await pipeMark(s);
    expect(await pipeMark({ ...s, gives: ['other words'], page: 'pg_b' })).toBe(at);
    for (const other of [{ url: ISS + '?x=1' }, { every: 61 }, { pick: ['latitude'] }, { into: { 'iss.lat': 'latitude' } }]) expect(await pipeMark({ ...s, ...other })).not.toBe(at);
  });

  it('is asked again at once by its owner alone, at most every five seconds', async () => {
    const w = await world(900), e = edge(w.clock);
    const again = (owner: boolean) => live(w.env, new Request(`https://staging.tiffin.club/api/pages/${w.id}/live?retry=1`), w.id, { get: w.get, cache: e.cache, now: w.clock.now, owner });
    w.down();
    for (let i = 0; i < 2; i++) { await live(w.env, ask(w.id), w.id, { get: w.get, cache: e.cache, now: w.clock.now }); w.clock.now += 31_000; }
    w.clock.now -= 10_000; w.back();
    expect((await again(false)).status).toBe(503);
    expect(w.asked()).toBe(2);
    expect((await again(true)).status).toBe(200);
    expect(w.asked()).toBe(3);
    const soon = await again(true);
    expect([soon.status, soon.headers.get('retry-after')]).toEqual([429, '5']);
    expect(w.asked()).toBe(3);
    // What it read is everyone's; down again, it counts from the first.
    expect((await again(false)).status).toBe(200);
    w.down(); w.clock.now += 6000;
    expect(await (await again(true)).json()).toMatchObject({ attempts: 1, retry_after_s: 30 });
    expect(w.writes).toEqual([]);
  });

  it('gives the owner\'s retry only to the person signed in as the page\'s owner', async () => {
    const w = await world(900), kept = edge(w.clock), was = (globalThis as { caches?: unknown }).caches;
    (globalThis as { caches?: unknown }).caches = { default: kept.cache };
    try {
      w.shared.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(w.id);
      w.shared.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update('s'.repeat(32)).digest('hex'), 'p1', Date.now() + 1e6);
      const at = (cookie: string) => pages(new Request(`https://staging.tiffin.club/api/pages/${w.id}/live?retry=1`, { headers: { cookie } }), w.env, w.get);
      await at(''); await at('');
      expect(w.asked()).toBe(1);
      expect((await at('tf_sess=' + 's'.repeat(32)))!.status).toBe(200);
      expect(w.asked()).toBe(2);
    } finally { (globalThis as { caches?: unknown }).caches = was; }
  });

  it('says why a source gave nothing', async () => {
    const s = sourceOf(pipe('pg_a', 60)) as Source, why = async (get: () => Promise<Response>, src = s) => (await readSource(src, {}, get)).why;
    expect(await why(async () => new Response('', { status: 502 }))).toBe('http_502');
    expect(await why(async () => new Response(null, { status: 302, headers: { location: 'https://x.example' } }))).toBe('redirect');
    expect(await why(async () => { throw new DOMException('late', 'TimeoutError'); })).toBe('timeout');
    expect(await why(async () => new Response('<html>'))).toBe('not_json');
    expect(await why(async () => new Response(''))).toBe('empty');
    expect(await why(async () => new Response('{}'), { ...s, url: 'http://10.0.0.1/' })).toBe('blocked');
    expect(await why(async () => new Response('User-agent: *\nDisallow: /'), { kind: 'page', url: 'https://x.example/a', gives: ['x'] })).toBe('robots');
    expect(await why(async () => Response.json({ latitude: 1 }))).toBeUndefined();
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
