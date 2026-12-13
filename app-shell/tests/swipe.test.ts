import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { axisOf, edgeOf, offsetOf, peekOf, PEEK, stepOf, keyStep, sweeper } from '../web/src/swipe.js';

// Owner 12-09: the Lounge is swiped up and down; Mine keeps its sideways turn.
describe('how a tab turns its pages', () => {
  it('the Lounge and Mine turn on the vertical axis, every other tab on the horizontal', () => {
    expect(axisOf('lounge')).toBe('y');
    expect(axisOf('mine')).toBe('y');
    expect(axisOf('like')).toBe('x');
    expect(axisOf('favorite')).toBe('x');
  });
  it('only a drag on the tab\'s own axis moves the page', () => {
    expect(offsetOf('y', { dy: -120 }, 0, 3)).toBe(-120);
    expect(offsetOf('y', { dx: -120 }, 0, 3)).toBeNull();
    expect(offsetOf('x', { dx: -120 }, 0, 3)).toBe(-120);
    expect(offsetOf('x', { dy: -120 }, 0, 3)).toBeNull();
  });
  it('at the first or last page the drag gives a little, then stops', () => {
    expect(offsetOf('y', { dy: 100 }, 0, 3)).toBeCloseTo(24);
    expect(offsetOf('y', { dy: -100 }, 2, 3)).toBeCloseTo(-24);
    expect(offsetOf('y', { dy: -100 }, 0, 3)).toBe(-100);
  });
  it('a swipe up goes to the next page, a swipe down to the one before; a short slow drag stays', () => {
    expect(stepOf('y', { dy: -200, v: 0 }, 800)).toBe(1);
    expect(stepOf('y', { dy: 200, v: 0 }, 800)).toBe(-1);
    expect(stepOf('y', { dy: -30, v: -0.6 }, 800)).toBe(1); // a flick
    expect(stepOf('y', { dy: -30, v: 0 }, 800)).toBe(0);
    expect(stepOf('y', { dx: -400, v: 0 }, 800)).toBeNull();
    expect(stepOf('x', { dx: -400, v: 0 }, 400)).toBe(1);
  });
  it('the arrows follow the axis', () => {
    expect(keyStep('y', 'ArrowDown')).toBe(1);
    expect(keyStep('y', 'ArrowUp')).toBe(-1);
    expect(keyStep('y', 'ArrowRight')).toBe(0);
    expect(keyStep('x', 'ArrowRight')).toBe(1);
    expect(keyStep('x', 'ArrowLeft')).toBe(-1);
  });
  // Owner 12-11: a sideways tab has nothing else for up and down, so they turn its pages too; no arrow is left dead.
  it('on a sideways tab, down and up turn the pages as well', () => {
    expect(keyStep('x', 'ArrowDown')).toBe(1);
    expect(keyStep('x', 'ArrowUp')).toBe(-1);
  });
  // Owner 12-11: Page Down and Page Up turn the page on every tab; the one-letter keys are left to typing.
  it('Page Down is the next page and Page Up the one before, on every tab', () => {
    for (const a of ['x', 'y'] as const) { expect(keyStep(a, 'PageDown')).toBe(1); expect(keyStep(a, 'PageUp')).toBe(-1); }
    expect(keyStep('y', 'j')).toBe(0);
  });
  it('a page sends up no one-letter keys', () => {
    const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
    expect(bridge).toContain('["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Escape"]');
  });
  it('on the Lounge and Mine, left and right stay the line\'s, not the page\'s', () => {
    expect(keyStep('y', 'ArrowLeft')).toBe(0);
    expect(keyStep('y', 'ArrowRight')).toBe(0);
  });
});

