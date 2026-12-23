import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CRESTS, LAMBDA, SHIFT, SPEED, WAVE_MAX, WAVE_MIN, RAIL_SPREAD, crestsLeave, durationOf, envelopeOf, fallOf, lambdaAt, reachOf, risesOf, shiftAt } from '../web/src/wave.js';

/*
 * The quick tap's ripple (owner 2026-12-20: the earlier wave was "너무 방사형이고 빠르다"; "멀리 갈 수록 좀 안보이게 느낌만 나게
 * 해야 진짜 같을 것 같아 사인파 물결을 분석을 해주세요"): a packet of about three sine crests at one steady speed, about 700 px/s,
 * living 1.1 to 1.4 s, its wavelength widening a little, its height about a third at half way and a twentieth at the edge,
 * no rim and no shade, the picture bent by the slope.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css');

describe('the ripple\'s numbers', () => {
  it('runs at one speed, about 700 px a second, to the far corner, and lives 1.1 to 1.4 s', () => {
    expect(SPEED).toBe(700);
    expect(reachOf(10, 10, 390, 844)).toBeCloseTo(Math.hypot(380, 834), 5);
    expect(WAVE_MIN).toBe(1100); expect(WAVE_MAX).toBe(1400);
    expect(durationOf(300)).toBe(1100);
    expect(durationOf(900)).toBe(1400);
    expect(durationOf(600)).toBeGreaterThan(1100);
  });
  it('carries about three crests, a beat apart as they leave the finger, its wavelength widening by half toward the edge', () => {
    expect(CRESTS).toBe(3);
    expect(crestsLeave()).toEqual([0, 220, 440]);
    expect(lambdaAt(0)).toBe(LAMBDA); expect(lambdaAt(1)).toBeCloseTo(LAMBDA * 1.5, 6);
    // Crests above a tenth of the packet's peak, at its middle: three, not one ring and not a train.
    const t = 900, mid = (SPEED * t) / 1000 - 1.5 * LAMBDA;
    let crests = 0;
    for (let r = 0; r < 1200; r += 2) { const e = envelopeOf(r, t), c = Math.cos((2 * Math.PI * (r - (SPEED * t) / 1000)) / LAMBDA); if (e > 0.1 && c > 0.999) crests++; }
    expect(crests).toBeGreaterThanOrEqual(2); expect(crests).toBeLessThanOrEqual(4);
    expect(envelopeOf(mid, t)).toBeCloseTo(1, 1);
  });
  it('is nothing ahead of its front', () => {
    expect(envelopeOf((SPEED * 500) / 1000 + 5, 500)).toBe(0);
  });
  it('falls to about a third at half way and about a twentieth at the edge: far away, felt more than seen', () => {
    expect(fallOf(0)).toBe(1);
    expect(fallOf(0.5)).toBeGreaterThan(0.25); expect(fallOf(0.5)).toBeLessThan(0.35);
    expect(fallOf(1)).toBeGreaterThan(0.04); expect(fallOf(1)).toBeLessThan(0.06);
    const reach = 900, life = durationOf(reach);
    const peak = (r: number): number => { let m = 0; for (let t = 0; t < life; t += 4) m = Math.max(m, Math.abs(shiftAt(r, t, reach, life))); return m; };
    expect(peak(60)).toBeLessThanOrEqual(SHIFT);
    expect(peak(reach * 0.95)).toBeLessThan(SHIFT * 0.08);
    expect(peak(reach * 0.5)).toBeLessThan(peak(60) * 0.45);
  });
  it('fades out wherever it is at its end, and grows from nothing at the finger', () => {
    expect(shiftAt(400, 2000, 900)).toBe(0);
    expect(Math.abs(shiftAt(0, 100, 900))).toBe(0);
  });
  it('gives the rail its order and not its pace: first icon to last in 100 ms, wherever the tap was (owner 12-23: "느리게 로딩됐다가")', () => {
    const rail = [300, 360, 420, 480].map((y) => ({ x: 1340, y }));
    expect(RAIL_SPREAD).toBe(100);
    for (const tap of [{ x: 1200, y: 100 }, { x: 40, y: 20 }]) {
      const at = risesOf(tap, rail);
      expect(at[0]).toBe(0); expect(at.at(-1)).toBe(RAIL_SPREAD); expect(at).toEqual([...at].sort((p, q) => p - q));
    }
    expect(risesOf({ x: 1200, y: 900 }, rail).at(-1)).toBe(0);
    expect(risesOf({ x: 0, y: 0 }, [{ x: 5, y: 5 }])).toEqual([0]);
  });
});

describe('how it is drawn', () => {
  it('bends the work\'s own picture by the slope in one WebGL shader with wave.ts\'s numbers, a little irregular, no rim or shade', () => {
    const m = read('membrane.ts');
    expect(m).toMatch(/getContext\('webgl'/);
    expect(m).toMatch(/const float SPEED = \$\{SPEED\.toFixed\(1\)\}; const float LAMBDA = \$\{LAMBDA\.toFixed\(1\)\}/);
    expect(m).toMatch(/float r = r0 \* \(1\.0 \+ 0\.035 \* wob\(a\)\);/);
    expect(m).toMatch(/vec2 s = px - dir \* sh;/);
    expect(css).not.toMatch(/\.card \.wave|wave-edge|@property --wr/);
  });
  it('gives the whole work a little as the crests leave, and brings it back', () => {
    expect(css).toMatch(/@keyframes card-thud \{ 0% \{ scale: 1; \} 30% \{ scale: \.985; \} 100% \{ scale: 1; \} \}/);
    expect(read('Strip.tsx')).toMatch(/if \(picked !== q\.id \|\| leaving\) wave\(q\.el, e\.clientX, e\.clientY\);\n\s*onMenu\(q\.id, q\.shelf, \{ x: e\.clientX, y: e\.clientY \}\);/);
    expect(read('Strip.tsx')).toMatch(/ripple\(el, x, y, reach\);/);
  });
  it('raises the rail\'s icons in that order, set before the first paint', () => {
    expect(read('Rail.tsx')).toMatch(/useLayoutEffect\([\s\S]*?risesOf\(arrive, [\s\S]*?c\.style\.animationDelay = `\$\{rises\[i\]\}ms`/);
    expect(css).toMatch(/\.rail\[data-arrive\] > \* \{ animation: rail-rise 220ms /);
  });
  it('none of it where less motion is asked', () => {
    expect(css).toMatch(/\.membrane \{ display: none; \}/);
  });
});
