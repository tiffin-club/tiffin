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
    expect(app).toMatch(/canFull\(\) && !fills\s*\? <button className="focus-turn[^\n]*aria-label="Full screen"/);
    expect(app).toMatch(/: <button className="focus-turn[^\n]*aria-label="Turn"/);
  });

  it('on a phone it is the app\u2019s own, in the row, and the work is never offered two of it', () => {
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/\{fills && [^\n]*<button className="focus-full held tap"[^\n]*aria-label="Full screen"/); expect(app).toMatch(/fills = Boolean\(rowed && byApp\(\) && !framed/);
  });

  it('says to press Escape twice, and keeps still when asked for less motion', () => {
    expect(read('../web/src/fullscreen.ts')).toContain("once ? 'once more to exit' : '×2 to exit'");
    expect(read('../web/src/styles.css')).toContain('@media (prefers-reduced-motion: reduce) { .whole-keys { animation: none; } }');
  });

  it('keeps one Escape with the work: the key is kept for the page, the work tells it, and no menu comes under it', () => {
    expect(read('../web/src/fullscreen.ts')).toContain("keyboard()?.lock?.(['Escape'])");
    expect(read('../src/play/bridge.client.js')).toContain('say({ tiffin: "esc" })');
    expect(read('../web/src/Pages.tsx')).toContain("m.key === 'Escape' && document.fullscreenElement) return;");
  });

  it('a work takes a wide window from the first', () => {
    expect(read('../web/src/App.tsx')).toContain('const [flat, setFlat] = useState(true);');
  });
});
