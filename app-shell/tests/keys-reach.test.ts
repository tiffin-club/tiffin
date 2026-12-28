import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beyondOf } from '../web/src/beyond.js';

// P1-4 (usability audit 12-21): in Focus with the app's window focused, Ctrl+→ did nothing at first and → never did; in the
// Lounge, → on a one-chapter tiffin nudged and came back; and the Lounge's turn could not be reached by Tab.
const leaves = readFileSync(new URL('../web/src/Leaves.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the keys, with no mouse', () => {
  it('→ past a tiffin\'s last chapter, or on its only one, goes on to the next tiffin; ← before its first, back', () => {
    expect(beyondOf(1, 0, 1)).toBe(true);
    expect(beyondOf(-1, 0, 1)).toBe(true);
    expect(beyondOf(1, 0, 3)).toBe(false);
    expect(beyondOf(1, 2, 3)).toBe(true);
    expect(leaves).toMatch(/\(e\.key === 'ArrowRight' \|\| e\.key === 'ArrowLeft'\) && beyondOf\(d, atRef\.current, n\)\) \{ native\.tiffinBeyond = d; return; \}/);
    expect(leaves).toMatch(/if \(native\.tiffinBeyond\) \{ e\.preventDefault\(\); turnOn\(native\.tiffinBeyond\); return; \}/);
  });
  it('the reel\'s turn is a Tab stop', () => {
    expect(leaves).toMatch(/data-at=\{at\} tabIndex=\{0\}/);
  });
  it('the Lounge just opened, where nothing has the keyboard, scrolls by the same keys (review 12-23)', () => {
    expect(readFileSync(new URL('../web/src/Strip.tsx', import.meta.url), 'utf8')).toMatch(/held \? undefined : stageKeys\(\)/);
    // Over the grid the reel has them, from the first.
    expect(readFileSync(new URL('../web/src/Reel.tsx', import.meta.url), 'utf8')).toMatch(/querySelector<HTMLElement>\('\.leaves'\)\?\.focus\(/);
    const fx = readFileSync(new URL('../web/src/stageKeys.ts', import.meta.url), 'utf8');
    // Only a key nobody has: one on a card, a button or in a field is its own.
    expect(fx).toMatch(/e\.target !== document\.body \|\| e\.defaultPrevented/);
    for (const k of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', "' '", 'Home', 'End']) expect(fx).toContain(`${k}: `);
  });
  // Owner 12-23: "화살표 움직이는 게임인데 다음 화면넘어가고": the page holds the keys in Focus, and a plain arrow turns nothing there.
  it('in Focus only Ctrl or Cmd with ← → turns to the next work', () => {
    expect(app).toMatch(/if \(across\(e\) && !writing\(e\.target\)\)/);
    expect(app).not.toMatch(/across\(e\) \|\|/);
  });
});
