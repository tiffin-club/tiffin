/*
 * Where the way out of the whole screen stands (Whole.tsx), in numbers alone. No DOM. A tab at an edge, off what the page has there: on a phone held
 * upright at the side, over the thumbs and within reach of one; on one that lies at the top, in the middle, as far from both as there is.
 */
import type { Rect } from './safe.js';

export type Side = 'left' | 'right' | 'top';
/** Where its middle is along that edge, as a part of it. */
export interface Kept { side: Side; at: number }
export interface Edges { top: number; right: number; bottom: number; left: number }

/** What answers a finger there, along the edge and in from it, and the strip it draws out: four places of 48, and the air before and after them. */
export const TAB = { along: 64, deep: 44 } as const, STRIP = 4 * 48, AIR = 12;
const STEP = 8;

/** How much of the one lies on the other. */
const over = (r: Rect, w: Rect): number => Math.max(0, Math.min(r.x + r.w, w.x + w.w) - Math.max(r.x, w.x)) * Math.max(0, Math.min(r.y + r.h, w.y + w.h) - Math.max(r.y, w.y));

export interface Asked { w: number; h: number; insets: Edges; /** The side the island is on, lying. */ turned: 'left' | 'right' | null; /** A work turned on its side on a phone held upright: its own top is at a side of the screen. */ lie: -1 | 0 | 1; by: Kept | null; words: readonly Rect[]; was: Kept | null }
/** Their own place for it, or the first one, and from there the nearest that is clear of the page's words and buttons, or else the one that lies on the least of them; it stays where it was for as long as that is clear. `edge`: what the island takes of that side. */
export function tabAt({ w, h, insets, turned, lie, by, words, was }: Asked): Kept & { edge: number } {
  const side: Side = by?.side ?? (lie ? (lie === 1 ? 'right' : 'left') : w > h ? 'top' : 'right'), top = side === 'top', edge = top ? insets.top : side === turned ? insets[side] : 0, long = top ? w : h;
  const low = Math.max(AIR, top ? insets.left : insets.top) + TAB.along / 2, high = long - Math.max(AIR, top ? insets.right : insets.bottom) - TAB.along / 2, held = (v: number): number => Math.min(high, Math.max(low, v));
  if (by) return { side, edge, at: held(by.at * long) / long };
  const box = (v: number): Rect => (top ? { x: v - TAB.along / 2, y: edge, w: TAB.along, h: TAB.deep } : { x: side === 'right' ? w - edge - TAB.deep : edge, y: v - TAB.along / 2, w: TAB.deep, h: TAB.along });
  const lies = (v: number): number => words.reduce((n, r) => n + over(box(v), r), 0), first = held(long * (top || lie ? .5 : .3));
  let best = was && was.side === side ? held(was.at * long) : first, least = lies(best);
  for (let d = 0; least && d <= long; d += STEP) for (const v of [first + d, first - d]) if (v >= low && v <= high && lies(v) < least) { best = v; least = lies(v); }
  return { side, edge, at: best / long };
}

/** The strip begins where the tab stood, so that a second press there puts it away, and goes on along the edge from it; back, where there is no room after it. */
export function rest(v: number, long: number): { from: number; back: boolean } {
  const back = v - 24 + STRIP + AIR > long;
  return { back, from: Math.max(AIR, back ? v + 24 - STRIP : v - 24) };
}
