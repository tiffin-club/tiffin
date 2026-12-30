import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOLD_MS, SLOP, liftUnheard, pressOf, shrinkOf } from '../web/src/shield.js';

/*
 * A press on a work that is watched (shield.ts). The hand is the way into the work; a finger that rests on the work is a shortcut to it. The work never
 * moves, bends or blurs under it, nothing leaves the screen, and the hand says when the finger may be lifted.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css'), reel = read('Reel.tsx');

describe('what a press comes to', () => {
  it('as long as the phone\'s own long press, past a finger that only rests before it turns the page', () => {
    expect(HOLD_MS).toBe(500);
    expect(pressOf(499, 0, false)).toBe('hold'); expect(pressOf(500, 0, false)).toBe('focus');
  });
  it('a release before that is a tap; a finger that travels is a scroll, however long it had rested', () => {
    expect(pressOf(120, 2, true)).toBe('menu'); expect(pressOf(380, 4, true)).toBe('menu');
    expect(pressOf(300, SLOP + 1, false)).toBe('none'); expect(pressOf(HOLD_MS * 3, SLOP + 1, true)).toBe('none');
    expect(reel).toMatch(/q\.moved = Math\.max\(q\.moved, Math\.hypot\(e\.clientX - q\.x, e\.clientY - q\.y\)\);\n\s*if \(pressOf\(0, q\.moved, false\) === 'none'\) end\(\);/);
  });
  it('goes in as the finger lifts, never under one still down, and that lift clicks nothing in the work', () => {
    expect(reel).toMatch(/if \(did === 'focus'\) \{ if \(e\.pointerType === 'touch'\) liftUnheard\(q\.el\); onOpen\(q\.id\); \}/);
    const el = new EventTarget(), lift = (): boolean => el.dispatchEvent(new Event('touchend', { cancelable: true }));
    liftUnheard(el);
    expect(lift()).toBe(false);
    // That one lift only: the next touch is its own.
    expect(lift()).toBe(true);
  });
  it('keeps its press while the finger stays: only the pressing mouse\'s own leave ends it', () => {
    expect(reel).toMatch(/onPointerLeave=\{\(e\) => \{ if \(e\.pointerId === press\.current\?\.pid && e\.pointerType !== 'touch'\) end\(\); \}\}/);
    expect(reel).toMatch(/onContextMenu=\{\(e\) => e\.preventDefault\(\)\}/);
    expect(css).toMatch(/:is\(\.work, \.reel\) \.card \{[^}]*-webkit-touch-callout: none; user-select: none;/);
  });
  it('has a key: Enter or Space brings up the work\'s rail, and the rail\'s Open opens the page', () => {
    expect(reel).toMatch(/onClick=\{\(e\) => \{ if \(e\.detail === 0\) \{ pressedOn\(e\.currentTarget\.parentElement\); onMenu\(p\.id\); \} \}\}/);
    expect(read('App.tsx')).toMatch(/onOpen=\{\(\) => \{ const q = pick; setRailUp\(false\); setFocused\(\{ line: q\.shelf, id: q\.id \}\); \}\}/);
  });
});

describe('what is seen of it', () => {
  it('nothing on the work: no depth, no tear, no ripple, and none of the buttons goes', () => {
    expect(css + reel).not.toMatch(/membrane|card-thud|player-torn|data-thud/);
    expect(css).not.toMatch(/\.reel \.slot:has\(> \.card\[data-held\]\)/);
    expect(css.match(/^\.app\[data-press\].*$/gm)).toEqual(['.app[data-press] .focus-hand.held i { background: #fff; color: #161614 !important; }']);
  });
  it('the hand answers a tap on a work that is only watched, and with less motion asked for it stands lit instead', () => {
    expect(read('App.tsx')).toMatch(/data-calls=\{called !== null && called === reelPage\?\.id && !focus \? '' : undefined\}/);
    expect(css).toMatch(/\.focus-hand\[data-calls\] i::after \{[^}]*animation: hand-calls 900ms var\(--ease\) 2; \}/);
    expect(css).toMatch(/@keyframes hand-calls \{ 0% \{ opacity: 0; scale: 1; \}/);
  });
});

it('takes the page back into its card from the whole stage: nothing in it is laid out anew', () => {
  const card = { x: 16, y: 300, w: 173, h: 260, s: .444, fx: 0, round: 16 };
  const [out, home] = shrinkOf(card, 390, 390);
  expect(Number(out!.scale) * 390 * card.s).toBeCloseTo(390);
  expect(out!.translate).toBe('-16.0px -300px');
  expect(home).toMatchObject({ translate: '0px 0px', scale: '1' });
});

it('shows no other work past the edges of one that grows to the whole screen: the grid under it is out of sight from the press on', () => {
  expect(css).toMatch(/\.app:is\(\[data-view\], \[data-reel\]\) \.strip \.work, \.app:is\(\[data-view\], \[data-reel\]\) \.strip \.work-say \{ opacity: 0; pointer-events: none; \}/);
  // The one frame that is lent goes on showing.
  expect(css).toMatch(/\.strip:is\(\[data-lends\], \[data-homes\]\) \.work\[data-lends\] \{ opacity: 1 !important; \}/);
});
