import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { seatOf } from '../web/src/sidework.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

/* On a wide screen the work's words stand on a panel that leans over the work and can be drawn off to play it. */
describe('the panel beside a work', () => {
  it('has a leaning, soft edge that breathes, and keeps still when asked for less motion', () => {
    const css = read('../web/src/styles.css');
    expect(css).toMatch(/\.beside-ground\[data-seam\] \{[^}]*linear-gradient\(95deg, transparent 8\.75vh[^\n]*animation: beside-draw/);
    expect(css).toContain('@media (prefers-reduced-motion: reduce) { .beside, .beside *, .beside::before { animation: none !important;');
  });
  it('drawn far enough aside, plays; Play stays for a button and a key', () => {
    const beside = read('../web/src/Beside.tsx');
    expect(beside).toContain('if (!go || at.current < DRAWN) { draw(0); return; }');
    expect(beside).toContain('<Seam root={root} onDrawn={onPlay} />');
    expect(beside).toContain('className="beside-play');
  });
  it('is where Details leads on a wide screen', () => {
    expect(read('../web/src/App.tsx')).toContain("if (!side || !showing || framed) return false;");
  });
});

describe('the room beside a work', () => {
  it('is two columns where there is room for both, and one where there is not', () => {
    const wide = seatOf(1700, 960), narrow = seatOf(1280, 800);
    expect(wide.two).toBeGreaterThanOrEqual(300);
    expect(wide.x + wide.w).toBeLessThanOrEqual(1700 - wide.e);
    expect(wide.w - wide.two! - 48).toBeGreaterThanOrEqual(380);
    expect(narrow.two).toBeUndefined();
    expect(seatOf(1700, 960, true).two).toBeUndefined();
  });
});
