import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Rail, Rails } from '../src/model/ask.js';
import { publishPage } from '../src/page/bundle.js';
import { align, tiffinFor } from '../src/track/align.js';
import { keepDue } from '../src/keep/keeper.js';
import { keepOfHtml, pipeInto, sourceOf } from '../src/track/sources.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Owner 2026-12-20 ("모델 없이 API 값을 바로 꽂는 모드", Phase 2 item 9): an API-shaped page is kept by a pipe. The keeper reads the
 * API and copies the picked values into the page's data by the mapping agreed at upload, and asks no model; a model is kept
 * for what has to be read and written again.
 */
const H = 3600_000;
function bucket() {
  const kept = new Map<string, string>();
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? v : new TextDecoder().decode(v as Uint8Array)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null),
  } as unknown as R2Bucket };
}
let quake = { features: [{ properties: { mag: 5.1, place: 'off Hokkaido', time: 1 } }] };
const get = async (u: string): Promise<Response> => u === 'https://quakes.example/day.json' ? Response.json(quake) : new Response('no', { status: 404 });
function model() {
  const sent: unknown[] = [];
  const rail: Rail = { chat: async (q) => { sent.push(q); return { text: JSON.stringify({ pages: [], add: null, ask: null }) }; } };
  return { sent, rails: { house: rail } as Rails };
}

