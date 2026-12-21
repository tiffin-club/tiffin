import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reachOf, shiftAt } from '../web/src/wave.js';

/*
 * Owner 12-21: since the Lounge plays its page in place (#873), the quick tap's ripple and the slow press were drawn on the
 * poster under the page and were not seen, and a finger held on the card lost the press into Focus. Over a page that plays,
 * membrane.ts draws the water's light and shade alone, above the page, at the 12-20 wave's strength (#758); the page and the
 * canvas sink and thud with the card; a finger's press ends only by its move or its lift.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css'), m = read('membrane.ts'), strip = read('Strip.tsx');
/** membrane.ts's LIT, read from its text: the file draws with WebGL and is not imported where the worker's types run. */
const LIT = Number(/export const LIT = ([\d.]+);/.exec(m)?.[1]);

describe('the membrane over a page that plays in place', () => {
  it('draws light alone there, and never reads the poster', () => {
    const over = m.slice(m.indexOf('if (uOver > 0.5)'), m.indexOf('float sh = shiftAt(r);'));
    expect(over).toMatch(/gl_FragColor = lit > 0\.0 \? vec4\(k, k, k, k\) : vec4\(0\.0, 0\.0, 0\.0, k\);/);
    expect(over.trimEnd()).toMatch(/return;\n  \}$/);
    expect(over).not.toMatch(/texture2D|uTex/);
  });
  it('is seen: near the finger the crests cast a quarter of light and shade, far out only a little', () => {
    const reach = reachOf(195, 420, 390, 844), slope = (r: number, t: number): number => LIT * Math.abs(shiftAt(r + 1.5, t, reach) - shiftAt(r - 1.5, t, reach)) / 3;
    const peak = (from: number, to: number, t: number): number => { let k = 0; for (let r = from; r < to; r += 1) k = Math.max(k, slope(r, t)); return k; };
    expect(peak(0, 200, 300)).toBeGreaterThan(0.15);
    expect(peak(0, 200, 300)).toBeLessThan(0.4);
    expect(peak(380, 470, 800)).toBeLessThan(peak(0, 200, 300) / 2);
  });
  it('lies over the page, not on the poster under it', () => {
    expect(m).toMatch(/querySelector\(':scope > \.card-live\[data-drawn\]'\)/);
    expect(m.match(/lay\(over \?\? el\);/g)).toHaveLength(2);
    expect(m).toMatch(/pic = over \? null : prime\(el\)/);
    expect(css).toMatch(/\.slot > \.membrane \{ z-index: 2; \}/);
  });
  it('sinks and thuds with the card: the page and the canvas over it', () => {
    expect(strip).toMatch(/el\.parentElement\?\.style\.setProperty\('--p', String\(p\)\)/);
    expect(css).toMatch(/\.slot:has\(> \.card\[data-held\]\) > :is\(\.card-live, \.membrane\) \{ transform: scale\(calc\(\.97 - \.025 \* var\(--p, 0\)\)\);/);
    expect(css).toMatch(/\.slot:has\(> \.card\[data-thud\]\) > :is\(\.card-live, \.membrane\) \{ animation: card-thud/);
  });
});

describe('a finger held on the card', () => {
  it('keeps its press while it stays: only the pressing mouse\'s own leave ends a press', () => {
    expect(strip).toMatch(/onPointerLeave=\{\(e\) => \{ if \(!drag\.current && e\.pointerId === press\.current\?\.pid && e\.pointerType !== 'touch'\) end\(\); \}\}/);
    expect(strip).toMatch(/const q = \{ el, pid: e\.pointerId,/);
  });
});