// Owner 12-10: one hand. The thumb starts at the foot, on the rail, so a sweep that starts there turns the page as well.
describe('a sweep told from the touch alone, for a surface that is not a page', () => {
  it('a tap or a small move tells nothing', () => {
    const s = sweeper();
    s.start(100, 700, 0);
    expect(s.move(104, 697, 20)).toBeNull();
    expect(s.end(40)).toBeNull();
  });

  it('a sweep up locks to the vertical axis and tells how far and how fast', () => {
    const s = sweeper();
    s.start(200, 700, 0);
    expect(s.move(201, 690, 16)).toBeNull(); // not yet clearly along one way
    expect(s.move(203, 660, 32)).toEqual({ dy: -40 });
    expect(s.move(205, 600, 48)).toEqual({ dy: -100 });
    const end = s.end(60);
    expect(end?.dy).toBe(-100);
    expect(end?.v).toBeLessThan(-.45); // a flick
  });

  it('a sweep along locks to the horizontal axis, and a slow one has no speed', () => {
    const s = sweeper();
    s.start(300, 400, 0);
    expect(s.move(250, 402, 400)).toEqual({ dx: -50 });
    expect(s.move(200, 404, 800)).toEqual({ dx: -100 });
    const end = s.end(1200);
    expect(end?.dx).toBe(-100);
    expect(end?.v).toBe(0);
  });

  it('a diagonal that is clearly neither tells nothing, and a cancel lets a locked sweep go', () => {
    const s = sweeper();
    s.start(100, 100, 0);
    expect(s.move(140, 140, 20)).toBeNull();
    expect(s.end(30)).toBeNull();
    s.start(100, 600, 0);
    s.move(100, 500, 20);
    expect(s.cancel()).toEqual({ dy: 0, v: 0 });
  });
});

// Owner 12-11: a key at the first or last page gets the little give a finger gets there, then lets go. The end is felt, not told.
describe('a key at the end of the pages gives a little', () => {
  it('up at the first page or down at the last moves the page as a 100 px drag there would', () => {
    expect(edgeOf(0, 3, -1)).toBe(offsetOf('y', { dy: 100 }, 0, 3));
    expect(edgeOf(2, 3, 1)).toBe(offsetOf('y', { dy: -100 }, 2, 3));
  });
  it('anywhere else it turns the page and gives nothing', () => {
    expect(edgeOf(0, 3, 1)).toBe(0);
    expect(edgeOf(1, 3, -1)).toBe(0);
  });
  it('the pages ask it before they turn on a key', () => {
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).toMatch(/edgeOf\(at, pages\.length, s\)/);
  });
});

describe('a page held under the finger shows the next one at its edge', () => {
  it('lies flat at rest: edge to edge, no scale', () => {
    expect(peekOf('y', 1, 0, false, false)).toBe('translateY(calc(100% + 0px))');
    expect(peekOf('x', -1, 0, false, false)).toBe('translateX(calc(-100% + 0px))');
  });
  it('held, draws in to a card with a gap, so the next page stands inside the screen by the gap and the drawn-in margin', () => {
    expect(peekOf('y', 1, -40, true, false)).toBe(`translateY(calc(1 * (${PEEK.scale * 100}% + ${PEEK.gap}px) + -40px)) scale(${PEEK.scale})`);
    expect(peekOf('x', 0, 30, true, false)).toContain('scale(0.88)');
    // The next card's near edge, as a share of the screen: (k·(s + gap) − (1 − s)/2) with no drag is inside 1.
    const near = 1 * (PEEK.scale + 10 / 844) - (1 - PEEK.scale) / 2;
    expect(near).toBeLessThan(1);
  });
  it('for a person who asked for less motion, follows the finger flat, with no drawing in', () => {
    expect(peekOf('y', 1, -40, true, true)).toBe('translateY(calc(100% + -40px))');
  });
  it('the pages hold it while a finger is on them, never Mine\'s leaves, and round as they draw in', () => {
    const src = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(src).toMatch(/const held = !book && !settle && drag !== 0;/);
    expect(src).toContain('peekOf(axis, i - at, drag, held, still.current)');
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toContain('.pages[data-peek] iframe { border-radius: 24px; }');
  });
});
