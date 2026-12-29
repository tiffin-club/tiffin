import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { feed } from '../src/page/feed.js';
import { byPosted } from '../src/store/routes.js';
import { keptPage } from './kept-page.js';

/*
 * Owner 12-18 (VC Lounge D2): a store's tiffin a curator posts stands in the Lounge by when it was posted, among the
 * pages sent from Mine, not after all of them. Its cover and product pages stay together.
 */
describe('the Lounge\'s order', () => {
  it('is newest post first, pages and store tiffins alike, a store\'s pages kept together', () => {
    const sent = [{ at: 50, pages: ['eh'] }, { at: 40, pages: ['moon'] }, { at: 10, pages: ['daylight'] }];
    const stores = [{ at: 30, pages: ['t-mejuri', 't-mejuri.1', 't-mejuri.2'] }, { at: 5, pages: ['t-yarn'] }];
    expect(byPosted(sent, stores)).toEqual(['eh', 'moon', 't-mejuri', 't-mejuri.1', 't-mejuri.2', 'daylight', 't-yarn']);
  });

  it('is what the Lounge\'s feed is made of, with the house\'s page last', async () => {
    const w = await keptPage({ subject: 'Moon', title: 'Moon' }), at = (n: number): void => { w.raw.prepare('UPDATE pages SET lounge_at = ? WHERE id = ?').run(n, w.id); };
    const page = (id: string) => ({ id, title: id, tiffin: id, color: '#000', likes: 0 });
    const shops = { house: [page('house')], lounge: async () => [{ at: 30, pages: [page('t-mejuri'), page('t-mejuri.1')] }], mine: async () => [], kept: async () => [] };
    const listed = async () => ((await (await feed(new Request('https://staging.tiffin.club/api/feed'), w.env, shops))!.json()) as { pages: { id: string }[] }).pages.map((p) => p.id);
    at(40); expect(await listed()).toEqual([w.id, 't-mejuri', 't-mejuri.1', 'house']);
    at(10); expect(await listed()).toEqual(['t-mejuri', 't-mejuri.1', w.id, 'house']);
  });
  it('lists the stores\' own tiffins by when they were made', () => {
    expect(readFileSync(new URL('../src/store/routes.ts', import.meta.url), 'utf8')).toMatch(/FROM tiffins t \$\{BY_JOIN\} ORDER BY t\.made_at DESC/);
  });
});
