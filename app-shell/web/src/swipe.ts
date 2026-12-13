/**
 * How a tab turns its pages: the Lounge is swiped up and down, one page under the next; Mine too (owner 12-10,
 * the thumb's way), but its page turns over like a leaf of a book, and Mine opens on a page full screen (stow.ts), where a
 * drag down folds the page into the gallery instead of turning it back; every other tab turns sideways, like a magazine. The bridge reports a drag on its own axis only (dy for vertical, dx for sideways).
 */
export type Axis = 'x' | 'y';
export type Drag = { dx?: number; dy?: number; v?: number };

export const axisOf = (tab: string): Axis => (tab === 'lounge' || tab === 'mine' ? 'y' : 'x');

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

/** How far a page held under the finger draws in (peekOf), and the gap between it and the next. */
export const PEEK = { scale: .88, gap: 10 } as const;

/**
 * Where a page stands while the pages turn (k: its place from the page on stage, -1, 0 or 1; drag: px along the axis). At rest,
 * or for a person who asked for less motion, the pages lie flat edge to edge. Held by a finger, they draw in to cards with a gap,
 * so the next one already shows at the edge it will come from: told by shape, not by words.
 */
export function peekOf(axis: Axis, k: number, drag: number, held: boolean, still: boolean): string {
  const t = axis === 'y' ? 'translateY' : 'translateX';
  if (!held || still) return `${t}(calc(${k * 100}% + ${drag}px))`;
  return `${t}(calc(${k} * (${PEEK.scale * 100}% + ${PEEK.gap}px) + ${drag}px)) scale(${PEEK.scale})`;
}

/** What a key does to the pages: down, up, Page Down and Page Up turn them on every tab; left and right on a sideways tab only (on the Lounge and Mine they step the line). */
export const keyStep = (axis: Axis, key: string): 1 | -1 | 0 =>
  key === 'ArrowDown' || key === 'PageDown' || (axis === 'x' && key === 'ArrowRight') ? 1 : key === 'ArrowUp' || key === 'PageUp' || (axis === 'x' && key === 'ArrowLeft') ? -1 : 0;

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
