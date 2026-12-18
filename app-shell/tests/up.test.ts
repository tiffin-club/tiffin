import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clearOf, GAP } from '../web/src/up.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const r = (top: number, bottom: number, left = 0): { top: number; bottom: number; left: number } => ({ top, bottom, left });

describe('in Focus a tap brings the marks up and the page steps back clear of them (owner 12-18)', () => {
  it('the page stands whole, in its own proportions, in the room between the header, the rail and the foot', () => {
    const b = clearOf({ head: r(0, 56), rail: r(300, 700, 330), foot: [r(740, 784), r(792, 836)] }, 390, 844);
    const w = 390 * b.scale, h = 844 * b.scale, top = 844 / 2 + b.y - h / 2, left = 390 / 2 + b.x - w / 2;
    expect(top).toBeGreaterThanOrEqual(56 + GAP - 0.5);
    expect(top + h).toBeLessThanOrEqual(740 - GAP + 0.5);
    expect(left + w).toBeLessThanOrEqual(330 - GAP + 0.5);
    expect(left).toBeGreaterThanOrEqual(390 - 330 + GAP - 0.5);
    expect(b.scale).toBeGreaterThan(0.6);
  });
  it('with nothing around it, it stays as it is', () => {
    expect(clearOf({ head: null, rail: null, foot: [] }, 390, 844).scale).toBeLessThanOrEqual(1);
    expect(clearOf({ head: null, rail: null, foot: [] }, 0, 0)).toEqual({ x: 0, y: 0, scale: 1 });
  });
  it('the bridge says up only for a still tap in focus on what the page does not take', () => {
    const bridge = read('../src/play/bridge.client.js');
    expect(bridge).toMatch(/if \(focused && !strayed && !claimed && !gripped && idle\(tapAt\)\) say\(\{ tiffin: "up" \}\);/);
    expect(bridge).not.toMatch(/tiffin: "grip"/);
    expect(bridge).toMatch(/if \(wide \|\| window\.tiffinKit\) return false;/);
  });
  it('the app brings the marks in by motion alone, steps the page back by a transform, and a tap on it, alone, puts them away', () => {
    const css = read('../web/src/styles.css'), pages = read('../web/src/Pages.tsx'), app = read('../web/src/App.tsx');
    expect(css).toMatch(/\.app\[data-focus\]\[data-up\] :is\(\.header, \.rail, \.info, \.tiffins\) \{ opacity: 1; visibility: visible; pointer-events: auto; translate: none;/);
    expect(css).toMatch(/\.pages \{ transition: transform 360ms/);
    expect(css).not.toMatch(/\.pages[^{]*\{[^}]*transition:[^;}]*border-radius/);
    expect(pages).toMatch(/if \(m\.tiffin === 'up'\) \{ if \(focusRef\.current && !coveredRef\.current\) upRef\.current\?\.\(true\); return; \}/);
    expect(pages).toMatch(/\{focus && up && !covered && <Catch onDown=\{\(\) => onUp\?\.\(false\)\} \/>\}/);
    expect(pages).not.toMatch(/d\.dy > 40/);
    expect(app).toMatch(/onClick=\{\(\) => setUp\(true\)\}/);
    expect(app).toMatch(/onFocus=\{\(\) => setFocus\(!focus\)\}/);
  });
});
