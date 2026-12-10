import { describe, expect, it } from 'vitest';
import { axisOf, offsetOf, stepOf, keyStep } from '../web/src/swipe.js';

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
