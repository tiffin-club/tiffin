import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { byPosted } from '../src/store/routes.js';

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

  it('is what the Lounge\'s feed is made of, with the house\'s page last; Mine and the marked rows keep their own order', () => {
    const src = readFileSync(new URL('../src/store/routes.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/: \[\.\.\.byPosted<PageInfo>\(sent\.map\(\(\{ at, \.\.\.page \}\) => \(\{ at, pages: \[page\] \}\)\), rows\.filter\(\(r\) => \(r\.made_at \?\? 0\) >= since\)\.map\(\(r\) => \(\{ at: r\.made_at \?\? 0, pages: pagesOf\(r\) \}\)\)\), \.\.\.\(since \? \[\] : house\)\]/);
    expect(src).toMatch(/SELECT t\.id, t\.name, t\.data, t\.made_by, t\.made_at, \$\{BY\} FROM tiffins t \$\{BY_JOIN\} ORDER BY t\.made_at DESC/);
  });
});
