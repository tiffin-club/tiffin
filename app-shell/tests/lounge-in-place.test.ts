import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { liveOf, playSrc, stagedOf, versionOf } from '../web/src/inplace.js';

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
    // Covered (Focus, a sheet, the curtain, Mine): held where it stands, never sent back to its poster (owner 12-21).
    expect(liveOf(0, true, false)).toBe('held');
    expect(liveOf(1, true, false)).toBe('held');
    expect(liveOf(2, true, false)).toBeNull();
    expect(liveOf(0, false, true)).toBeNull();
  });
  it('opens the same play route Focus opens', () => {
    expect(playSrc('pg_a')).toBe('/play/pg_a');
    expect(playSrc('pg_a', 'g1.x y')).toBe('/play/pg_a?k=g1.x%20y');
    // M6: told the box the card's name and the header lie over, from its first frame.
    expect(playSrc('pg_a', undefined, '56,0,120,0')).toBe('/play/pg_a?tfsafe=56,0,120,0');
    expect(playSrc('pg_a', 'k1', '56,0,120,0')).toBe('/play/pg_a?tfsafe=56,0,120,0&k=k1');
  });
  // A page changed under the same link (update_page) gets a new address, so a phone never plays the copy it kept of the
  // old one: Focus opened the same address before and after, and an iPhone showed the old page there (owner 12-21).
  it('names the page\'s version in its address, in the card, in Focus and in the prefetch', () => {
    expect(playSrc('pg_a', undefined, '56,0,120,0', 1797860000000)).toBe('/play/pg_a?tfsafe=56,0,120,0&v=1797860000000');
    expect(playSrc('pg_a', 'k1', undefined, 7)).toBe('/play/pg_a?v=7&k=k1');
    expect(versionOf({ changed: 9, day: 3 })).toBe(9);
    expect(versionOf({ day: 3 })).toBe(3);
    expect(versionOf({})).toBeUndefined();
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(strip).toMatch(/src=\{playSrc\(p\.id, p\.key, box, versionOf\(p\)\)\}/);
    expect(pages).toMatch(/playSrc\(p\.id, p\.key, now, versionOf\(p\)\)/);
    expect(pages).toMatch(/rel="prefetch" href=\{playSrc\(p\.id, undefined, now, versionOf\(p\)\)\}/);
    expect(pages).not.toMatch(/`\/play\/\$\{p\.id\}\?tfsafe=/);
  });
  const strip = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('measures the name, the maker and the header into the page\'s safe box (M6)', () => {
    expect(strip).toMatch(/add\(slot\.querySelector\('\.card-name'\), 'bottom'\); add\(slot\.querySelector\('\.card-maker'\), 'bottom'\);/);
    expect(strip).toMatch(/src=\{playSrc\(p\.id, p\.key, box, versionOf\(p\)\)\}/);
  });
  it('leaves every press to the card, mutes it, and shows it once drawn', () => {
    // Made as Focus makes its frames, so Focus can take it as it stands (focus-goes-on.test.ts); still no autoplay.
    expect(strip).toMatch(/<iframe key=\{version \?\? 0\} ref=\{frame\} className="card-live"[^>]*sandbox="allow-scripts allow-pointer-lock" allow="fullscreen"/);
    expect(strip).not.toMatch(/className="card-live"[^>]*allow="[^"]*autoplay/);
    expect(css).toMatch(/\.card-live \{[^}]*pointer-events: none; opacity: 0;/);
    expect(css).toMatch(/\.card-live\[data-drawn\] \{ opacity: 1; \}/);
  });
});

describe('a card covered by a sheet', () => {
  const src = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
  it('pauses on the frame it was at and stays shown, so the scene does not jump to its poster', () => {
    expect(src).toMatch(/postMessage\(\{ tiffin: 'pause', on: run !== 'live' \}, '\*'\)/);
    expect(src).toMatch(/data-drawn=\{drawn && \(run === 'live' \|\| shown\) \? '' : undefined\}/);
    expect(src).toMatch(/else if \(drawn && run === 'live'\) setShown\(true\);/);
  });
});
