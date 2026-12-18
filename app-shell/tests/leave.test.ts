import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leaves, pullOf } from '../web/src/leave.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('a long pull from the left edge leads out of Focus (owner 12-18)', () => {
  it('only past half the screen, however fast a shorter flick is', () => {
    expect(leaves(195, 390)).toBe(true);
    expect(leaves(194, 390)).toBe(false);
    expect(leaves(-300, 390)).toBe(false);
  });
  it('the page follows the finger, smaller and rounder, and stands whole when let go short', () => {
    expect(pullOf(0, 390)).toEqual({ scale: 1, radius: 0, x: 0 });
    const half = pullOf(195, 390);
    expect(half.scale).toBeCloseTo(0.88);
    expect(half.radius).toBe(28);
    expect(pullOf(-40, 390)).toEqual({ scale: 1, radius: 0, x: 0 });
  });
  it('the app keeps a left edge over the page in Focus for it, and tells the page that edge is its own', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/focus && !covered && onLeave && <Edge side="left"/);
    expect(pages).toMatch(/if \(focusRef\.current\) \{ add\(app\.querySelector\('\.focus-exit'\)\); add\(app\.querySelector\('\.focus-band\[data-on\]'\)\); add\(stage\.current\?\.querySelector\('\.edge\[data-side="left"\]'\) \?\? null\); \}/);
  });
});

describe('the button back is in the thumb\'s reach (owner 12-18)', () => {
  it('stands where the rail\'s Focus button was, at the foot of the screen, inside the right inset', () => {
    const css = read('../web/src/styles.css');
    const exit = css.match(/\.focus-exit \{[^}]*\}/)![0];
    expect(exit).not.toMatch(/top:/);
    expect(exit).toMatch(/bottom: calc\(var\(--safe-bottom\) \+ 182px\)/);
    expect(exit).toMatch(/right: max\(14px, calc\(env\(safe-area-inset-right\) \+ 4px\)\)/);
  });
});
