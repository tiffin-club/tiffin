import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atEnds, clearOf, endWide, isRowed, rowHigh } from '../web/src/rowed.js';

describe('where the app\'s buttons stand over a whole screen (web/src/rowed.ts)', () => {
  it('stands them in a row over the work where it fills the screen, and at its sides where there is room', () => {
    for (const [w, h] of [[320, 568], [375, 667], [390, 844], [440, 956], [844, 390], [669, 951], [768, 1024]]) expect([w, h, isRowed(w!, h!)]).toEqual([w, h, true]);
    for (const [w, h] of [[951, 669], [1440, 900], [1920, 1080]]) expect([w, h, isRowed(w!, h!)]).toEqual([w, h, false]);
  });
  it('goes by the screen and how the work lies, and by nothing of what it is', () => {
    expect(isRowed(1440, 900, { flat: true })).toBe(true);
    expect(isRowed(390, 844, { lie: 1 })).toBe(true);
    // Slides that lie wide keep a room of their own for the buttons.
    expect(isRowed(390, 844, { slides: true, lie: 1 })).toBe(false);
    expect(isRowed(390, 844, { slides: true })).toBe(true);
  });
  it('is as high as the styles draw it, and a work is laid out in its card as large as it will be under it (web/src/Strip.tsx)', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toContain(".app[data-row] { --head-y: calc(var(--safe-top) + 4px); --cell: calc(48px * var(--q)); --row: calc(var(--head-y) + var(--cell) + 8px); }"); expect(css).toContain('--safe-top: max(8px, env(safe-area-inset-top))');
    expect([rowHigh(0, 1), rowHigh(59, 1), rowHigh(0, 1.25)]).toEqual([68, 119, 80]);
  });
  it('goes whole: whatever puts the buttons away puts away the glass they stand in, and what keeps a place in it', () => {
    const away = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8').split('\n').filter((l) => ['.focus-hand', '.focus-pause', '.focus-sound', '.focus-say'].every((b) => l.includes(b)) && /\{[^}]*opacity: 0[^}]*\}/.test(l));
    expect(away.length).toBeGreaterThan(5); for (const l of away) { expect(l).toContain('.focus-dock'); expect(l).toContain('.focus-none'); }
  });
  it('takes the device\'s edge under the row, and leaves the work the others', () => {
    const d = { top: 59, right: 0, bottom: 34, left: 0 };
    expect(clearOf(d, false)).toEqual(d);
    expect(clearOf(d, true)).toEqual({ ...d, top: 0 });
    expect(clearOf(d, true, 1)).toEqual({ ...d, top: 0 });
    expect(clearOf(d, true, -1)).toEqual({ ...d, bottom: 0 });
  });
  it('stands at the two ends of a phone that lies, clear of what the device takes there, and the work has all of its height', () => {
    expect([atEnds(844, 390), atEnds(932, 430), atEnds(667, 375)]).toEqual([true, true, true]);
    // Upright, on a screen high enough for a row, on its side in the hand, or slides, which keep their own room: not.
    expect([atEnds(390, 844), atEnds(951, 669), atEnds(1920, 945), atEnds(844, 390, { lie: 1 }), atEnds(844, 390, { slides: true })]).toEqual([false, false, false, false, false]);
    const d = { top: 0, right: 59, bottom: 21, left: 59 };
    expect(clearOf(d, 'ends')).toEqual({ ...d, right: 0, left: 0 });
    expect([endWide({ left: 0, right: 0 }), endWide({ left: 59, right: 0 }), endWide({ left: 59, right: 68 })]).toEqual([64, 64, 68]);
  });
});
