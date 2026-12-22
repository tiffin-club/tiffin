import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pipeFor } from '../src/connector/mcp.js';
import { publishPage } from '../src/page/bundle.js';
import { tiffinFor } from '../src/track/align.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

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
  const t = (await tiffinFor(shared.db, 'p1', { subject: 'ISS' })) as { id: string };
  const get = async (u: string): Promise<Response> => u === ISS ? Response.json({ latitude: 10, longitude: 20 }) : new Response('no', { status: 404 });
  const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'ISS overhead', html: floorPage('iss'), data: { lat: 0, lon: 0 } }, get, 'app:Claude');
  return { shared, env, t, get, id: (page as { id: string }).id };
}
const upkeepOf = (w: Awaited<ReturnType<typeof world>>) => JSON.parse((w.shared.raw.prepare('SELECT upkeep FROM tracks WHERE id = ?').get(w.t.id) as { upkeep: string }).upkeep) as { sources: { every?: number }[] };

describe('an agent makes a live page through the connector', () => {
  it('keeps every from keep, held to the floor, and says the page is live', async () => {
    const w = await world();
    const said = await pipeFor(w.env, 'p1', w.id, w.t.id, 'ISS overhead', { url: ISS, gives: ['where the ISS is'], pick: ['latitude', 'longitude'], into: { lat: 'latitude', lon: 'longitude' }, every: 10 }, w.get);
    expect(upkeepOf(w).sources[0]!.every).toBe(30);
    expect(said).toMatch(/Live: while someone watches it, tiffin reads the API every 30 s/);
  });

  it('keeps a page with no every daily, as before', async () => {
    const w = await world();
    const said = await pipeFor(w.env, 'p1', w.id, w.t.id, 'ISS overhead', { url: ISS, gives: ['where the ISS is'], pick: ['latitude'], into: { lat: 'latitude' } }, w.get);
    expect(upkeepOf(w).sources[0]).not.toHaveProperty('every');
    expect(said).not.toMatch(/Live/);
  });

  it('tells the agent how: keep.every in publish_page, and tiffin.live in the page', () => {
    const mcp = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(mcp).toMatch(/every: \{ type: 'integer', minimum: 30, maximum: 3600, description: 'Optional, for a live page/);
    expect(mcp).toMatch(/tiffin\.live\(function \(data, said\) \{\.\.\.\}\)/);
    expect(readFileSync(new URL('../../plugins/tiffin/skills/make-page/SKILL.md', import.meta.url), 'utf8')).toMatch(/`every` \(seconds, 30 at least\) for a live page/);
  });
});
