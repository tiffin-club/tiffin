/*
 * A page's own feel in the hand (navigator.vibrate, by the app: phone.ts). It is for a knock, a button, a beat: a pulse is
 * short, a pattern is short, and a page that asks again and again is still at rest half of the time.
 * The app's own feels are feel.ts.
 */
export const PULSE_MS = 200, SPENT_MS = 1000, GAP_MS = 1000, PARTS_MAX = 20;

/** What of a pattern (on, off, on, ...) is played with `left` ms of pulse to spend; [] for one that is no pattern. */
export function patternOf(asked: unknown, left: number): number[] {
  if (!Array.isArray(asked) || !asked.every((x) => typeof x === 'number' && x >= 0)) return [];
  const out: number[] = [];
  for (const [i, x] of (asked as number[]).slice(0, PARTS_MAX).entries()) {
    if (i % 2) { out.push(Math.round(Math.min(x, GAP_MS))); continue; }
    const ms = Math.round(Math.min(x, PULSE_MS, left));
    left -= ms; out.push(ms);
    if (left <= 0) break;
  }
  return out;
}

/** The buzz of one stage. */
export function buzzer(vibrate: (p: number[]) => unknown, now: () => number): { play(asked: unknown): void; stop(): void } {
  let left = SPENT_MS, at = now(), over = 0;
  return {
    play(asked) {
      const t = now();
      left = Math.min(SPENT_MS, left + (t - at) / 2); at = t;
      const p = patternOf(asked, left);
      if (!p.length) return;
      left -= p.reduce((n, x, i) => (i % 2 ? n : n + x), 0);
      over = t + p.reduce((n, x) => n + x, 0);
      vibrate(p);
    },
    // Only what a page began: the app's own feel is left to end by itself.
    stop() { if (now() < over) { over = 0; vibrate([0]); } },
  };
}
