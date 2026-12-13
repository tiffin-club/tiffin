import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { heldOf, restOf } from '../web/src/grip.js';

describe('the talk held by its grip settles on the nearest rest', () => {
  const H = 560;
  it('a tap folds it, as before', () => expect(restOf(2, 0, H, false)).toBe('closed'));
  it('pushed up a quarter of its height, or flicked up, it folds; from full it goes back to open', () => {
    expect(restOf(-H * .3, 0, H, false)).toBe('closed');
    expect(restOf(-30, -.8, H, false)).toBe('closed');
    expect(restOf(-H * .3, 0, H, true)).toBe('open');
  });
  it('pushed up a little and let go slowly, it falls back open', () => expect(restOf(-60, -.1, H, false)).toBe('open'));
  it('drawn down past 40 px, or flicked down, it goes full; held full and let go, it stays full', () => {
    expect(restOf(60, 0, H, false)).toBe('full');
    expect(restOf(20, .9, H, false)).toBe('full');
    expect(restOf(20, 0, H, true)).toBe('full');
  });
  it('held, it goes with the finger: up it rides up, down it grows', () => {
    expect(heldOf(-80)).toEqual({ lift: -80, grow: 0 });
    expect(heldOf(50)).toEqual({ lift: 0, grow: 50 });
  });
  it('the grip moves the sheet while held, with no transition, and settles on the app easing once let go', () => {
    const src = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
    expect(src).toContain('onPointerMove=');
    // A touch drawn on the grip is the sheet's, not a pan the browser takes away (pointercancel).
    expect(readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8')).toMatch(/^\.grip \{[^}]*touch-action: none;/m);
    expect(src).toContain('restOf(dy,');
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toContain(".curtain[data-state='open'][data-held] { transform: translateY(var(--lift)); transition: none; }");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ html\[data-posture='compact'\] \.curtain-body \{ transition: none; \} \}/);
  });
});
