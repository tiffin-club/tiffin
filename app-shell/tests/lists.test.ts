import { describe, expect, it } from 'vitest';
import { feed } from '../src/page/feed.js';
import { saving } from '../src/page/saved.js';
import { stores } from '../src/store/routes.js';
import { d1 } from './d1.js';

/* The lists stand on uploaded pages alone (src/page/feed.ts); a place that also makes tiffins from stores hands those in. */
const page = 'pg_aaaaaaaaaaaa1', at = (path: string, body?: unknown) =>
  new Request('https://t.test' + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1' }, ...(body ? { body: JSON.stringify(body) } : {}) });
function world() {
  const s = d1();
  s.raw.exec("INSERT INTO people (id, email, name, picture, created_at, agreed_at) VALUES ('pn_a', 'a@t.test', 'Ada', '', 0, 0)");
  s.raw.exec("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_a', 'pn_a', 'k', 'Knits', 1, 1)");
  s.raw.exec(`INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, lounge_at, origin, place) VALUES ('${page}', 'tr_a', 'pn_a', 'One', '#111111', 5, 5, 5, 'person', '')`);
  s.raw.exec(`INSERT INTO tiffins (id, origin, name, made_by, data, made_at) VALUES ('shop', 'https://shop.test', 'Shop', 'pn_a', '${JSON.stringify({ host: 'shop.test', mark: 'Shop', at: 'x', pieces: ['Mug'] })}', 9)`);
  return { DB: s.db };
}
const ids = async (r: Response | null): Promise<string[]> => ((await r!.json()) as { pages: { id: string }[] }).pages.map((p) => p.id);

describe('the lists', () => {
  it('hold the uploaded pages, and no store\'s, where no stores are handed in', async () => {
    expect(await ids(await feed(at('/api/feed'), world()))).toEqual([page]);
  });
  it('hold both, newest first, where they are', async () => {
    const house = [{ id: 'weather', title: 'W', tiffin: 'W', color: '', likes: 0 }];
    expect(await ids(await stores(at('/api/feed'), world(), house))).toEqual(['t-shop', 't-shop.1', page, 'weather']);
  });
  it('are asked by their own addresses alone', async () => {
    for (const path of ['/api/make', '/api/publish', '/play/t-shop', '/api/other']) expect(await feed(at(path), world()), path).toBeNull();
    expect(await saving(at('/play/f-aaaaaaaaaaaa'), world())).toBeNull();
    expect((await saving(at('/api/fork', { id: 't-shop' }), world()))!.status).toBe(401); // someone not signed in saves nothing
  });
});
