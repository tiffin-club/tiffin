import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { playsOf } from '../web/src/plays.js';

const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const all = (s: object): unknown[] => ['a', 'b', 'c'].map((k) => playsOf(k, { rests: null, on: true, calm: false, ...s }));

// Owner 12-25 ("유튜브 틱톡급 ui"), then ("맨 위의 노출되는게 쓸데없이 너무커"): a card plays while a mouse rests on it, and none by itself.
describe('A card of Mine plays', () => {
  it('while a mouse rests on it, one at a time, and none by itself', () => { expect(all({})).toEqual([false, false, false]); expect(all({ rests: 'b' })).toEqual([false, true, false]); });
  it('none in Focus, over a grid, on another face, or under the curtain or a menu', () => {
    expect(all({ on: false, rests: 'b' })).toEqual([false, false, false]);
    expect(read('MineCovers.tsx')).toMatch(/usePlaying\(awake && !over && clear\)/);
  });
  it('none for a person who asked for less motion or less data', () => {
    expect(all({ calm: true, rests: 'b' })).toEqual([false, false, false]);
    expect(read('Preview.tsx')).toMatch(/prefers-reduced-motion: reduce[\s\S]*saveData === true/);
  });
  it('never under a finger, a press or a key, and silent', () => {
    expect(read('CoverGrid.tsx')).toMatch(/e\.pointerType === 'mouse'\) r\.over/);
    expect(read('styles.css')).toMatch(/\.cover-live > iframe \{[^}]*pointer-events: none/);
    const frame = /<iframe [^>]*>/.exec(read('Preview.tsx').replace(/=>/g, ''))![0];
    expect(frame).toMatch(/tabIndex=\{-1\} sandbox="allow-scripts"/);
    expect(frame).not.toMatch(/allow=/);
  });
  it('over its picture, which stays until the page says it stands', () => {
    expect(read('Preview.tsx')).toMatch(/m\.tiffin === 'settled'\) setStood\(true\)/);
    expect(read('styles.css')).toMatch(/\.cover-live \{[^}]*opacity: 0;[^}]*\}\n\.cover-live\[data-stood\] \{ opacity: 1; \}/);
  });
});
