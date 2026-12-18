import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAND_STEP, bandStep } from '../web/src/band.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('a sweep along the foot band in Focus goes on along the tiffins rail (owner 12-18)', () => {
  it('one disk and its gap takes it to the tiffin beside: left is the next, right the one before', () => {
    expect(BAND_STEP).toBe(52);
    expect(bandStep(-52)).toBe(1);
    expect(bandStep(52)).toBe(-1);
    expect(bandStep(-51)).toBe(0);
    expect(bandStep(30)).toBe(0);
  });
  it('the band lies where the rail lies, and leads out of Focus as soon as the sweep locks', () => {
    const css = read('../web/src/styles.css'), app = read('../web/src/App.tsx');
    expect(css).toMatch(/\.focus-band \{[^}]*left: 12px; right: 12px; bottom: var\(--safe-bottom\); height: 44px;/);
    expect(app).toMatch(/<Band on=\{focus\}/);
    expect(read('../web/src/Band.tsx')).toMatch(/if \(!led\.current\) \{ led\.current = true; onOut\(\);/);
  });
  it('the page is told the band in focus, so its controls keep above it', () => {
    expect(read('../web/src/Pages.tsx')).toMatch(/add\(app\.querySelector\('\.focus-band\[data-on\]'\)\)/);
  });
});
