import { describe, expect, it } from 'vitest';
import { besideList, foundOf, indexFound } from '../src/page/found.js';
import { sourcesFor } from '../src/page/drawer.js';
import { FOUND, withList } from '../src/page/opensource.js';
import type { OpenSource } from '../src/page/terms.js';
import { d1 } from './d1.js';

const THREE: OpenSource = { name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' }, D3: OpenSource = { name: 'D3', url: 'https://github.com/d3/d3', license: 'ISC' };
const world = () => {
  const { db, raw } = d1(); raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('ana', 'a@x', 'Ana', '', 0)").run(); raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'ana', 's', 'S', 0, 0)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at) VALUES ('pg_1', 'tr_1', 'ana', 'P', '#000000', 0, 0)").run();
  return { db, rows: () => raw.prepare("SELECT url, pos FROM page_open_sources WHERE page_id = 'pg_1' ORDER BY pos").all() as { url: string; pos: number }[] };
};
describe('the open source read in a page\'s own code', () => {
  it('is what its html and its scripts load', async () => {
    const has: Record<string, string> = { 'pages/pg_1/index.html': "<script type=module>import 'three'</script>", 'pages/pg_1/assets/a.js': 'import "https://esm.sh/d3@7"', 'pages/pg_1/assets/b.png': 'https://esm.sh/vue' };
    const r2 = { get: async (k: string) => (k in has ? { text: async () => has[k]! } : null), list: async ({ prefix }: { prefix: string }) => ({ objects: Object.keys(has).filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: has[key]!.length })) }) } as unknown as R2Bucket;
    expect(await foundOf(r2, 'pg_1', 1)).toEqual([THREE, D3]); expect(await foundOf(r2, 'pg_gone', 1)).toEqual([]);
  });
  it('is said beside the list only where the list does not name it, however it is spelt there', () => {
    expect(besideList([THREE, D3], [{ name: 'Three', url: 'https://github.com/MrDoob/Three.js' }])).toEqual([D3]); expect(besideList([THREE], [{ name: 'three.js', url: 'https://github.com/ana/my-three' }])).toEqual([]);
  });
  it('stands in the index after what its maker said, goes with the code, and is never taken for the list', async () => {
    const { db, rows } = world(); await db.batch(withList(db, 'pg_1', [D3], 1)); await indexFound(db, 'pg_1', [THREE, D3]);
    expect(rows()).toEqual([{ url: 'https://github.com/d3/d3', pos: 0 }, { url: 'https://github.com/mrdoob/three.js', pos: FOUND }]); expect((await sourcesFor(db, ['pg_1'])).get('pg_1')?.map((s) => s.name)).toEqual(['D3']);
    await db.batch(withList(db, 'pg_1', [THREE], 2)); expect(rows()).toEqual([{ url: 'https://github.com/mrdoob/three.js', pos: 0 }]); await indexFound(db, 'pg_1', []); expect(rows().length).toBe(1);
  });
});
