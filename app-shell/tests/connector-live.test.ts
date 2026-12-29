import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { setPipe } from '../src/page/pipe.js';
import { publishPage } from '../src/page/bundle.js';
import { tiffinFor } from '../src/track/align.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';
import { told } from './told.js';

/*
 * Owner 2026-12-21: the infrastructure is in tiffin, and the example goes up through MCP ("인프라 갖추고 예시는 mcp로
 * 올리는것임"). So an agent's keep can name every, and the page it uploads is live, held to the same floor.
 */
const ISS = 'https://api.wheretheiss.at/v1/satellites/25544';
async function world() {
  const shared = d1(), kept = new Map<string, string>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
    list: async () => ({ objects: [] }),
  } as unknown as R2Bucket;
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club' };
  const t = (await tiffinFor(shared.db, 'p1', { subject: 'ISS' }, '')) as { id: string };
  const get = async (u: string): Promise<Response> => u === ISS ? Response.json({ latitude: 10, longitude: 20 }) : new Response('no', { status: 404 });
  const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'ISS overhead', html: floorPage('iss'), data: { lat: 0, lon: 0 } }, get, 'app:Claude');
  return { shared, env, t, get, id: (page as { id: string }).id };
}
const upkeepOf = (w: Awaited<ReturnType<typeof world>>) => JSON.parse((w.shared.raw.prepare('SELECT upkeep FROM tracks WHERE id = ?').get(w.t.id) as { upkeep: string }).upkeep) as { sources: { every?: number }[] };

describe('an agent makes a live page through the connector', () => {
  it('keeps every from keep, and says the page is live; one faster than the floor is refused', async () => {
    const w = await world();
    const keep = { url: ISS, gives: ['where the ISS is'], pick: ['latitude', 'longitude'], into: { lat: 'latitude', lon: 'longitude' } };
    expect(await setPipe(w.env, 'p1', w.id, w.t.id, 'ISS overhead', { ...keep, every: 10 }, w.get)).toEqual({ ok: false, error: 'BAD_KEEP', why: 'every must be 30 to 3600 seconds, or left out for a page kept daily' });
    const r = await setPipe(w.env, 'p1', w.id, w.t.id, 'ISS overhead', { ...keep, every: 30 }, w.get);
    expect(upkeepOf(w).sources[0]!.every).toBe(30);
    expect(r.ok && r.text).toMatch(/Live: while someone watches it, tiffin reads the API every 30 s/);
  });

  it('keeps a page with no every daily, as before', async () => {
    const w = await world();
    const r = await setPipe(w.env, 'p1', w.id, w.t.id, 'ISS overhead', { url: ISS, gives: ['where the ISS is'], pick: ['latitude'], into: { lat: 'latitude' } }, w.get);
    expect(upkeepOf(w).sources[0]).not.toHaveProperty('every');
    expect(r.ok && r.text).toMatch(/every 없음 \(일일 keep\) — new pipe$/);
    expect(r.ok && r.text).not.toMatch(/Live/);
  });

  it('tells the agent how: keep.every in publish_page, and tiffin.live in the page', async () => {
    const keep = (await told()).tools.get('publish_page')!.inputSchema.properties.keep!;
    expect(keep.properties!.every).toMatchObject({ type: 'integer', minimum: 30, maximum: 3600, description: expect.stringMatching(/^Optional, for a live page/) });
    expect(readFileSync(new URL('../src/connector/frame.ts', import.meta.url), 'utf8')).toMatch(/tiffin\.live\(function \(data, said\) \{\.\.\.\}\)/);
  });
});
