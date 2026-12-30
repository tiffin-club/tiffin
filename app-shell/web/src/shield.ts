/*
 * A press on a work that is only watched (Reel.tsx). The way into the work is the hand, a button that is always there; a finger that rests on the
 * work does the same as a shortcut. While it is held nothing happens to the work and nothing leaves the screen: the hand lights where it stands, and
 * the work is touched as the finger lifts, never under a finger still down, so one that rested and then swipes only turns the page.
 */

/** Held this long, the hand lights: lifted, the work is touched. Longer than a finger that only rests before it sweeps. */
export const HOLD_MS = 700;
/** A finger that moves farther than this is scrolling, not pressing (INTERACTION_SPEC's tap rule). */
export const SLOP = 10;

/** What a press comes to: still held, the work touched (Focus), let go before that (a tap), or a scroll (nothing). */
export function pressOf(ms: number, moved: number, up: boolean): 'hold' | 'focus' | 'menu' | 'none' {
  if (moved > SLOP) return 'none';
  if (ms >= HOLD_MS) return 'focus';
  return up ? 'menu' : 'hold';
}

/** The finger that went in is still the card's until it lifts, however long it stays: its lift makes no click, which would land on the page now under it. */
export const liftUnheard = (el: EventTarget): void => el.addEventListener('touchend', (up: Event) => up.preventDefault(), { once: true, passive: false });

/** A page's card: where it stands on the stage, how the page is drawn in it (feed.ts drawnIn), and its corners. */
export type Held = { x: number; y: number; w: number; h: number; s: number; fx: number; round: number };
/** One end of a page's way between its card and the whole stage. */
export type Step = { translate: string; scale: string; clipPath: string };
const clip = (c: Held): string => `inset(0px ${(-c.fx / c.s).toFixed(1)}px calc(100% - ${(c.h / c.s).toFixed(1)}px) ${(-c.fx / c.s).toFixed(1)}px round ${(c.round / c.s).toFixed(1)}px)`;

/** Out of it: laid out in its card again (`wide`, the page's own width there), it starts as wide as the stage. */
export const shrinkOf = (c: Held, stage: number, wide: number): Step[] => {
  const k = stage / (wide * c.s);
  return [{ translate: `${(-c.x - k * c.fx).toFixed(1)}px ${-c.y}px`, scale: String(k), clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { translate: '0px 0px', scale: '1', clipPath: clip(c) }];
};
