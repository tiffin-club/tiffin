import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FEELS } from '../web/src/feeling.js';
import { WAVE_EASE, WAVE_MS, arriveMs, reachAt, reachOf, waveAt } from '../web/src/wave.js';

/*
 * The quick tap's impact, felt far from the finger (owner 2026-12-20, from his screen recording: a small soft glow that fades
 * in place; "클릭한 곳에서 멀리까지 임팩트가 느껴지도록"; then "진행" to a pressure wave, the whole work giving, and the rail and
 * the beats arriving in the wave's order).
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css');

describe('the wave\'s way', () => {
  it('runs from the finger to the far corner, fast at first and heavy at the edge', () => {
    expect(reachOf(10, 10, 390, 844)).toBeCloseTo(Math.hypot(380, 834), 5);
    expect(reachOf(195, 422, 390, 844)).toBeCloseTo(Math.hypot(195, 422), 5);
    expect(waveAt(0)).toBe(0); expect(waveAt(1)).toBe(1);
    expect(waveAt(.25)).toBeGreaterThan(.5);
    for (const d of [0, .2, .5, .9, 1]) expect(waveAt(reachAt(d))).toBeCloseTo(d, 6);
    expect(WAVE_EASE).toBe('cubic-bezier(.33, 1, .68, 1)');
  });
  it('reaches the rail\'s icons in order of their distance from the finger, never after the wave ends', () => {
    const tap = { x: 100, y: 400, reach: 900 };
    const near = arriveMs(tap, 360, 420), far = arriveMs(tap, 360, 820);
    expect(near).toBeLessThan(far);
    expect(arriveMs(tap, 100, 400)).toBe(0);
    expect(arriveMs(tap, 5000, 5000)).toBe(WAVE_MS);
  });
  it('lands the last beat as the wave reaches the edge', () => {
    expect(FEELS.rail.at[FEELS.rail.at.length - 1]).toBe(WAVE_MS);
  });
});

describe('how it is drawn', () => {
  it('bends the work\'s own picture in a band that runs out, with a shade on its edge, over the wave\'s time and easing', () => {
    expect(css).toMatch(/@property --wr \{ syntax: '<length>'; inherits: false; initial-value: 0px; \}/);
    expect(css).toMatch(/\.card \.wave \{ background: inherit; transform-origin: var\(--wx\) var\(--wy\); scale: 1\.05;/);
    expect(css).toMatch(/\.card \.wave, \.card \.wave-edge \{[^}]*animation: wave-run 640ms cubic-bezier\(\.33, 1, \.68, 1\) both;/);
    expect(css).toMatch(/@keyframes wave-run \{ from \{ --wr: 0px;[^}]*\}[^}]*\} to \{ --wr: calc\(var\(--reach, 900px\) \+ var\(--band\)\);/);
  });
  it('gives the whole work to about 98% as the wave passes, and brings it back', () => {
    expect(css).toMatch(/@keyframes card-thud \{ 0% \{ scale: 1; \} 32% \{ scale: \.98; \} 100% \{ scale: 1; \} \}/);
    expect(read('Strip.tsx')).toMatch(/if \(did === 'menu'\) onMenu\(q\.id, q\.shelf, wave\(q\.el, e\.clientX, e\.clientY\)\);/);
  });
  it('raises each rail icon as the wave reaches it, set before the first paint', () => {
    const rail = read('Rail.tsx');
    expect(rail).toMatch(/useLayoutEffect\(\(\) => \{\n    const el = ref\.current; if \(!el \|\| !arrive\) return;/);
    expect(rail).toMatch(/c\.style\.animationDelay = `\$\{Math\.max\(0, arriveMs\(arrive, b\.left \+ b\.width \/ 2, b\.top \+ b\.height \/ 2\) - gone\)\}ms`;/);
    expect(css).toMatch(/\.rail\[data-arrive\] > \* \{ animation: rail-rise /);
    expect(read('App.tsx')).toMatch(/onMore=\{\(\) => setMore\(true\)\} arrive=\{tap\} \/>\}/);
  });
  it('none of it where less motion is asked', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.card \.wave, \.card \.wave-edge \{ display: none; \}/);
  });
});
