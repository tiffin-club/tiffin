import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { homeOf, laidOn } from '../web/src/leave.js';

/*
 * Owner 12-23: a page of theirs, played from its link, led on Escape to the Lounge and somebody else's work ("어디로 정확히
 * 가는지 모르겠어요"). A work leads out to where it lives, in sight there (docs/INTERACTION_SPEC.md §0.6). In a browser: tests/leave.e2e.mjs.
 */
describe('where a work opened by its link leads out to', () => {
  it('the person\'s own: Mine, though the Lounge shows it too', () => {
    expect(homeOf({ own: true, lounge: false, kept: false })).toBe('mine');
    expect(homeOf({ own: true, lounge: true, kept: false })).toBe('mine');
  });
  it('someone else\'s: the Lounge where it stands there, Mine where they kept it, else the Lounge, which holds it for them', () => {
    expect(homeOf({ own: false, lounge: true, kept: true })).toBe('lounge');
    expect(homeOf({ own: false, lounge: false, kept: true })).toBe('mine');
    expect(homeOf({ own: false, lounge: false, kept: false })).toBe('lounge');
  });
});

describe('what Mine lays out for it', () => {
  const covers = [{ tr: 'tr_a', count: 1 }, { tr: 'tr_b', count: 3 }, { tr: 'tr_c', count: 1 }];
  const rows = [['New', ['tr_a']], ['All', ['received', 'tr_b', 'tr_c']]] as [string, string[]][];
  it('a tiffin of several: its chapters', () => {
    expect(laidOn({ id: 'pg_1', tr: 'tr_b' }, covers, [], rows, () => 12)).toEqual({ cover: 'tr_b', laid: true });
  });
  it('a tiffin of one: its cover on the shelf, or the shelf laid out where the row ends before it', () => {
    expect(laidOn({ id: 'pg_1', tr: 'tr_c' }, covers, [], rows, () => 12)).toEqual({ cover: 'tr_c' });
    expect(laidOn({ id: 'pg_1', tr: 'tr_c' }, covers, [], rows, () => 2)).toEqual({ cover: 'tr_c', open: 'All' });
  });
  it('one that was sent to them: Received, laid out where it holds several', () => {
    expect(laidOn({ id: 'pg_9', tr: 'tr_x' }, covers, ['pg_8', 'pg_9'], rows, () => 12)).toEqual({ cover: 'received', laid: true });
    expect(laidOn({ id: 'pg_9', tr: 'tr_x' }, covers, ['pg_9'], rows, () => 12)).toEqual({ cover: 'received' });
  });
  it('one Mine does not show: the shelves as they are', () => {
    expect(laidOn({ id: 'pg_7', tr: 'tr_z' }, covers, [], rows, () => 12)).toBeNull();
  });
});

describe('the app', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('opens the Lounge on the work a link named, so leaving it leads to its card', () => {
    expect(app.match(/useRef<string \| null>\(stoodAt \?\? sharedPage\)|useRef\(stoodAt \?\? sharedPage\)/g)?.length).toBe(2);
  });
  it('turns the cube before Focus is left, only for a work opened from no shelf: a page saved from the Lounge leads back there', () => {
    expect(app).toMatch(/if \(shelfless\.current !== id\) return bayOf\(id\);/);
    expect(app).not.toMatch(/api\.fork\([^;]*shelfless/);
  });
});

describe('the mark on the cover it leads out to', () => {
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('stands whole: inside the picture, where the shelf\'s row cannot cut it', () => {
    expect(css).toMatch(/\.mshelf-row :is\(\.cover, \.cover-play\):focus-visible \.cover-face \{ outline: 2px solid var\(--accent\); outline-offset: -2px; \}/);
  });
  it('rounds the way back beside a tiffin\'s name without touching the name', () => {
    expect(css).toMatch(/\.mgrid-back:focus-visible \{ border-radius: 50%; outline-offset: -8px; \}/);
  });
});
