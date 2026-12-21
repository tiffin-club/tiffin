import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { liveOf, playSrc, stagedOf } from '../web/src/inplace.js';

// M1 (review 12-21, D6): the Lounge plays the card on screen in place; the next tiffin down waits loaded; the rest are posters.
describe('the Lounge plays in place', () => {
  it('counts how far a card is from the screen', () => {
    expect(stagedOf(0, 0, 'down')).toBe(0);
    expect(stagedOf(0, 1, 'down')).toBe(1);
    expect(stagedOf(0, -1, 'down')).toBe(2);
    expect(stagedOf(0, 1, 'across')).toBe(2);
    expect(stagedOf(1, 0, 'across')).toBe(1); // the next tiffin's chapter on its own stage
    expect(stagedOf(1, 1, 'across')).toBe(3);
  });
  it('plays the one on screen, holds the next, and runs nothing when covered or still', () => {
    expect(liveOf(0, false, false)).toBe('live');
    expect(liveOf(1, false, false)).toBe('held');
    expect(liveOf(2, false, false)).toBeNull();
    expect(liveOf(0, true, false)).toBeNull();
    expect(liveOf(0, false, true)).toBeNull();
  });
  it('opens the same play route Focus opens', () => {
    expect(playSrc('pg_a')).toBe('/play/pg_a');
    expect(playSrc('pg_a', 'g1.x y')).toBe('/play/pg_a?k=g1.x%20y');
  });
  const strip = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('leaves every press to the card, mutes it, and shows it once drawn', () => {
    expect(strip).toMatch(/<iframe ref=\{frame\} className="card-live"[^>]*sandbox="allow-scripts"/);
    expect(strip).not.toMatch(/className="card-live"[^>]*allow=/);
    expect(css).toMatch(/\.card-live \{[^}]*pointer-events: none; opacity: 0;/);
    expect(css).toMatch(/\.card-live\[data-drawn\] \{ opacity: 1; \}/);
  });
});
