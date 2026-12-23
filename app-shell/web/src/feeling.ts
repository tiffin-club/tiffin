/*
 * What the hand feels (owner 2026-12-20: "찡찡찡" too short and cheap; wanted "징 — 징 — 징", longer, spaced, heavy, in
 * keeping with the shield). A feel is a few pulses with air between them.
 *
 * What a phone lets a web app do: where the vibration API exists (Android), each pulse lasts as long as asked and the gaps are
 * kept. iPhone's Safari has no vibration API; the one touch it gives a page is the system's own tick when a switch is
 * flipped (iOS 18+). That tick has one fixed strength and length, so on iPhone a pulse is one tick, the weight comes from
 * the spacing, and nothing here can make a single tick longer or harder.
 */

/** One feel: when each pulse starts (ms from the first) and how long it lasts where the phone can hold one. */
export type Feel = { at: readonly number[]; ms: number };

/** The gap between pulses: long enough that each is felt on its own, as a beat, not a rattle. */
export const BEAT_MS = 220;

/**
 * The card's rail coming up on a quick tap: three beats as the ripple's three crests leave the finger (wave.ts: LAMBDA at SPEED
 * is one beat). The shield torn on a slow press: one heavy beat at the fingertip, as the hole opens (owner 2026-12-20).
 */
export const FEELS = {
  rail: { at: [0, BEAT_MS, BEAT_MS * 2], ms: 70 },
  breach: { at: [0], ms: 140 },
  /** The membrane beginning to give, on the way there: one light touch (owner 12-23). */
  give: { at: [0], ms: 12 },
  /** The wheel's ratchet: one short click a row. */
  tick: { at: [0], ms: 4 },
} as const satisfies Record<string, Feel>;

/** The vibration API's pattern for a feel: on, off, on, off, on. */
export function patternOf(f: Feel): number[] {
  const out: number[] = [];
  f.at.forEach((t, i) => {
    if (i > 0) out.push(Math.max(0, t - f.at[i - 1]! - f.ms));
    out.push(f.ms);
  });
  return out;
}
