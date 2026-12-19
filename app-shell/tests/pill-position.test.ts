import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { shelfAt } from '../web/src/strip.js';

/*
 * The pill says where on the strip you are (owner 2026-12-19): it keeps its two buttons, but it switches nothing. Its light
 * follows the scroll from Mine to the Lounge, and a tap scrolls to that shelf.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('the pill, a mark of where you are', () => {
  it('lights Mine at the top and the Lounge once its first row is up in the strip', () => {
    expect(shelfAt(0, 120, 844)).toBe('mine');
    expect(shelfAt(400, 500, 844)).toBe('mine');
    expect(shelfAt(400, 280, 844)).toBe('lounge');
    expect(shelfAt(900, -600, 844)).toBe('lounge');
  });

  it('is a place, not tabs: buttons marked with aria-current, no tablist', () => {
    const header = read('Header.tsx');
    expect(header).not.toMatch(/role="tab/);
    expect(header).not.toMatch(/aria-selected/);
    expect(header).toMatch(/aria-current=\{tab === 'mine' \? 'location' : undefined\}/);
    expect(read('styles.css')).toMatch(/\.header \.tabs button\[aria-current\] \{ color: var\(--on-t1\); \}/);
  });

  it('takes its light from the strip\'s scroll, and a tap only scrolls', () => {
    const app = read('App.tsx'), strip = read('Strip.tsx');
    expect(strip).toMatch(/addEventListener\('scroll', onScroll, \{ passive: true \}\)/);
    expect(strip).toMatch(/told\.current\(shelfAt\(el\.scrollTop/);
    expect(app).toMatch(/<Strip ref=\{strip\} onShelf=\{setShelf\}/);
    expect(app).not.toMatch(/toShelf = \([^)]*\): void => \{ setShelf/);
  });

  it('lets the Lounge always come up to the top, however short it is', () => {
    expect(read('styles.css')).toMatch(/\.shelf\[data-shelf='lounge'\] \{[^}]*min-height: 100%;/);
  });
});
