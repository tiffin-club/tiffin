import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { linkedOf } from '../web/src/reach.js';

// Audit 2 P2-5: a page opened by a shared link (?p=…&k=…) had no Chapters on its rail: its tiffin's id never came with it.
describe('a shared link brings its tiffin', () => {
  it('carries the tiffin id the server gives into the page on stage', () => {
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', tr: 'tr_1', color: '#123', title: 'Tide' } }, 'g1.x')?.page)
      .toEqual({ id: 'pg_a', title: 'Tide', tiffin: 'Sea', tr: 'tr_1', color: '#123', likes: 0, key: 'g1.x' });
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', color: '#123', title: 'Tide' } })?.page.tr).toBeUndefined();
  });
  it('is told by the page GET', () => {
    const src = readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/const look = \{ tiffin: track\?\.subject \?\? row\.title, tr: row\.track_id,/);
  });
});
