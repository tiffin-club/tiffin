import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACK_MS, HOLD_MS, SLOP, TEAR_FROM, TEAR_MS, depthOf, holeAt, liftUnheard, pressOf, pullOf } from '../web/src/shield.js';

/*
 * The shield over a Lounge card (owner 2026-12-19/20: a slow press breaks through into Focus, a quick tap opens the card menu;
 * dense and weighty, never a thin cheap ripple). Feel standard from the home research (2026-12-20): give under the finger
 * within 100 ms, a release springs back in 240 ms and opens the menu, a hold commits at about 600 ms, 10 px of travel cancels.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css');

describe('the shield\'s timing', () => {
  it('commits at about 400 ms (owner 12-20: 600 was a long wait; the tear\'s opening fills the rest)', () => {
    expect(HOLD_MS).toBe(400);
    expect(pressOf(399, 0, false)).toBe('hold');
    expect(pressOf(400, 0, false)).toBe('focus');
  });
  it('a release before that is the card menu, even a 120 ms tap; a finger that travels is a scroll', () => {
    expect(pressOf(120, 2, true)).toBe('menu');
    expect(pressOf(380, 4, true)).toBe('menu');
    expect(pressOf(300, SLOP + 1, false)).toBe('none');
    expect(pressOf(700, SLOP + 1, true)).toBe('none');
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
    expect(css).toMatch(/\.shelf \.card\[data-held\] \{ transform: scale\(calc\(\.97 - \.025 \* var\(--p, 0\)\)\); transition: transform 90ms/);
    expect(css).toMatch(/\.shelf \.card \{[^}]*transition: transform 240ms cubic-bezier\(\.22, 1, \.36, 1\)/);
  });
  it('from a tablet\'s width it begins at its own size and only the press sinks it, as deep as on a phone: a swipe never draws the edges in (owner 12-23)', () => {
    expect(css).toMatch(/@media \(min-width: 720px\) and \(prefers-reduced-motion: no-preference\) \{\n  \.slot\[data-hero\] > \.card:active \{ transform: none; opacity: 1; \}\n  \.slot\[data-hero\] > \.card\[data-held\], \.slot\[data-hero\]:has\(> \.card\[data-held\]\) > :is\(\.card-live, \.membrane\) \{ transform: scale\(calc\(1 - \.055 \* var\(--p, 0\)\)\); \}/);
  });
  it('near the end the membrane is drawn in toward the finger, so the picture bends into it, not only brightens', () => {
    expect(pullOf(depthOf(HOLD_MS / 3))).toBe(0);
    expect(pullOf(1)).toBe(1);
    expect(pullOf(depthOf(HOLD_MS * 0.8))).toBeGreaterThan(0.3);
    expect(css).not.toMatch(/\.shelf \.card\[data-held\]::after \{ content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; mix-blend-mode: screen;/);
    expect(read('membrane.ts')).toMatch(/s \+= d \* \(0\.42 \* uPull \* exp/);
  });
  it('tears a ragged hole at the fingertip that opens past the screen\'s corners in about 450 ms, its pieces thrown outward', () => {
    expect(TEAR_MS).toBe(450);
    expect(holeAt(0, 900)).toBe(TEAR_FROM);
    expect(holeAt(TEAR_MS, 900)).toBeGreaterThan(900);
    expect(holeAt(TEAR_MS / 3, 900)).toBeGreaterThan(450);
    const m = read('membrane.ts');
    expect(m).toMatch(/float edge = uHole \* \(1\.0 \+ 0\.16 \* wob/);
    expect(m).toMatch(/s -= dir \* near \* \(10\.0 \+ 30\.0 \* uOpen\);/);
  });
  it('Focus is under the hole at once and comes up from behind it, a little larger and soft, settling sharp', () => {
    expect(read('Strip.tsx')).toMatch(/onOpen\(id, shelf, !still\.current\);/);
    expect(read('App.tsx')).toMatch(/<div className="player-stage" data-torn=\{focused\.torn \? '' : undefined\}>/);
    expect(css).toMatch(/@keyframes player-torn \{ from \{ scale: 1\.04; filter: blur\(10px\); \} to \{ scale: 1; filter: none; \} \}/);
    expect(css).toMatch(/\.membrane\[data-screen\] \{ position: fixed; z-index: 60;/);
  });
  it('writes the depth every frame and the press is the card\'s own, with no selection or callout', () => {
    const strip = read('Strip.tsx');
    expect(strip).toMatch(/const p = depthOf\(ms\);\n      depthOn\(el, p\); skin\.depth\(p\);/);
    expect(strip).toMatch(/onContextMenu=\{\(e\) => e\.preventDefault\(\)\}/);
    expect(css).toMatch(/\.shelf \.card \{ -webkit-touch-callout: none; user-select: none;/);
  });
  it('the finger that broke through is the card\'s until it lifts: its lift makes no click on the page now under it (12-22: held a second, it clicked it)', () => {
    expect(read('Strip.tsx')).toMatch(/q\.done = true; end\(true\);\n        if \(touch\) liftUnheard\(el\);/);
    const el = new EventTarget(), lift = (): boolean => el.dispatchEvent(new Event('touchend', { cancelable: true }));
    liftUnheard(el);
    expect(lift()).toBe(false);
    // That one lift only: the next touch is its own.
    expect(lift()).toBe(true);
  });
  it('has a key: Enter or Space brings up the card\'s rail, and the rail\'s Open opens the page', () => {
    expect(read('Strip.tsx')).toMatch(/onClick=\{\(e\) => \{ if \(e\.detail === 0\) \{ pressedOn\(e\.currentTarget\.parentElement\); if \(tapOpens\) onOpen\(p\.id, s\); else onMenu\(p\.id, s\); \} \}\}/);
    expect(read('App.tsx')).toMatch(/onOpen=\{\(\) => \{ const q = pick; setRailUp\(false\); setFocused\(\{ line: q\.shelf, id: q\.id \}\); \}\}/);
  });
  it('honours reduced motion: no sink, no tear, a plain veil that deepens', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  \.shelf \.card, \.shelf \.card\[data-held\] \{ transform: none; transition: none; \}/);
  });
  it('names no film or brand in the code', () => {
    expect(read('shield.ts') + read('Strip.tsx') + read('membrane.ts')).not.toMatch(/dune|arrakis|atreides/i);
  });
});
