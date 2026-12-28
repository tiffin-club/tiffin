import { afterEach, describe, expect, it, vi } from 'vitest';
import core from '../src/core.js';
import { publishPage } from '../src/page/bundle.js';
import { pipesDue, WAIT_MS } from '../src/page/pipes.js';
import { align, tiffinFor } from '../src/track/align.js';
import whole from '../src/worker.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * A page kept from a public API is moved by its pipe a day apart, on every place: the core's own clock does it, with no model
 * and no key for one (src/page/pipes.ts). What has to be read and written again is left to the keeper, where there is one.
 */
const H = 3600_000, API = 'https://quakes.example/day.json';
function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)!, arrayBuffer: async () => new TextEncoder().encode(kept.get(k)).buffer } : null),
    list: async () => ({ objects: [], truncated: false }), delete: async () => undefined, head: async () => null,
  } as unknown as R2Bucket };
}
const pipe = (page: string, url = API) => ({ kind: 'api', url, gives: ['latest quake'], pick: ['mag'], into: { mag: 'mag' }, page });
async function world(place = '') {
  const shared = d1(), { r2, kept } = bucket(), env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club', ...(place ? { PLACE: place } : {}) };
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const add = async (subject: string, sources: (page: string) => unknown[]) => {
    const t = (await tiffinFor(shared.db, 'p1', { subject }, place)) as { id: string };
    const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: subject, html: floorPage(subject), data: { mag: 4 } }, async () => new Response('', { status: 404 }), 'app:Claude');
    const id = (page as { id: string }).id;
    expect(await align(shared.db, 'p1', { tiffin: t.id, upkeep: { grows: 'one', watch: [subject], note: 'Kept.', sources: sources(id) }, cadence: 'daily' }, place)).not.toHaveProperty('error');
    shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 50 * H, t.id);
    return { tiffin: t.id, page: id };
  };
  const row = (id: string) => shared.raw.prepare('SELECT kept_at, seen FROM tracks WHERE id = ?').get(id) as { kept_at: number; seen: string | null };
  return { env, add, row, data: (id: string) => JSON.parse(kept.get(`pages/${id}/data.json`)!) as { mag: number } };
}
const answers = (mag: number, ok = true) => vi.fn(async (u: RequestInfo | URL) => (ok && String(u) === API ? Response.json({ mag }) : new Response('no', { status: 503 })));
const tick = async (worker: typeof core, env: object) => {
  const waits: Promise<unknown>[] = [];
  await worker.scheduled({} as ScheduledController, { ...env, ASSETS: {} } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p.catch(() => undefined)) } as never);
  await Promise.all(waits);
};
afterEach(() => vi.unstubAllGlobals());

describe('the pipes\' clock', () => {
  it('moves a due page on staging and production, whose worker is the core alone', async () => {
    const w = await world(), a = await w.add('Quakes', (p) => [pipe(p)]);
    vi.stubGlobal('fetch', answers(5.1));
    await tick(core, w.env);
    expect(w.data(a.page)).toEqual({ mag: 5.1 });
    expect(w.row(a.tiffin).kept_at).toBeGreaterThan(Date.now() - H);
    // Kept today: the next tick reads nothing.
    const later = answers(6);
    vi.stubGlobal('fetch', later);
    await tick(core, w.env);
    expect(later).not.toHaveBeenCalled();
  });

  it('moves Hermes\'s own on Hermes\'s clock, which has no key for a model, and staging\'s not there', async () => {
    const h = await world('hermes'), a = await h.add('Probe', (p) => [pipe(p)]);
    vi.stubGlobal('fetch', answers(7));
    await tick(core, { ...h.env, PLACE: undefined });
    expect(h.data(a.page)).toEqual({ mag: 4 });
    await tick(whole, h.env);
    expect(h.data(a.page)).toEqual({ mag: 7 });
  });

  it('gives a page the number in the kind it holds it in: one in quotes was refused each day, and said to be kept', async () => {
    const w = await world(), a = await w.add('Quakes', (p) => [pipe(p)]);
    await w.env.R2.put(`pages/${a.page}/data.json`, '{"mag":"4.0"}');
    expect(await pipesDue(w.env, Date.now(), answers(5.1) as never)).toEqual([{ tiffin: a.tiffin, read: true, moved: 1 }]);
    expect(w.data(a.page)).toEqual({ mag: '5.1' });
  });

  it('leaves a tiffin that only a model could keep as it is, unkept', async () => {
    const w = await world(), a = await w.add('News', () => [{ kind: 'feed', url: 'https://news.example/feed', gives: ['news'] }]), was = w.row(a.tiffin).kept_at;
    const get = answers(1);
    expect(await pipesDue(w.env, Date.now(), get as never)).toEqual([]);
    expect(get).not.toHaveBeenCalled();
    expect(w.row(a.tiffin).kept_at).toBe(was);
  });

  it('asks an API that did not answer again in three hours, never saying the page was kept, and holds up no other', async () => {
    const w = await world(), down = await w.add('Down', (p) => [pipe(p, 'https://down.example/x.json')]), up = await w.add('Up', (p) => [pipe(p)]), was = w.row(down.tiffin).kept_at, now = Date.now(), get = answers(5) as never;
    expect(await pipesDue(w.env, now, get)).toEqual([{ tiffin: down.tiffin, read: false, moved: 0 }, { tiffin: up.tiffin, read: true, moved: 1 }]);
    expect(w.row(down.tiffin).kept_at).toBe(was);
    expect(await pipesDue(w.env, now + H, get)).toEqual([]);
    expect(await pipesDue(w.env, now + WAIT_MS + 1, get)).toEqual([{ tiffin: down.tiffin, read: false, moved: 0 }]);
  });
});
