import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BUILD_META } from '../src/connector/buildmeta.js';
import { mcp } from '../src/connector/mcp.js';
import { sha } from '../src/connector/oauth.js';
import { publishPage } from '../src/page/bundle.js';
import { buildOf } from '../src/page/build.js';
import { shareCopy } from '../src/page/copy.js';
import { madeSaid } from '../src/page/meta.js';
import { nextOf } from '../src/page/next.js';
import { allowRemix } from '../src/page/remix.js';
import { detailsOf } from '../src/page/views.js';
import { costOf, timeOf, tookOf, tookSaid } from '../web/src/took.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Owner 2026-12-30: a work may say what it took to make, in its Details, to everyone. It is its maker's word: optional, never worked out by
 * tiffin, never carried to a spin-off, and never what keeps a page from going up.
 */
const ORIGIN = 'https://staging.tiffin.club', HTML = floorPage('<p>harbour at night</p>');
const TOKEN: Record<string, string> = { ana: 'a'.repeat(32), ben: 'b'.repeat(32) };
const ALL = { active_time_min: 76, total_tokens: 335_800_000, cache_hit_pct: 98.57, est_cost_usd: 173.3, threads: 12, pricing_basis: 'API standard rate estimate (excl. image/audio/hosting)', note: 'One thread per screen' };

function r2() {
  const kept = new Map<string, Uint8Array>(), bytes = (v: unknown): Uint8Array => (typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer)), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return { put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return { etag: etag(k) }; }, head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
    get: async (k: string) => { const v = kept.get(k); return v ? { text: async () => new TextDecoder().decode(v), json: async () => JSON.parse(new TextDecoder().decode(v)) as unknown, arrayBuffer: async () => v.slice().buffer, body: new Blob([v as never]).stream(), size: v.length, etag: etag(k), httpMetadata: {} } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.length, etag: etag(key) })), truncated: false }), delete: async (k: string | string[]) => { for (const x of [k].flat()) kept.delete(x); } } as never;
}

