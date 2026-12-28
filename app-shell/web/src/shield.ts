/*
 * The shield over a card in the Lounge (owner 2026-12-19/20; feel standard from the home research, 2026-12-20). A quick tap is
 * never dead: the card gives under the finger within 100 ms, springs back and opens the card menu. A slow press deepens the
 * give and is armed at about 700 ms: the card sinks one step more, and it breaks through into Focus as the finger lifts, never
 * under a finger still down, so a finger that rested and then swipes only turns the page (owner 12-23: "포커스 모드로 진입되는 게 너무 조건이 라이트해서" at 400, a
 * finger resting before it turned the page went in; 12-20's 600 had been a long wait, before the tear filled the end).
 * The weight is dense: the whole card sinks as one body, and near the end the membrane is drawn in toward the finger, so the
 * picture bends into it (owner 2026-12-20: "뚫고 들어간다는 감흥"). At the commit a ragged hole tears at the fingertip with one
 * heavy beat; over TEAR_MS it opens past the screen's edges, the pieces of the membrane thrown outward and gone, and the work
 * in Focus comes up from behind it, a little larger and soft, settling sharp. membrane.ts draws it.
 * Finer (owner 2026-12-23: "뚫고 들어갈 때 느낌이 조금 더 섬세했으면"): a light tick as the membrane begins to give (GIVE_AT), all
 * but the finger's own place going soft as it strains; it parts first as a hairline, and then opens; and the work the finger
 * was on, playing all the while, comes forward through it from where it had sunk, a breath past its size, and rests.
 */

/** Held this long, the press is armed: lifted, it breaks through. */
export const HOLD_MS = 700;
/** The depth an armed card sinks to (--p), a step past the press's own, so the hand sees it may let go. */
export const ARMED = 1.6;
/** A finger that moves farther than this is scrolling, not pressing (INTERACTION_SPEC's tap rule). */
export const SLOP = 10;
/** The give after a release. */
export const BACK_MS = 240;
/** The torn hole's opening, fingertip to past the screen's corners; Focus comes up from behind it over the same time. */
export const TEAR_MS = 620;
/** The hole the instant it tears, in CSS pixels. */
export const TEAR_FROM = 18;
/** How far past the farthest corner the hole opens, so its ragged edge leaves the screen. */
export const TEAR_PAST = 1.25;
/** How much of the press draws the membrane in: none until this depth, all of it at the commit. */
export const PULL_FROM = 0.35;
/** When in the press that begins, in ms: the hand hears the membrane give. A quick tap is over before it. */
export const GIVE_AT = 270;

/** When what stands over the work begins to make room for the hand. */
export const AWAY_AT = 220;

/** How far the press has gone through the shield, 0 to 1: slow at first, gathering weight. */
export const depthOf = (ms: number): number => { const t = Math.min(1, Math.max(0, ms / HOLD_MS)); return t * t * (3 - 2 * t); };

/** What a press comes to: still held, broken through (Focus), or let go before that (the card menu), or a scroll (nothing). */
export function pressOf(ms: number, moved: number, up: boolean): 'hold' | 'focus' | 'menu' | 'none' {
  if (moved > SLOP) return 'none';
  if (ms >= HOLD_MS) return 'focus';
  return up ? 'menu' : 'hold';
}

/** After the breach the finger is still the card's until it lifts, however long it stays: its lift makes no click, which would land on the page now under it. */
export const liftUnheard = (el: EventTarget): void => el.addEventListener('touchend', (up: Event) => up.preventDefault(), { once: true, passive: false });

/** How far the membrane is drawn in toward the finger, 0 to 1: nothing early, gathering toward the commit. */
export const pullOf = (depth: number): number => { const t = Math.min(1, Math.max(0, (depth - PULL_FROM) / (1 - PULL_FROM))); return t * t; };

/** The hole's radius t ms after it tore, for a reach to the farthest corner: a hairline first, then it gives way, and leaves the screen gently. */
export function holeAt(t: number, reach: number): number {
  const u = Math.min(1, Math.max(0, t / TEAR_MS)), e = u * u * (3 - 2 * u);
  return TEAR_FROM + (reach * TEAR_PAST - TEAR_FROM) * e;
}

/** A page's card: where it stands on the stage, how the page is drawn in it (feed.ts drawnIn), and its corners. */
export type Held = { x: number; y: number; w: number; h: number; s: number; fx: number; round: number };
/** One end of a page's way between its card and the whole stage. */
export type Step = { translate: string; scale: string; clipPath: string };
const clip = (c: Held): string => `inset(0px ${(-c.fx / c.s).toFixed(1)}px calc(100% - ${(c.h / c.s).toFixed(1)}px) ${(-c.fx / c.s).toFixed(1)}px round ${(c.round / c.s).toFixed(1)}px)`;

/** Into Focus: the page grows out of its card until it is the stage, as wide as `stage`. Laid out there already, it starts small, where its card was. */
export const growOf = (c: Held, stage: number): Step[] => {
  const k = c.w / stage, at = { ...c, s: k, fx: 0 };
  return [{ translate: `${c.x}px ${c.y}px`, scale: String(k), clipPath: clip(at) }, { translate: '0px 0px', scale: '1', clipPath: 'inset(0px 0px 0px 0px round 0px)' }];
};
/** Out of it: laid out in its card again (`wide`, the page's own width there), it starts as wide as the stage. */
export const shrinkOf = (c: Held, stage: number, wide: number): Step[] => {
  const k = stage / (wide * c.s);
  return [{ translate: `${(-c.x - k * c.fx).toFixed(1)}px ${-c.y}px`, scale: String(k), clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { translate: '0px 0px', scale: '1', clipPath: clip(c) }];
};
