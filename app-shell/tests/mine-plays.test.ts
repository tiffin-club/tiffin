import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { playsOf } from '../web/src/plays.js';

const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const base = { first: 'a', rests: null, on: true, clear: true, calm: false }, all = (s: object): unknown[] => ['a', 'b', 'c'].map((k) => playsOf(k, { ...base, ...s }));

// Owner 12-25 ("유튜브 틱톡급 ui"): a wall of still pictures. The large card plays, and any other while a mouse rests on it.
describe('A card of Mine plays', () => {
  it('the large one by itself, and no other', () => expect(all({})).toEqual(['live', null, null]));
  it('the one a mouse rests on, one at a time: the large one stands still where it was', () => expect(all({ rests: 'b' })).toEqual(['held', 'live', null]));
  it('none where the wall has no large card (the lead plays over it), until a mouse rests on one', () => {
    expect(all({ first: null })).toEqual([null, null, null]);
    expect(all({ first: null, rests: 'c' })).toEqual([null, null, 'live']);
  });
  it('none in Focus, over a grid or on another face; still under the curtain or a menu', () => {
    expect(all({ on: false, rests: 'b' })).toEqual([null, null, null]);
    expect(all({ clear: false })).toEqual(['held', null, null]);
  });
  it('none for a person who asked for less motion or less data', () => {
    expect(all({ calm: true, rests: 'b' })).toEqual([null, null, null]);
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