async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: r2(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) } as never as Parameters<typeof publishPage>[0] & { DB: D1Database; R2: R2Bucket };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['ana', 'ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family) VALUES (?, 'access', ?, 'c_1', ?, ?)").run(await sha(TOKEN[p]!), p, Date.now() + 1e9, p);
  }
  const call = async (who: string, name: string, args: unknown): Promise<string> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${TOKEN[who]}`, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: { content: { text: string }[] } }).result.content.map((c) => c.text).join('\n');
  const details = async (id: string, asker: string | null, version = 0) => detailsOf(env as never, (await db.prepare('SELECT * FROM pages WHERE id = ?').bind(id).first()) as never, asker, 0, version);
  const put = async (more: object = {}): Promise<string> => /id: (pg_[a-z0-9]+)/.exec(await call('ana', 'publish_page', { subject: 'Harbour', title: 'Night harbour', html: HTML, ...more }))![1]!;
  return { env, db, raw, call, details, put };
}

describe('what was sent, read field by field', () => {
  it('keeps what it should be, whole or a part of it, sent as an object or as its JSON', () => {
    expect(buildOf(ALL)).toEqual({ build: ALL, left: [] });
    expect(buildOf(JSON.stringify({ active_time_min: 5 }))).toEqual({ build: { active_time_min: 5 }, left: [] });
    expect(buildOf({ est_cost_usd: 0, cache_hit_pct: 0, note: '' })).toEqual({ build: { est_cost_usd: 0, cache_hit_pct: 0 }, left: [] });
  });
  it('leaves out each one that is not, and names it', () => {
    const { build, left } = buildOf({ active_time_min: 76, total_tokens: -1, cache_hit_pct: 101, est_cost_usd: '173', threads: 1.5, note: 'x'.repeat(121) });
    expect(build).toEqual({ active_time_min: 76 });
    expect(left.map((l) => l.split(':')[0])).toEqual(['total_tokens', 'cache_hit_pct', 'est_cost_usd', 'threads', 'note']);
    for (const n of [NaN, Infinity, -5, 0, null, [], {}]) expect(buildOf({ active_time_min: n }).build, String(n)).toBeNull();
    for (const v of [7, [], 'two hours', { note: 'by hand' }, {}]) { const r = buildOf(v); expect(r.build).toBeNull(); expect(r.left).toHaveLength(1); }
  });
  it('says what a cost was worked out at only beside one, and shows no markup and nobody\'s contact', () => {
    expect(buildOf({ threads: 2, pricing_basis: 'list price' })).toEqual({ build: { threads: 2 }, left: ['pricing_basis: only with est_cost_usd'] });
    expect(buildOf({ threads: 2, note: '<b>Two</b>\u202e nights' }).build!.note).toBe('b Two /b nights');
    expect(buildOf({ threads: 2, note: 'Write to mina.park@harbourworks.io' }).build).toEqual({ threads: 2 });
  });
  it('names the model once: the one every upload says, and where it says none, the one named here', () => {
    expect(madeSaid({ model: 'claude-opus-5-6', build_meta: { model: 'another-1' } }).model).toBe('claude-opus-5-6');
    expect(madeSaid({ build_meta: { model: 'gemini-4-neon' } }).model).toBe('gemini-4-neon');
    expect(buildOf({ model: 'gemini-4-neon', threads: 1 }).build).toEqual({ threads: 1 });
  });
});

describe('what a work took to make', () => {
  it('comes with an upload and is told in its Details to anyone; a work that says nothing has nothing of it', async () => {
    const w = await world(), id = await w.put({ build_meta: ALL }), none = await w.put({ title: 'Quiet harbour', html: HTML.replace('night', 'rest') });
    for (const asker of [null, 'ben', 'ana']) { expect((await w.details(id, asker)).build).toEqual(ALL); expect(await w.details(none, asker)).not.toHaveProperty('build'); }
  });
  it('is not what an agent reports of its own run: that stays its owner\'s', async () => {
    const w = await world(), id = await w.put({ meta: { cost_usd: 3, ms: 60_000, tokens_in: 10 } });
    expect(await w.details(id, null)).not.toHaveProperty('build');
  });
  it('keeps no page back: what is wrong is left out, and the answer says which', async () => {
    const w = await world(), said = await w.call('ana', 'publish_page', { subject: 'Harbour', title: 'Night harbour', html: HTML, build_meta: { active_time_min: 76, est_cost_usd: -4, cache_hit_pct: 'most' } }), id = /id: (pg_[a-z0-9]+)/.exec(said)![1]!;
    expect((await w.details(id, null)).build).toEqual({ active_time_min: 76 });
    expect(said).toMatch(/build_meta: shown to everyone in its Details: active_time_min\.[\s\S]*- cache_hit_pct: [\s\S]*- est_cost_usd: /);
    expect(await w.call('ana', 'publish_page', { subject: 'Harbour', title: 'Day harbour', html: HTML.replace('night', 'noon'), build_meta: 'a while' })).toMatch(/id: pg_[\s\S]*nothing of it was kept/);
  });
  it('is said alone, changed whole and taken off by its maker, and by nobody else', async () => {
    const w = await world(), id = await w.put();
    expect(await w.call('ana', 'update_page', { id, build_meta: ALL })).toContain('Nothing else of it is changed');
    expect((await w.details(id, null)).build).toEqual(ALL);
    await w.call('ben', 'update_page', { id, build_meta: { threads: 9 } });
    await w.call('ana', 'update_page', { id, build_meta: { threads: -9 } });
    expect((await w.details(id, null)).build).toEqual(ALL);
    await w.call('ana', 'update_page', { id, build_meta: { threads: 3 } });
    expect((await w.details(id, null)).build).toEqual({ threads: 3 });
    await w.call('ana', 'update_page', { id, build_meta: '' });
    expect(await w.details(id, null)).not.toHaveProperty('build');
  });
  it('stays through a change that does not say it, goes up with one that does, and is of no version before', async () => {
    const w = await world(), id = await w.put({ build_meta: { threads: 1 } });
    await w.call('ana', 'update_page', { id, html: HTML.replace('night', 'dawn'), change_description: 'Dawn' });
    expect((await w.details(id, 'ana')).build).toEqual({ threads: 1 });
    expect(await w.details(id, 'ana', 1)).not.toHaveProperty('build');
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    expect(await w.call('ana', 'update_page', { id, html: HTML.replace('night', 'noon'), change_description: 'Noon', hold: true, build_meta: { threads: 2 } })).toMatch(/once this change is up: threads/);
    expect(await nextOf(w.db, id)).not.toBeNull();
    expect((await w.details(id, null)).build).toEqual({ threads: 1 });
  });
  it('is read on its Lounge copy too, and carried on to no spin-off', async () => {
    const w = await world(), id = await w.put({ build_meta: ALL });
    await shareCopy(w.env, 'ana', id);
    const copy = (w.raw.prepare("SELECT id FROM pages WHERE origin = 'share'").get() as { id: string }).id;
    expect((await w.details(copy, null)).build).toEqual(ALL);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id); await allowRemix(w.db, 'ana', id, true);
    const mine = /id: (pg_[a-z0-9]+)/.exec(await w.call('ben', 'copy_template', { page: id }))![1]!;
    expect(await w.details(mine, 'ben')).not.toHaveProperty('build');
  });
  it('is asked of an agent as a public thing it measured, the cost only where the person asked', () => {
    expect(BUILD_META.description).toMatch(/public/); expect(BUILD_META.description).toMatch(/never a guess/);
    expect(BUILD_META.properties.est_cost_usd.description).toMatch(/^Only where the person asked/);
    expect(BUILD_META).not.toHaveProperty('required');
  });
});

describe('how it is read', () => {
  it('in the units a person has for it', () => {
    expect([.2, 45, 60, 76, 1500, 61_234].map(timeOf)).toEqual(['1m', '45m', '1h', '1h 16m', '25h', '1,020h 34m']);
    expect([0, .001, 4, 173.3, 9436.4].map(costOf)).toEqual(['$0', '$0.01', '$4.00', '$173.30', '$9,436']);
    expect(tookOf(ALL).map((t) => [t.value, t.unit, t.est ?? false])).toEqual([['1h 16m', '', false], ['$173.30', '', true], ['335.8M', 'tokens', false], ['98.6%', 'cached', false], ['12', 'threads', false]]);
    expect([1, 950, 12_345, 999_960, 1_200_000_000].map((n) => tookOf({ total_tokens: n })[0]!.value)).toEqual(['1', '950', '12.3K', '1M', '1.2B']);
  });
  it('with nothing in the place of what was not said, and the estimate named as one', () => {
    expect(tookOf(undefined)).toEqual([]); expect(tookOf({})).toEqual([]);
    expect(tookSaid({ est_cost_usd: 4, threads: 1 })).toBe('estimated $4.00, 1 thread');
  });
});
