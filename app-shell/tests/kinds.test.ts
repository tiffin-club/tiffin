import { describe, expect, it } from 'vitest';
import { feed } from '../src/page/feed.js';
import { publishPage } from '../src/page/bundle.js';
import { fansOf, kindsOf } from '../src/page/kinds.js';
import type { Drawer } from '../src/page/kinds.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/* The Lounge gone into by kind: what a work is, is what the one who put it up and their AI said of it, and nothing here guesses. */
describe('a work is of the kinds it was said to be', () => {
  it('by its tags whole, its slides and its open source, in one order', () => {
    expect(kindsOf({ tags: ['VFX', '3d game', 'Motion-Graphics', 'architecture'] })).toEqual(['vfx', 'games', 'architecture', 'motion']);
    expect(kindsOf({ tags: ['게임'] })).toEqual(['games']);
    expect(kindsOf({ tags: ['모션그래픽', '건축'] })).toEqual(['architecture', 'motion']);
    expect(kindsOf({ slides: true, sources: true })).toEqual(['carousels', 'opensource']);
  });
  it('and by nothing near it', () => {
    expect(kindsOf({ tags: ['software architecture', 'gamelan', 'game theory', 'slow motion', '3d', 'open source'] })).toEqual([]);
    expect(kindsOf({})).toEqual([]);
  });
  it('a row shows three of its own, and no work twice while another is there', () => {
    const w = (id: string, ...kinds: ReturnType<typeof kindsOf>) => ({ id, kinds });
    expect(fansOf([w('a', 'vfx', 'games'), w('b', 'vfx'), w('c', 'games'), w('d', 'games'), w('e', 'games')]).map((k) => [k.id, k.of.map((x) => x.id)])).toEqual([['vfx', ['a', 'b']], ['games', ['c', 'd', 'e']]]);
    expect(fansOf([w('a', 'vfx', 'games')]).map((k) => [k.id, k.of.length])).toEqual([['vfx', 1], ['games', 1]]);
  });
});

const ORIGIN = 'https://staging.tiffin.club';
async function world() {
  const { db, raw } = d1(), kept = new Map<string, unknown>();
  const R2 = { put: async (k: string, v: unknown) => { kept.set(k, v); return {}; }, head: async () => null, get: async (k: string) => (kept.has(k) ? { text: async () => String(kept.get(k)), arrayBuffer: async () => new ArrayBuffer(0) } : null), list: async () => ({ objects: [], truncated: false }), delete: async () => undefined };
  const env = { DB: db, R2, APP_ORIGIN: ORIGIN } as never as Parameters<typeof publishPage>[0];
  for (const p of ['Ana', 'Ben']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  let n = 0;
  const put = async (who: string, more: object, up = true): Promise<string> => {
    const id = ((await publishPage(env, who, { subject: 'Harbour', title: `Harbour ${++n}`, html: floorPage(`<p>harbour ${n}</p>`), ...more }, fetch, 'app:Claude')) as unknown as [{ id: string }])[0].id;
    raw.prepare('UPDATE pages SET lounge_at = ? WHERE id = ?').run(up ? n : null, id); return id;
  };
  const get = async <T>(path: string): Promise<T> => (await (await feed(new Request(ORIGIN + path), env as never))!.json()) as T;
  return { raw, put, get, listed: async (q = '') => (await get<{ pages: { id: string; kinds?: string[] }[] }>('/api/feed?tab=lounge' + q)).pages };
}
const D3 = { name: 'd3', url: 'https://github.com/d3/d3', license: 'ISC' }, THREE = { name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' };

describe('the Lounge of one kind', () => {
  it('lists the works said to be of it, past the ones the whole Lounge shows, and no other', async () => {
    const w = await world(), old = await w.put('Ana', { tags: ['architecture'] }), game = await w.put('Ben', { tags: ['puzzle game'], category: 'culture' });
    await w.put('Ana', { title: 'A game of chess', category: 'games', tags: ['chess'] }); await w.put('Ana', { tags: ['architecture'] }, false);
    // Sixty newer ones: the whole Lounge ends before the first.
    const row = w.raw.prepare('SELECT * FROM pages WHERE id = ?').get(game) as Record<string, string | number | null>, cols = Object.keys(row);
    for (let i = 0; i < 60; i++) w.raw.prepare(`INSERT INTO pages (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => (c === 'id' ? `pg_more${i}` : c === 'lounge_at' ? 1000 + i : c === 'feat' ? null : row[c]!)));
    expect((await w.listed()).some((p) => p.id === old)).toBe(false);
    expect((await w.listed('&kind=architecture')).map((p) => [p.id, p.kinds])).toEqual([[old, ['architecture']]]);
    expect((await w.listed('&kind=games')).map((p) => p.id)).toEqual([game]);
    expect((await w.listed('&kind=nothing')).length).toBe(60);
  });
  it('the drawer has the kinds that hold a work, whose projects and makers stand under them', async () => {
    const w = await world(), a = await w.put('Ana', { tags: ['vfx'], open_source: [D3, THREE] }), b = await w.put('Ben', { open_source: [D3] });
    await w.put('Ben', { tags: ['motion graphics'], open_source: [{ ...D3, name: 'mine alone', url: 'https://github.com/x/y' }] }, false);
    const d = await w.get<Drawer>('/api/drawer');
    expect(d.kinds.map((k) => [k.id, k.of.map((x) => x.id)])).toEqual([['vfx', [a]], ['opensource', [b, a]]]);
    expect([d.libs, d.people.map((p) => [p.page, p.name])]).toEqual([[{ url: D3.url, name: 'd3' }], [[b, 'Ben'], [a, 'Ana']]]);
  });
});
