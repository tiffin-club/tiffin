import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * The home is one strip (owner 2026-12-19): Mine above, the Lounge below, and the border between them is the cards' size,
 * not a heading. Mine's cards are big, one to a phone's width; the Lounge's are a shelf of small ones, three to a phone.
 * Neither holds its title over the picture (staging 12-19, a title laid over the shot crossed its own words).
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const strip = readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8');
const cols = (width: number, min: number, gap: number): number => Math.max(1, Math.floor((width - 32 + gap) / (min + gap)));

describe('the strip\'s two shelves', () => {
  it('lays Mine in big cards and the Lounge in small ones, with no heading between them', () => {
    expect(css).toMatch(/\.shelf\[data-shelf='mine'\] \{ grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 280px\), 1fr\)\); gap: 20px 16px; \}/);
    expect(css).toMatch(/\.shelf\[data-shelf='lounge'\] \{[^}]*grid-template-columns: repeat\(auto-fill, minmax\(100px, 1fr\)\); gap: 14px 10px; \}/);
    expect(strip).not.toMatch(/<h[1-6]/);
    expect(strip).toMatch(/aria-label="Mine" data-shelf="mine"/);
    expect(strip).toMatch(/aria-label="Lounge" data-shelf="lounge"/);
  });
  it('one Mine card and three Lounge cards to a phone; on a 1440 px desktop, a Mine card still more than twice a Lounge card', () => {
    expect(cols(390, 280, 16)).toBe(1);
    expect(cols(390, 100, 10)).toBe(3);
    const mine = (1440 - 32 - 16 * (cols(1440, 280, 16) - 1)) / cols(1440, 280, 16), lounge = (1440 - 32 - 10 * (cols(1440, 100, 10) - 1)) / cols(1440, 100, 10);
    expect(mine / lounge).toBeGreaterThan(2);
  });
  it('names each page under its card, never over the picture', () => {
    expect(strip).toMatch(/className="card tap"[\s\S]{0,400}?\} \/>\s*<span className="card-name">\{p\.title\}<\/span>/);
    expect(css).toMatch(/\.card-name \{[^}]*-webkit-line-clamp: 2/);
  });
});
