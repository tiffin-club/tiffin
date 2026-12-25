import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACK_MS, GIVE_AT, HOLD_MS, PULL_FROM, SLOP, TEAR_FROM, TEAR_MS, depthOf, holeAt, liftUnheard, pressOf, pullOf, growOf, shrinkOf } from '../web/src/shield.js';

/*
 * The shield over a Lounge card (owner 2026-12-19/20: a slow press breaks through into Focus, a quick tap opens the card menu;
 * dense and weighty, never a thin cheap ripple). Feel standard from the home research (2026-12-20): give under the finger
 * within 100 ms, a release springs back in 240 ms and opens the menu, a hold commits at about 700 ms (owner 12-23), 10 px of travel cancels.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css');

describe('the shield\'s timing', () => {
  // Owner 12-23: at 400 ms a finger that rested before turning the page went into Focus ("다음 페이지를 넘기고 싶은 건지
  // 이 내용을 보고 싶은 건지 분간하기가 힘듦"), so the way in is a slow press.
  it('commits at about 700 ms, past a finger that only rests before it turns the page', () => {
    expect(HOLD_MS).toBe(700);
    expect(pressOf(500, 0, false)).toBe('hold');
    expect(pressOf(699, 0, false)).toBe('hold');
    expect(pressOf(700, 0, false)).toBe('focus');
  });
  it('a release before that is the card menu, even a 120 ms tap; a finger that travels is a scroll', () => {
    expect(pressOf(120, 2, true)).toBe('menu');
    expect(pressOf(380, 4, true)).toBe('menu');
    expect(pressOf(300, SLOP + 1, false)).toBe('none');
    expect(pressOf(900, SLOP + 1, true)).toBe('none');
  });
  it('deepens slowly at first and gathers weight, from 0 to 1', () => {
    expect(depthOf(0)).toBe(0);
    expect(depthOf(HOLD_MS)).toBe(1);
    expect(depthOf(HOLD_MS / 4)).toBeLessThan(0.25);
    expect(depthOf(HOLD_MS * 3 / 4)).toBeGreaterThan(0.75);
    expect(BACK_MS).toBe(240);
  });
});

describe('how it looks and answers', () => {
  it('gives at once: the card sinks as one body within 90 ms of the press, and springs back in 240 ms', () => {
    expect(css).toMatch(/\.reel \.slot:has\(> \.card\[data-held\]\) \{ transform: scale\(calc\(1 - \.055 \* var\(--p, 0\)\)\); transition-duration: 90ms; \}/);
    expect(css).toMatch(/\.reel \.slot \{ transform-origin: [^}]*transition: transform 240ms cubic-bezier\(\.22, 1, \.36, 1\)/);
  });
  it('near the end the membrane is drawn in toward the finger, so the picture bends into it, not only brightens', () => {
    expect(pullOf(depthOf(HOLD_MS / 3))).toBe(0);
    expect(pullOf(1)).toBe(1);
    expect(pullOf(depthOf(HOLD_MS * 0.8))).toBeGreaterThan(0.3);
    expect(css).not.toMatch(/\.card\[data-held\]::after \{ content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; mix-blend-mode: screen;/);
    expect(read('membrane.ts')).toMatch(/s \+= d \* \(0\.42 \* uPull \* exp/);
  });
  it('parts as a hairline at the fingertip, then opens past the screen\'s corners in about 620 ms, leaving gently (owner 12-23: finer)', () => {
    expect(TEAR_MS).toBe(620);
    expect(holeAt(0, 900)).toBe(TEAR_FROM);
    expect(holeAt(60, 900)).toBeLessThan(60);
    expect(holeAt(TEAR_MS / 2, 900)).toBeGreaterThan(450);
    expect(holeAt(TEAR_MS, 900)).toBeGreaterThan(900);
    expect(read('membrane.ts')).toMatch(/s -= dir \* near \* \(10\.0 \+ 30\.0 \* uOpen\);/);
  });
  it('over a page that plays, lays glass clear about the finger, never a grey sheet', () => {
    const m = read('membrane.ts');
    expect(css).toMatch(/\.membrane-glass \{ position: fixed; inset: 0; z-index: 59; pointer-events: none; \}/);
    expect(m).toMatch(/if \(over\) veil\(tap\.x, tap\.y, r, /);
    expect(m).toMatch(/if \(way\) page\?\.animate\(way,/);
  });
  it('grows the page out of its card to the whole stage, and takes it back the same way: nothing in it is laid out anew', () => {
    const card = { x: 16, y: 300, w: 173, h: 260, s: .444, fx: 0, round: 16 }, [from, there] = growOf(card, 390);
    expect(from).toMatchObject({ translate: '16px 300px', scale: String(173 / 390) });
    expect(there).toMatchObject({ translate: '0px 0px', scale: '1', clipPath: 'inset(0px 0px 0px 0px round 0px)' });
    const [out, home] = shrinkOf(card, 390, 390);
    expect(Number(out!.scale) * 390 * card.s).toBeCloseTo(390);
    expect(out!.translate).toBe('-16.0px -300px');
    expect(home).toMatchObject({ translate: '0px 0px', scale: '1' });
  });
  it('the hand hears it begin to give, once, on the way: never on a quick tap', () => {
    expect(depthOf(GIVE_AT)).toBeCloseTo(PULL_FROM, 1);
    expect(GIVE_AT).toBeGreaterThan(120);
    expect(read('Reel.tsx')).toMatch(/if \(!gave && ms >= GIVE_AT\) \{ gave = true; feel\('give'\); \}/);
  });
  it('Focus is under the hole at once and comes up from behind it, a little larger and soft, settling sharp', () => {
    expect(read('Reel.tsx')).toMatch(/onOpen\(q\.id, !still\.current\);/);
    expect(read('App.tsx')).toMatch(/<div className="player-stage" data-torn=\{focused\.torn \? '' : undefined\}>/);
    expect(css).toMatch(/@keyframes player-torn \{ from \{ scale: 1\.04; filter: blur\(10px\); \} to \{ scale: 1; filter: none; \} \}/);
    expect(css).toMatch(/\.membrane\[data-screen\] \{ position: fixed; z-index: 60;/);
  });
  it('writes the depth every frame and the press is the card\'s own, with no selection or callout', () => {
    const reel = read('Reel.tsx');
    expect(reel).toMatch(/const p = depthOf\(ms\);\n      depthOn\(el, p\); skin\.depth\(p\);/);
    expect(reel).toMatch(/onContextMenu=\{\(e\) => e\.preventDefault\(\)\}/);
    expect(css).toMatch(/:is\(\.work, \.reel\) \.card \{[^}]*-webkit-touch-callout: none; user-select: none;/);
  });
  it('the finger that broke through is the card\'s until it lifts: its lift makes no click on the page now under it (12-22: held a second, it clicked it)', () => {
    expect(read('Reel.tsx')).toMatch(/if \(e\.pointerType === 'touch'\) liftUnheard\(q\.el\);\n      feel\('breach'\); q\.skin\.tear\(/);
    const el = new EventTarget(), lift = (): boolean => el.dispatchEvent(new Event('touchend', { cancelable: true }));
    liftUnheard(el);
    expect(lift()).toBe(false);
    // That one lift only: the next touch is its own.
    expect(lift()).toBe(true);
  });
  it('has a key: Enter or Space brings up the work\'s rail, and the rail\'s Open opens the page', () => {
    expect(read('Reel.tsx')).toMatch(/onClick=\{\(e\) => \{ if \(e\.detail === 0\) \{ pressedOn\(e\.currentTarget\.parentElement\); onMenu\(p\.id\); \} \}\}/);
    expect(read('App.tsx')).toMatch(/onOpen=\{\(\) => \{ const q = pick; setRailUp\(false\); setFocused\(\{ line: q\.shelf, id: q\.id \}\); \}\}/);
  });
  it('honours reduced motion: no sink, no tear, a plain veil that deepens', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  :is\(\.work, \.reel\) \.slot, \.work \.slot:has\(> \.card:active\), \.reel \.slot:has\(> \.card\[data-held\]\) \{ transform: none; transition: none; \}/);
  });
  it('names no film or brand in the code', () => {
    expect(read('shield.ts') + read('Reel.tsx') + read('membrane.ts')).not.toMatch(/dune|arrakis|atreides/i);
  });
});