describe('a pipe keeps a page from its API with no model', () => {
  it('takes only an api with picks, one page, and fields from what it picks', () => {
    const ok = { kind: 'api', url: 'https://quakes.example/day.json', gives: ['latest quake'], pick: ['features.0.properties.mag'], into: { mag: 'features.0.properties.mag' }, page: 'pg_abc' };
    expect(sourceOf(ok)).toMatchObject({ into: { mag: 'features.0.properties.mag' }, page: 'pg_abc' });
    expect(sourceOf({ ...ok, into: { mag: 'features.0.properties.place' } })).toBeNull();
    expect(sourceOf({ ...ok, kind: 'feed' })).toBeNull();
    expect(sourceOf({ ...ok, page: 'tr_x' })).toBeNull();
    expect(sourceOf({ ...ok, page: undefined })).toBeNull();
  });
  it('sets each mapped field, leaves the rest, and says when nothing moved', () => {
    const into = { 'quake.mag': 'm', where: 'p' };
    expect(pipeInto({ quake: { mag: 4 }, where: 'x', keep: 1 }, JSON.stringify({ m: 5.1, p: 'off Hokkaido' }), into)).toEqual({ quake: { mag: 5.1 }, where: 'off Hokkaido', keep: 1 });
    expect(pipeInto({ quake: { mag: 5.1 }, where: 'off Hokkaido' }, JSON.stringify({ m: 5.1, p: 'off Hokkaido' }), into)).toBeNull();
    expect(pipeInto({ where: 'x' }, JSON.stringify({ m: null, p: null }), into)).toBeNull();
    expect(pipeInto({}, 'not json', into)).toBeNull();
  });
  it('moves the page when the API moves, and asks the model nothing', async () => {
    const shared = d1(), { r2, kept } = bucket();
    shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club' };
    const t = (await tiffinFor(shared.db, 'p1', { subject: 'Quakes' }, '')) as { id: string };
    const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'Latest quake', html: floorPage('q'), data: { mag: 4.0, where: 'somewhere' } }, get, 'app:Claude');
    const id = (page as { id: string }).id;
    const upkeep = { grows: 'one', watch: ['Latest quake'], note: 'Kept by a pipe.', sources: [{ kind: 'api', url: 'https://quakes.example/day.json', gives: ['latest quake'], pick: ['features.0.properties.mag', 'features.0.properties.place'], into: { mag: 'features.0.properties.mag', where: 'features.0.properties.place' }, page: id }] };
    expect(await align(shared.db, 'p1', { tiffin: t.id, upkeep, cadence: 'daily' }, '')).not.toHaveProperty('error');
    shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, t.id);
    const m = model();
    const [r] = await keepDue(env, Date.now(), { rails: () => m.rails, get });
    expect(r).toMatchObject({ outcome: 'kept', changed: 1, piped: 1, quiet: true });
    expect(m.sent).toHaveLength(0);
    expect(JSON.parse(kept.get(`pages/${id}/data.json`)!)).toEqual({ mag: 5.1, where: 'off Hokkaido' });
    // A day on, the same answer: nothing moves, and still no model.
    shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, t.id);
    const [same] = await keepDue(env, Date.now(), { rails: () => m.rails, get });
    expect(same).toMatchObject({ outcome: 'kept', changed: 0, quiet: true });
    // The API moves: the page moves with it.
    quake = { features: [{ properties: { mag: 6.2, place: 'near Chile', time: 2 } }] };
    shared.raw.prepare('UPDATE tracks SET kept_at = ? WHERE id = ?').run(Date.now() - 25 * H, t.id);
    const [moved] = await keepDue(env, Date.now(), { rails: () => m.rails, get });
    expect(moved).toMatchObject({ changed: 1, piped: 1 });
    expect(m.sent).toHaveLength(0);
    expect(JSON.parse(kept.get(`pages/${id}/data.json`)!)).toEqual({ mag: 6.2, where: 'near Chile' });
  });
  it('is agreed at upload: publish_page takes keep, and the tiffin is kept from that API daily', () => {
    const mcp = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(mcp).toMatch(/keep: \{ type: 'object', description: 'Optional, and the way to keep a page whose data comes from a public JSON API with no key/);
    expect(mcp).toMatch(/required: \['url', 'gives', 'pick', 'into'\]/);
    expect(mcp).toMatch(/sourceOf\(\{ kind: 'api', url: k\.url, gives: k\.gives, pick: k\.pick, into: k\.into, page, every: k\.every \}\)/);
  });
  it('can be declared in the page itself, for an agent whose app sends no keep', () => {
    const k = { url: 'https://quakes.example/day.json', gives: ['latest quake'], pick: ['features.0.properties.mag'], into: { mag: 'features.0.properties.mag' } };
    expect(keepOfHtml(`<head><script type="application/json" id="tiffin-keep">${JSON.stringify(k)}</script></head><body></body>`)).toEqual(k);
    expect(keepOfHtml('<script type="application/json" id="tiffin-keep">{nope</script>')).toBeNull();
    expect(keepOfHtml('<body>no keep</body>')).toBeNull();
    const mcp = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(mcp).toMatch(/typeof given\.html === 'string' \? keepOfHtml\(given\.html\)/);
    expect(mcp).toMatch(/id=\\?"tiffin-keep\\?"/);
  });
  it('fills the page from its API the moment the pipe is agreed, still with no model', async () => {
    const { pipeFor } = await import('../src/connector/mcp.js');
    const shared = d1(), { r2, kept } = bucket();
    shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    const env = { DB: shared.db, R2: r2, APP_ORIGIN: 'https://staging.tiffin.club' };
    const t = (await tiffinFor(shared.db, 'p1', { subject: 'Quakes now' }, '')) as { id: string };
    const [page] = await publishPage(env, 'p1', { tiffin: t.id, title: 'Latest quake', html: floorPage('q'), data: { mag: 1, where: 'sent with' } }, get, 'app:Claude');
    const id = (page as { id: string }).id;
    quake = { features: [{ properties: { mag: 5.4, place: 'off Java', time: 3 } }] };
    const said = await pipeFor(env, 'p1', id, t.id, 'Latest quake', { url: 'https://quakes.example/day.json', gives: ['latest quake'], pick: ['features.0.properties.mag', 'features.0.properties.place'], into: { mag: 'features.0.properties.mag', where: 'features.0.properties.place' } }, get);
    expect(said).toMatch(/its data was filled from the API now/);
    expect(JSON.parse(kept.get(`pages/${id}/data.json`)!)).toEqual({ mag: 5.4, where: 'off Java' });
    const kept_ = (await tiffinFor(shared.db, 'p1', { id: t.id }, '')) as { upkeep: { sources: { page?: string }[] } };
    expect(kept_.upkeep.sources[0]!.page).toBe(id);
  });
});

