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

export const keyStep = (axis: Axis, key: string): 1 | -1 | 0 =>
  key === (axis === 'y' ? 'ArrowDown' : 'ArrowRight') ? 1 : key === (axis === 'y' ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
