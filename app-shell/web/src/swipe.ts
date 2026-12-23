/**
 * How a tab turns its pages: Mine is swiped up and down (owner 12-10, the thumb's way), its page turning over like a
 * leaf of a book, and Mine opens on a page full screen (stow.ts), where a drag down folds the page into the gallery
 * instead of turning it back. The Lounge and every other tab turn sideways, like a magazine (owner 12-18, VC Lounge A2:
 * a sideways swipe goes through the Lounge's pages in order). The bridge reports a drag on its own axis only (dy for
 * vertical, dx for sideways).
 */
export type Axis = 'x' | 'y';
export type Drag = { dx?: number; dy?: number; v?: number };

export const axisOf = (tab: string): Axis => (tab === 'mine' ? 'y' : 'x');

const along = (axis: Axis, m: Drag): number | null => { const d = axis === 'y' ? m.dy : m.dx; return typeof d === 'number' ? d : null; };

/** Where the page on stage sits under the finger; at the first or last page it gives a little, then stops. */
export function offsetOf(axis: Axis, m: Drag, at: number, count: number): number | null {
  const d = along(axis, m);
  if (d === null) return null;
  return (d > 0 && at === 0) || (d < 0 && at === count - 1) ? d * GIVE : d;
}

/** How much of a drag the first or last page gives. */
const GIVE = .24;

/** What a key at the first or last page moves the page by, as a 100 px drag there would; 0 where the key turns the page. */
export const edgeOf = (at: number, count: number, step: 1 | -1): number =>
  (step < 0 && at === 0) || (step > 0 && at === count - 1) ? -step * 100 * GIVE : 0;

/** On release: +1 the next page (swipe up, or left), -1 the one before, 0 stays; null if the drag was not on this axis. */
export function stepOf(axis: Axis, m: Drag, size: number): 1 | -1 | 0 | null {
  const d = along(axis, m);
  if (d === null) return null;
  const v = m.v ?? 0;
  return d < -size * .2 || v < -.45 ? 1 : d > size * .2 || v > .45 ? -1 : 0;
}

/**
 * What a key does to the pages: down, up, Page Down and Page Up turn them on every tab, and so do right and left
 * (owner 12-15: on a computer the arrows stay inside the tiffin; Ctrl or Cmd with them steps Mine and the Lounge, posture.ts keyDoes).
 */
export const keyStep = (_axis: Axis, key: string): 1 | -1 | 0 =>
  key === 'ArrowDown' || key === 'PageDown' || key === 'ArrowRight' ? 1 : key === 'ArrowUp' || key === 'PageUp' || key === 'ArrowLeft' ? -1 : 0;

/**
 * A finger's path told the way the bridge tells a drag, for a surface that is not a page (the rail): it locks to an axis
 * once it is clearly along one (10 px, one and a half times the other), then reports how far along that axis, and on
 * release how fast over its last 100 ms (px per ms; none if the hand rested before letting go). Only between a press and its
 * end: a mouse passing over the surface moves too, and is no sweep (owner 12-23).
 */
export function sweeper() {
  let on = false, sx = 0, sy = 0, axis: Axis | 'no' | null = null, pts: [number, number][] = [], last: Drag = {};
  const reset = (): void => { on = false; axis = null; pts = []; last = {}; };
  return {
    start(x: number, y: number, t: number): void { sx = x; sy = y; reset(); on = true; pts = [[t, y]]; },
    move(x: number, y: number, t: number): Drag | null {
      if (!on) return null;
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
