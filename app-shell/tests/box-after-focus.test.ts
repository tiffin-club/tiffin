import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* Out of Focus the work's own title stayed under the header (12-22): Focus told the page it had the whole screen, and nobody told it otherwise after. */
const src = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');

describe('the box a work in the Lounge keeps its words in', () => {
  it('is told again out of Focus, beside a column, once a cover is off and as the work comes on stage', () => {
    expect(src).toMatch(/postMessage\(\{ tiffin: 'safe', \.\.\.measure\(slot\) \}, '\*'\)/);
    expect(src).toMatch(/new ResizeObserver\(tell\)/);
    expect(src).toMatch(/\}, \[staged, shown, mine, quiet\]\);/);
  });
  it('is never told over Focus, which answers the page while it holds it', () => {
    expect(src).toMatch(/if \(staged !== 0 \|\| !shown \|\| mine \|\| !f \|\| !slot\) return;/);
    expect(src).toMatch(/if \(takenFrame\(\) !== f\) f\.contentWindow/);
  });
});
