import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canFull } from '../web/src/fullscreen.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('a work over the whole screen', () => {
  it('is offered only where the browser can give the screen', () => {
    expect(canFull({ fullscreenEnabled: true } as never)).toBe(true);
    expect(canFull({ webkitFullscreenEnabled: true } as never)).toBe(true);
    expect(canFull({} as never)).toBe(false);
    expect(canFull(undefined)).toBe(false);
  });

  it('takes the place of Turn there, and Turn stays where it cannot be given', () => {
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/canFull\(\)\s*\? <button className="focus-turn[^\n]*aria-label="Full screen"/);
    expect(app).toMatch(/: <button className="focus-turn[^\n]*aria-label="Turn"/);
  });

  it('says how to leave with two keys and no words, and keeps still when asked for less motion', () => {
    expect(read('../web/src/fullscreen.ts')).toContain("k.textContent = 'esc'");
    expect(read('../web/src/styles.css')).toContain('@media (prefers-reduced-motion: reduce) { .whole-keys kbd { animation: none !important; } }');
  });
});
