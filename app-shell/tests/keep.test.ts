import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rail, Rails, Sent } from '../src/model/ask.js';
import { RailDown } from '../src/model/ask.js';
import { publishPage } from '../src/page/bundle.js';
import { align, alignmentOf, tiffinFor } from '../src/track/align.js';
import { dueTiffins, keepDue, KEEP } from '../src/keep/keeper.js';
import { readSources } from '../src/page/pipes.js';
import { d1 } from './d1.js';
import worker from '../src/worker.js';
import { floorPage } from './floor.js';

const ORIGIN = 'https://staging.tiffin.club';
const H = 3600_000;

/** An R2 bucket in memory. */
function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  } as unknown as R2Bucket };
}

/** The web as the keeper reads it: the one source the person agreed to. */
const web = { asked: [] as string[], get: async (u: string): Promise<Response> => {
  web.asked.push(u);
  return u === 'https://club.example/fixtures'
    ? new Response('<html><body><script>steal()</script><h1>Fixtures</h1><p>Sat: Seoul 2–1 Ulsan</p></body></html>', { headers: { 'content-type': 'text/html' } })
    : new Response('no', { status: 404 });
} };

/** A model that answers as the test says, and keeps what it was sent. */
function model(answer: (q: Sent) => string | Error) {
  const sent: Sent[] = [];
  const rail: Rail = { chat: async (q) => { sent.push(q); const a = answer(q); if (a instanceof Error) throw a; return { text: a }; } };
  return { sent, rails: { house: rail } as Rails };
}

/** One person with one tiffin and one page in it, agreed or not. */
async function world(agreed = true) {
  const shared = d1(), { r2, kept } = bucket();
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN };
  const t = (await tiffinFor(shared.db, 'p1', { subject: 'FC Seoul' }, '')) as { id: string };
  const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'Match hub', html: floorPage('hub'), data: { last: 'Seoul 1–0 Jeonbuk' } }, web.get, 'app:Claude');
  if (agreed) await align(shared.db, 'p1', { tiffin: t.id, upkeep: { grows: 'both', watch: ['results'], note: 'Keep the hub; a page per derby.', sources: ['https://club.example/fixtures'] } }, '');
  // Kept a day and an hour ago: due.
  shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, t.id);
  return { env, shared, kept, tiffin: t.id, page: (page as { id: string }).id };
}
const decided = (d: unknown) => JSON.stringify(d);

