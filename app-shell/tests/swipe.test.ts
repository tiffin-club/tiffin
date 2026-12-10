import { describe, expect, it } from 'vitest';
import { arrowOf, axisOf, offsetOf, stepOf, keyStep, sweeper, wheeler } from '../web/src/swipe.js';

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
    expect(keyStep('x', 'ArrowDown')).toBe(0);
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

// Owner 12-10: on the web a swipe works in every direction, by a wheel or a trackpad as by a finger.
describe('a wheel or a trackpad swipe', () => {
  it('a notch of a wheel is a step, down or right goes on, up or left goes back', () => {
    expect(wheeler()({ dy: 100 }, 0)).toEqual({ axis: 'y', step: 1 });
    expect(wheeler()({ dy: -100 }, 0)).toEqual({ axis: 'y', step: -1 });
    expect(wheeler()({ dx: 100 }, 0)).toEqual({ axis: 'x', step: 1 });
    expect(wheeler()({ dx: -100 }, 0)).toEqual({ axis: 'x', step: -1 });
  });
  it('a long glide is one step, and a hand that rests and swipes again is another', () => {
    const w = wheeler();
    const got = [0, 16, 32, 48, 64, 80, 96, 112].map((t) => w({ dx: 12 }, t));
    expect(got.filter(Boolean)).toHaveLength(1);
    expect(w({ dx: 12 }, 400)).toBeNull();
    const again = [700, 716, 732, 748].map((t) => w({ dx: 12 }, t));
    expect(again.filter(Boolean)).toHaveLength(1);
  });
  it('a tremor of the fingers on the pad is no step', () => {
    const w = wheeler();
    expect([0, 16, 32].map((t) => w({ dy: 3 }, t)).filter(Boolean)).toHaveLength(0);
  });
  it('the arrow keys are steps along their own axis', () => {
    expect(arrowOf('ArrowDown')).toEqual({ axis: 'y', step: 1 });
    expect(arrowOf('ArrowLeft')).toEqual({ axis: 'x', step: -1 });
    expect(arrowOf('a')).toBeNull();
  });
});
