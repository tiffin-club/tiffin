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

/** The card's rail coming up on a quick tap, and the shield giving way on a slow press: three heavy beats. */
export const FEELS = {
  rail: { at: [0, BEAT_MS, BEAT_MS * 2], ms: 70 },
  breach: { at: [0, BEAT_MS, BEAT_MS * 2], ms: 90 },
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

let label: HTMLLabelElement | null = null;
/** iPhone's one touch: the tick of a hidden switch flipped through its label. */
const tick = (): void => {
  if (!label) {
    label = document.createElement('label'); label.ariaHidden = 'true'; label.style.display = 'none';
    const s = document.createElement('input'); s.type = 'checkbox'; s.setAttribute('switch', ''); s.tabIndex = -1;
    label.append(s); document.body.append(label);
  }
  label.click();
};

let timers: number[] = [];
/** Plays a feel, stopping any still under way. Nothing where the person asked for less motion. */
export function feel(name: keyof typeof FEELS): void {
  const f: Feel = FEELS[name];
  timers.forEach((t) => clearTimeout(t)); timers = [];
  if (name !== 'tick' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof navigator.vibrate === 'function') { navigator.vibrate(patternOf(f)); return; }
  timers = f.at.map((t) => (t === 0 ? (tick(), 0) : window.setTimeout(tick, t)));
}
