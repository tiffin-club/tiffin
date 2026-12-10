/**
 * How a tab turns its pages (owner 12-09): the Lounge is swiped up and down, one page under the next; Mine too (owner 12-10,
 * the thumb's way), but its page turns over like a leaf of a book; every other tab turns sideways, like a magazine. The bridge reports a drag on its own axis only (dy for vertical, dx for sideways).
 */
export type Axis = 'x' | 'y';
export type Drag = { dx?: number; dy?: number; v?: number };

export const axisOf = (tab: string): Axis => (tab === 'lounge' || tab === 'mine' ? 'y' : 'x');

const along = (axis: Axis, m: Drag): number | null => { const d = axis === 'y' ? m.dy : m.dx; return typeof d === 'number' ? d : null; };

/** Where the page on stage sits under the finger; at the first or last page it gives a little, then stops. */
export function offsetOf(axis: Axis, m: Drag, at: number, count: number): number | null {
  const d = along(axis, m);
  if (d === null) return null;
  return (d > 0 && at === 0) || (d < 0 && at === count - 1) ? d * .24 : d;
}

/** On release: +1 the next page (swipe up, or left), -1 the one before, 0 stays; null if the drag was not on this axis. */
export function stepOf(axis: Axis, m: Drag, size: number): 1 | -1 | 0 | null {
  const d = along(axis, m);
  if (d === null) return null;
  const v = m.v ?? 0;
  return d < -size * .2 || v < -.45 ? 1 : d > size * .2 || v > .45 ? -1 : 0;
}

/**
 * A wheel or a trackpad swipe told as one step (owner 12-10: a swipe works in every direction on the web, not only under a
 * finger). It adds up along the axis it leans to; at 40 px it is a step (+1 down or right, -1 up or left) and the rest of
 * that swipe, its glide included, is let go until the hand has been off for 160 ms. So a notch of a wheel is a step, and a
 * long glide is still one.
 */
export function wheeler() {
  let sum = 0, on: Axis | null = null, spent = false, seen = -1e9;
  return (m: Drag, t: number): { axis: Axis; step: 1 | -1 } | null => {
    if (t - seen > 160) { sum = 0; on = null; spent = false; }
    seen = t;
    const dx = m.dx ?? 0, dy = m.dy ?? 0, axis: Axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (spent) return null;
    if (axis !== on) { on = axis; sum = 0; }
    sum += axis === 'x' ? dx : dy;
    if (Math.abs(sum) < 40) return null;
    spent = true;
    return { axis, step: sum > 0 ? 1 : -1 };
  };
}

/** The arrow keys as steps: down and right go on, up and left go back. */
export const arrowOf = (key: string): { axis: Axis; step: 1 | -1 } | null =>
  key === 'ArrowDown' ? { axis: 'y', step: 1 } : key === 'ArrowUp' ? { axis: 'y', step: -1 } : key === 'ArrowRight' ? { axis: 'x', step: 1 } : key === 'ArrowLeft' ? { axis: 'x', step: -1 } : null;

export const keyStep = (axis: Axis, key: string): 1 | -1 | 0 =>
  key === (axis === 'y' ? 'ArrowDown' : 'ArrowRight') ? 1 : key === (axis === 'y' ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;

/**
 * A finger's path told the way the bridge tells a drag, for a surface that is not a page (the rail): it locks to an axis
 * once it is clearly along one (10 px, one and a half times the other), then reports how far along that axis, and on
 * release how fast over its last 100 ms (px per ms; none if the hand rested before letting go).
 */
export function sweeper() {
  let sx = 0, sy = 0, axis: Axis | 'no' | null = null, pts: [number, number][] = [], last: Drag = {};
  const reset = (): void => { axis = null; pts = []; last = {}; };
  return {
    start(x: number, y: number, t: number): void { sx = x; sy = y; reset(); pts = [[t, y]]; },
    move(x: number, y: number, t: number): Drag | null {
      const dx = x - sx, dy = y - sy;
      if (axis === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
        axis = Math.abs(dy) > 1.5 * Math.abs(dx) ? 'y' : Math.abs(dx) > 1.5 * Math.abs(dy) ? 'x' : 'no';
        if (axis === 'x') pts = [[t, x]];
      }
      if (axis !== 'x' && axis !== 'y') return null;
      pts.push([t, axis === 'y' ? y : x]);
      while (pts.length > 2 && t - pts[0]![0] > 100) pts.shift();
      last = axis === 'y' ? { dy } : { dx };
      return last;
    },
    end(t: number): Drag | null {
      if (axis !== 'x' && axis !== 'y') { reset(); return null; }
      const a = pts[0]!, b = pts[pts.length - 1]!;
      const v = t - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
      const out = { ...last, v };
      reset();
      return out;
    },
    /** The touch was taken away: a locked sweep is let go where it began. */
    cancel(): Drag | null {
      const out = axis === 'y' ? { dy: 0, v: 0 } : axis === 'x' ? { dx: 0, v: 0 } : null;
      reset();
      return out;
    },
  };
}