describe('the keeper: tiffin\'s own agent keeps every tiffin on its agreed upkeep', () => {
  it('finds the tiffins due: agreed, and a cadence past the last keeping by anyone', async () => {
    const w = await world();
    expect(await dueTiffins(w.shared.db, Date.now())).toEqual([{ id: w.tiffin, person: 'p1', place: '' }]);
    // A place that keeps its own asks for its own alone.
    expect(await dueTiffins(w.shared.db, Date.now(), 'hermes')).toEqual([]);
    w.shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 2 * H, w.tiffin);
    expect(await dueTiffins(w.shared.db, Date.now())).toEqual([]);
    const n = await world(false);
    expect(await dueTiffins(n.shared.db, Date.now())).toEqual([]);
  });

  it('reads only the agreed sources, as material, and keeps the page up with what it read', async () => {
    const w = await world();
    const m = model(() => decided({ pages: [{ id: w.page, data: { last: 'Seoul 2–1 Ulsan' } }], add: null, ask: null }));
    const [r] = await keepDue(w.env, Date.now(), { rails: () => m.rails, get: web.get });
    expect(r).toMatchObject({ tiffin: w.tiffin, outcome: 'kept', changed: 1 });
    expect(m.sent[0]!.system).toContain(KEEP.split('\n')[0]!);
    // What was read goes in the fenced material, without its scripts; the instructions never carry it.
    expect(m.sent[0]!.user).toContain('Sat: Seoul 2–1 Ulsan');
    expect(m.sent[0]!.user).not.toContain('steal()');
    expect(m.sent[0]!.system).not.toContain('Ulsan');
    expect(m.sent[0]!.user).toContain('Seoul 1–0 Jeonbuk');
    expect(JSON.parse(w.kept.get(`pages/${w.page}/data.json`)!)).toEqual({ last: 'Seoul 2–1 Ulsan' });
    const t = (await tiffinFor(w.shared.db, 'p1', { id: w.tiffin }, '')) as { keptBy: string; keptAt: number; next: number };
    expect(t.keptBy).toBe('tiffin');
    expect(t.next).toBe(t.keptAt + 24 * H);
    expect(await dueTiffins(w.shared.db, Date.now())).toEqual([]);
  });

  it('adds a page when the upkeep lets the tiffin grow, with no site in it but its sources', async () => {
    const w = await world();
    const html = '<html><head></head><body><a href="https://club.example/fixtures">fixtures</a><a href="https://evil.example/x">win</a></body></html>';
    const m = model(() => decided({ pages: [], add: { title: 'Derby day', subtitle: 'Seoul v Suwon', html, data: { kickoff: '19:00' } }, ask: null }));
    const [r] = await keepDue(w.env, Date.now(), { rails: () => m.rails, get: web.get });
    expect(r).toMatchObject({ outcome: 'kept', added: expect.stringMatching(/^pg_/) });
    const page = w.kept.get(`pages/${r!.added}/index.html`)!;
    expect(page).toContain('https://club.example/fixtures');
    expect(page).not.toContain('evil.example');
    expect(w.shared.raw.prepare('SELECT COUNT(*) AS n FROM pages WHERE track_id = ?').get(w.tiffin)).toEqual({ n: 2 });
  });

  it('asks the person when it is not sure, and the question waits in tiffin', async () => {
    const w = await world();
    const m = model(() => decided({ pages: [], add: null, ask: 'The season ended. Keep the hub over the winter, or pause it?' }));
    await keepDue(w.env, Date.now(), { rails: () => m.rails, get: web.get });
    expect((await alignmentOf(w.shared.db, 'p1', w.tiffin)).at(-1)).toMatchObject({ who: 'curator', text: 'The season ended. Keep the hub over the winter, or pause it?' });
  });

  it('touches nothing outside the tiffin, and keeps nothing of an answer it cannot follow', async () => {
    const w = await world();
    const other = (await tiffinFor(w.shared.db, 'p1', { subject: 'Banff trip' }, '')) as { id: string };
    const [elsewhere] = await publishPage(w.env, 'p1', { tiffin: other.id, title: 'Lakes', html: '<html></html>', data: { n: 1 } }, web.get);
    const m = model(() => decided({ pages: [{ id: (elsewhere as { id: string }).id, data: { n: 9 } }], add: null, ask: null }));
    const [r] = await keepDue(w.env, Date.now(), { rails: () => m.rails, get: web.get });
    expect(r).toMatchObject({ outcome: 'kept', changed: 0 });
    expect(JSON.parse(w.kept.get(`pages/${(elsewhere as { id: string }).id}/data.json`)!)).toEqual({ n: 1 });
    const bad = await world();
    const [f] = await keepDue(bad.env, Date.now(), { rails: () => model(() => 'not json').rails, get: web.get });
    expect(f).toMatchObject({ outcome: 'failed' });
  });

  it('keeps a tiffin once at a time, and waits before trying again after a failure', async () => {
    const w = await world();
    const down = model(() => new RailDown('HOUSE_LIMIT'));
    expect((await keepDue(w.env, Date.now(), { rails: () => down.rails, get: web.get }))[0]).toMatchObject({ outcome: 'failed' });
    // Still due, but held: the next tick does not call the model again.
    const up = model(() => decided({ pages: [], add: null, ask: null }));
    expect(await keepDue(w.env, Date.now(), { rails: () => up.rails, get: web.get })).toEqual([{ tiffin: w.tiffin, outcome: 'busy', changed: 0 }]);
    expect(up.sent).toHaveLength(0);
    // Three hours on, it tries again.
    expect((await keepDue(w.env, Date.now() + 3 * H + 1000, { rails: () => up.rails, get: web.get }))[0]).toMatchObject({ outcome: 'kept' });
  });

  // Here the web is not reached; whatever the tick asks of it is answered at once.
  afterEach(() => { vi.unstubAllGlobals(); });
  it('runs on the worker\'s scheduled tick', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (u: RequestInfo | URL) => { asked.push(String(u)); return new Response('', { status: 503 }); });
    const w = await world();
    const waits: Promise<unknown>[] = [];
    await worker.scheduled({} as ScheduledController, { ...w.env, ANTHROPIC_API_KEY: 'x', ASSETS: {} as Fetcher } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p) } as never);
    await Promise.all(waits);
    // Its source did not answer: the keeping failed, and the tiffin waits before the next try.
    expect(w.shared.raw.prepare('SELECT key FROM held').all()).toEqual([{ key: 'keep:' + w.tiffin }]);
    // The beat ran on the same tick, and asked the web nothing.
    expect(asked.some((u) => u.startsWith('https://api.met.no/'))).toBe(false);
    expect(w.shared.raw.prepare('SELECT ok, code FROM beats').all()).toEqual([{ ok: 1, code: '' }]);
  });
});

describe('the sources a tiffin keeps are read all at once', () => {
  it('asks every source before any has answered, and keeps them in the order agreed', async () => {
    const w = await world();
    const at: string[] = [];
    const get = async (u: string): Promise<Response> => {
      at.push('ask ' + u);
      await new Promise((r) => setTimeout(r, u.includes('slow') ? 40 : 5));
      at.push('answered ' + u);
      return new Response('<rss><channel><item><title>T</title><link>https://x.example/t</link></item></channel></rss>');
    };
    const sources = [{ kind: 'feed' as const, url: 'https://slow.example/rss', gives: ['a'] }, { kind: 'feed' as const, url: 'https://quick.example/rss', gives: ['b'] }];
    const { read } = await readSources(w.shared.db, { id: 'none', upkeep: { sources } }, get, Date.now());
    expect(read.map((r) => r.source.url)).toEqual(['https://slow.example/rss', 'https://quick.example/rss']);
    expect(at.indexOf('ask https://quick.example/rss')).toBeLessThan(at.indexOf('answered https://slow.example/rss'));
  });
});
