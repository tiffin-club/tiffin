import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sideOf } from '../web/src/turning.js';

/*
 * In Focus one sideways turn goes to the next or the previous work (owner 2026-12-19): the line is the faces of a cube,
 * turned only by a sweep that begins at the screen's left or right edge, so every other drag stays the page's. The home has
 * no cube, and Focus has no up-and-down turn. A key (Ctrl or Cmd with ← →) and a button (under ⋯) do the same.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Focus turns to the next work as a cube', () => {
  it('stands the work on stage flat, and the next and the one before as faces turned about their shared edge', () => {
    expect(sideOf(0, 390)).toEqual({ transform: 'translate3d(0px, 0, 0) rotateY(0deg)', origin: 'left center', hidden: false });
    expect(sideOf(.5, 390)).toEqual({ transform: 'translate3d(195px, 0, 0) rotateY(45deg)', origin: 'left center', hidden: false });
    expect(sideOf(-.5, 390)).toEqual({ transform: 'translate3d(-195px, 0, 0) rotateY(-45deg)', origin: 'right center', hidden: false });
    expect(sideOf(1, 390).hidden).toBe(true);
    expect(sideOf(-1.4, 390)).toMatchObject({ transform: 'translate3d(-390px, 0, 0) rotateY(-90deg)', hidden: true });
  });

  it('turns nothing when less motion is asked: only the work on stage shows', () => {
    expect(sideOf(0, 390, true)).toEqual({ transform: 'none', origin: 'center', hidden: false });
    expect(sideOf(1, 390, true).hidden).toBe(true);
  });

  it('takes the sweep only from the screen\'s two edges in Focus, and gives the rest of the page every drag', () => {
    const pages = read('Pages.tsx');
    expect(pages).toMatch(/const gesture = \(said: Said, edge = false\): void => \{\n    if \(focusRef\.current && !edge\) return;/);
    expect(pages).toMatch(/\{\(focus \? pages\.length > 1 \|\| Boolean\(onBeyond\) : hard\) && !covered && \(\['left', 'right'\] as const\)\.map\(\(side\) => <Edge key=\{side\} side=\{side\} onHand=\{\(m\) => gestureRef\.current\(m, true\)\} \/>\)\}/);
    // Owner 2026-12-20: the cube is the pill's alone; Focus turns by the person's turn, paper by default (turning.ts), the cube only for one kept from before.
    expect(pages).toMatch(/const cube = axis === 'x' && focus && played === 'cube';/);
    expect(pages).toMatch(/paper = played === 'paper' && \(axis === 'y' \|\| focus\)/);
    expect(read('styles.css')).toMatch(/\.pages\[data-cube\] \{ perspective: /);
  });

  // Owner 2026-12-20: Previous and Next left the menu (the sweep and the keys turn); the key stays (INTERACTION_SPEC §5: a button or a key).
  it('has a key for the same turn', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/if \(across\(e\) && !writing\(e\.target\)\) \{ const s = e\.key === 'ArrowRight' \? 1 : e\.key === 'ArrowLeft' \? -1 : 0; if \(s\) \{ e\.preventDefault\(\); turner\.current\?\.key\(s\); \} \}/);
    // Owner 12-23: a plain ← → is the page's alone, which holds the keys from the first (Pages.tsx giveKeys; focus.e2e.mjs plays it).
    const pages = read('Pages.tsx');
    expect(pages).toMatch(/useEffect\(\(\) => \{ giveKeys\(\); \}, \[focus, current\?\.id, up, covered, paused\]\);/);
    expect(pages).toMatch(/if \(m\.tiffin === 'touch'\) \{ lives\.current\?\.touch\(\); giveRef\.current\(true\);/);
    expect(app).toMatch(/hand=\{turner\}/);
    expect(app).not.toMatch(/>Previous<\/button>|>Next<\/button>/);
    // The bridge hands Ctrl or Cmd with ← → up in Focus too, before it keeps every other key for the page.
    const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
    expect(bridge.indexOf('say({ tiffin: "key", key: k, across: true })')).toBeLessThan(bridge.indexOf('if (inside() && k !== "Escape") return;'));
  });
});
