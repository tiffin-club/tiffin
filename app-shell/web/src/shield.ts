/*
 * The shield over a card in the Lounge (owner 2026-12-19/20; feel standard from the home research, 2026-12-20). A quick tap is
 * never dead: the card gives under the finger within 100 ms, springs back and opens the card menu. A slow press deepens the
 * give and breaks through at about 600 ms (just past a phone's 0.5 s long press, so it reads as deliberate) into Focus.
 * The weight is dense: the whole card sinks as one body and the field tightens at the fingertip; no ring spreads outward.
 */

/** Held this long, the press breaks through. */
export const HOLD_MS = 600;
/** A finger that moves farther than this is scrolling, not pressing (INTERACTION_SPEC's tap rule). */
export const SLOP = 10;
/** The give after a release, and the breach before Focus opens. */
export const BACK_MS = 240, BREACH_MS = 140;

/** How far the press has gone through the shield, 0 to 1: slow at first, gathering weight. */
export const depthOf = (ms: number): number => { const t = Math.min(1, Math.max(0, ms / HOLD_MS)); return t * t * (3 - 2 * t); };

/** What a press comes to: still held, broken through (Focus), or let go before that (the card menu), or a scroll (nothing). */
export function pressOf(ms: number, moved: number, up: boolean): 'hold' | 'focus' | 'menu' | 'none' {
  if (moved > SLOP) return 'none';
  if (ms >= HOLD_MS) return 'focus';
  return up ? 'menu' : 'hold';
}
